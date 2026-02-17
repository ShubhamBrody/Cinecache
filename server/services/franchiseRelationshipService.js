const axios = require('axios');
const config = require('../config/config');

/**
 * Franchise Relationship Service
 * Manages lazy-loading franchise detection with graph-based (adjacency list) relationships
 * Uses 3-state system: unknown -> (AI detection) -> true/false
 */
class FranchiseRelationshipService {
  /**
   * Check franchise status for a movie (called when user clicks play)
   * @param {object} db - Database connection
   * @param {string} imdbId - Movie IMDB ID
   * @param {string} movieTitle - Movie title (for AI context)
   * @returns {Promise<object>} - { status: 'unknown'|'true'|'false', relatedMovies: [] }
   */
  static async checkFranchiseStatus(db, imdbId, movieTitle) {
    // Step 1: Check if status is already known
    const status = await this.getFranchiseStatus(db, imdbId);
    
    if (status === 'true') {
      // Already known to be in franchise - fetch related movies
      const relatedMovies = await this.getRelatedMovies(db, imdbId);
      return { status: 'true', relatedMovies, needsDetection: false };
    } else if (status === 'false') {
      // Already known to be standalone
      return { status: 'false', relatedMovies: [], needsDetection: false };
    } else {
      // Status is 'unknown' - needs AI detection
      return { status: 'unknown', relatedMovies: [], needsDetection: true };
    }
  }

  /**
   * Perform on-demand franchise detection for a single movie
   * Uses AI to find connections in the existing library
   * @param {object} db - Database connection
   * @param {string} imdbId - Movie IMDB ID
   * @param {string} movieTitle - Movie title
   */
  static async detectFranchiseOnDemand(db, imdbId, movieTitle) {
    console.log(`🔍 On-demand franchise detection for: ${movieTitle}`);

    // Get all movies from library for context
    const allMovies = await this.getAllMoviesForContext(db);
    
    // Ask AI: Does this movie have franchise connections?
    const franchiseInfo = await this.detectFranchiseWithAI(movieTitle, allMovies);

    if (!franchiseInfo || franchiseInfo.relatedMovies.length === 0) {
      // No franchise found - mark as standalone
      await this.setFranchiseStatus(db, imdbId, 'false');
      return { status: 'false', relatedMovies: [] };
    }

    // Franchise found! Create bidirectional relationships
    await this.createFranchiseRelationships(
      db, 
      imdbId, 
      franchiseInfo.franchiseName,
      franchiseInfo.order,
      franchiseInfo.relatedMovies
    );

    // Mark this movie and all related movies as 'true' (part of franchise)
    await this.setFranchiseStatus(db, imdbId, 'true');
    for (const related of franchiseInfo.relatedMovies) {
      await this.setFranchiseStatus(db, related.imdbId, 'true');
    }

    // Fetch and return related movies
    const relatedMovies = await this.getRelatedMovies(db, imdbId);
    return { status: 'true', relatedMovies };
  }

  /**
   * Get franchise status for a movie
   * @returns {Promise<string>} 'unknown', 'true', or 'false'
   */
  static getFranchiseStatus(db, imdbId) {
    return new Promise((resolve, reject) => {
      db.get(
        'SELECT status FROM franchise_status WHERE imdb_id = ?',
        [imdbId],
        (err, row) => {
          if (err) reject(err);
          resolve(row ? row.status : 'unknown');
        }
      );
    });
  }

  /**
   * Set franchise status for a movie
   */
  static setFranchiseStatus(db, imdbId, status) {
    return new Promise((resolve, reject) => {
      db.run(
        `INSERT INTO franchise_status (imdb_id, status, last_checked)
         VALUES (?, ?, datetime('now'))
         ON CONFLICT(imdb_id) DO UPDATE SET
           status = excluded.status,
           last_checked = datetime('now')`,
        [imdbId, status],
        (err) => {
          if (err) reject(err);
          else resolve();
        }
      );
    });
  }

  /**
   * Get all movies with IMDB IDs for AI context
   */
  static getAllMoviesForContext(db) {
    return new Promise((resolve, reject) => {
      db.all(
        `SELECT imdb_id, title, release_date 
         FROM movies 
         WHERE imdb_id IS NOT NULL
         ORDER BY title`,
        (err, rows) => {
          if (err) reject(err);
          else resolve(rows || []);
        }
      );
    });
  }

  /**
   * Use AI to detect franchise connections
   * Returns franchise info if found, null if standalone
   */
  static async detectFranchiseWithAI(movieTitle, allMovies) {
    const prompt = `You are a movie franchise expert. Analyze if "${movieTitle}" is part of a movie franchise or series.

Available movies in the library:
${allMovies.map(m => `- "${m.title}" (${m.release_date?.substring(0, 4) || 'unknown'})`).join('\n')}

Task: Determine if "${movieTitle}" has franchise connections with any movies in the library above.

Instructions:
1. If it's a standalone movie with NO sequels, prequels, or franchise connections in the library, respond with:
   {"standalone": true}

2. If it IS part of a franchise WITH connections in the library, respond with:
   {
     "standalone": false,
     "franchiseName": "Franchise Name",
     "order": 1,
     "relatedMovies": [
       {"title": "Related Movie Title", "order": 2},
       {"title": "Another Related Movie", "order": 3}
     ]
   }

Rules:
- Only include movies that are ACTUALLY in the library list above
- Use consistent franchise naming (e.g., "The Matrix" not "Matrix Series")
- Order should be chronological viewing order (1, 2, 3...)
- Don't invent connections that don't exist

Respond with ONLY valid JSON, no other text.`;

    try {
      const response = await axios.post(
        `${config.ollamaBaseUrl}/api/generate`,
        {
          model: config.ollamaModel,
          prompt: prompt,
          stream: false,
          options: {
            temperature: 0.1,
            num_predict: 1000
          }
        },
        { timeout: 60000 }
      );

      const aiResponse = response.data.response.trim();
      const jsonMatch = aiResponse.match(/\{[\s\S]*\}/);
      
      if (!jsonMatch) {
        console.log('⚠️ AI response not valid JSON');
        return null;
      }

      const result = JSON.parse(jsonMatch[0]);
      
      if (result.standalone) {
        console.log('✓ Standalone movie detected');
        return null;
      }

      // Match related movies with IMDB IDs from library
      const relatedWithIds = [];
      for (const related of result.relatedMovies || []) {
        const match = allMovies.find(m => 
          m.title.toLowerCase().trim() === related.title.toLowerCase().trim()
        );
        if (match) {
          relatedWithIds.push({
            imdbId: match.imdb_id,
            title: match.title,
            order: related.order
          });
        }
      }

      if (relatedWithIds.length === 0) {
        console.log('⚠️ No matching movies found in library');
        return null;
      }

      console.log(`✓ Found ${relatedWithIds.length} related movies in ${result.franchiseName}`);
      return {
        franchiseName: result.franchiseName,
        order: result.order,
        relatedMovies: relatedWithIds
      };

    } catch (error) {
      console.error('AI franchise detection error:', error.message);
      return null;
    }
  }

  /**
   * Create bidirectional franchise relationships (adjacency list)
   * Each movie points to all other movies in the franchise
   */
  static async createFranchiseRelationships(db, movieImdbId, franchiseName, movieOrder, relatedMovies) {
    return new Promise((resolve, reject) => {
      db.serialize(() => {
        const stmt = db.prepare(`
          INSERT INTO franchise_relationships 
            (movie_imdb_id, related_imdb_id, franchise_name, movie_order)
          VALUES (?, ?, ?, ?)
          ON CONFLICT(movie_imdb_id, related_imdb_id) DO UPDATE SET
            franchise_name = excluded.franchise_name,
            movie_order = excluded.movie_order
        `);

        // Create relationship from this movie to all related movies
        for (const related of relatedMovies) {
          stmt.run(movieImdbId, related.imdbId, franchiseName, movieOrder);
        }

        // Create reverse relationships (bidirectional graph)
        for (const related of relatedMovies) {
          stmt.run(related.imdbId, movieImdbId, franchiseName, related.order);
        }

        stmt.finalize((err) => {
          if (err) reject(err);
          else {
            console.log(`✓ Created bidirectional relationships for ${franchiseName}`);
            resolve();
          }
        });
      });
    });
  }

  /**
   * Get all related movies from franchise_relationships (adjacency list lookup)
   * O(1) lookup with proper indexing
   */
  static getRelatedMovies(db, imdbId) {
    return new Promise((resolve, reject) => {
      db.all(
        `SELECT DISTINCT 
           m.id,
           m.imdb_id,
           m.title,
           m.poster_path,
           m.release_date,
           m.vote_average,
           fr.franchise_name,
           fr.movie_order
         FROM franchise_relationships fr
         JOIN movies m ON m.imdb_id = fr.related_imdb_id
         WHERE fr.movie_imdb_id = ?
         ORDER BY fr.movie_order, m.release_date, m.title`,
        [imdbId],
        (err, rows) => {
          if (err) reject(err);
          else resolve(rows || []);
        }
      );
    });
  }

  /**
   * Initialize franchise status for new movies (set to 'unknown')
   */
  static async initializeFranchiseStatus(db, imdbId) {
    const status = await this.getFranchiseStatus(db, imdbId);
    if (status === 'unknown' && imdbId) {
      // Only initialize if not already in table
      return new Promise((resolve, reject) => {
        db.run(
          `INSERT OR IGNORE INTO franchise_status (imdb_id, status)
           VALUES (?, 'unknown')`,
          [imdbId],
          (err) => {
            if (err) reject(err);
            else resolve();
          }
        );
      });
    }
  }

  /**
   * Batch initialize all movies to 'unknown' status (run after scanning)
   */
  static batchInitializeFranchiseStatus(db) {
    return new Promise((resolve, reject) => {
      db.run(
        `INSERT OR IGNORE INTO franchise_status (imdb_id, status)
         SELECT imdb_id, 'unknown'
         FROM movies
         WHERE imdb_id IS NOT NULL`,
        (err) => {
          if (err) reject(err);
          else {
            console.log('✓ Initialized franchise status for all movies');
            resolve();
          }
        }
      );
    });
  }

  /**
   * Get statistics about franchise detection
   */
  static async getStatistics(db) {
    return new Promise((resolve, reject) => {
      db.all(`
        SELECT 
          status,
          COUNT(*) as count
        FROM franchise_status
        GROUP BY status
      `, (err, rows) => {
        if (err) reject(err);
        else {
          const stats = {
            unknown: 0,
            true: 0,
            false: 0
          };
          rows.forEach(row => {
            stats[row.status] = row.count;
          });
          resolve(stats);
        }
      });
    });
  }
}

module.exports = FranchiseRelationshipService;
