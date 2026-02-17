const db = require('../config/database');

class RecommendationEngine {
  /**
   * Get personalized movie recommendations based on watch history
   * Uses hybrid approach: collaborative filtering + content-based filtering
   */
  static async getRecommendations(limit = 10) {
    try {
      // Get user's watch history
      const watchedMovies = await this.getWatchHistory();
      
      if (watchedMovies.length === 0) {
        // No watch history, return popular movies
        return this.getPopularMovies(limit);
      }

      // Get content-based recommendations (similar movies)
      const contentBased = await this.getContentBasedRecommendations(watchedMovies, limit);
      
      // Get collaborative recommendations (what others watched)
      const collaborative = await this.getTrendingMovies(limit);
      
      // Combine and deduplicate
      const combined = this.combineRecommendations(contentBased, collaborative, watchedMovies);
      
      return combined.slice(0, limit);
    } catch (error) {
      console.error('Recommendation error:', error);
      return this.getPopularMovies(limit);
    }
  }

  /**
   * Get similar movies based on content (genres, director, cast)
   */
  static async getSimilarMovies(movieId, limit = 10) {
    return new Promise((resolve, reject) => {
      // First get the reference movie
      db.get('SELECT * FROM movies WHERE id = ?', [movieId], async (err, movie) => {
        if (err) return reject(err);
        if (!movie) return resolve([]);

        try {
          // Get movies with similar genres
          const similar = await this.findSimilarByContent(movie, limit + 1);
          
          // Exclude the original movie
          const filtered = similar.filter(m => m.id !== movieId).slice(0, limit);
          
          resolve(filtered);
        } catch (error) {
          reject(error);
        }
      });
    });
  }

  /**
   * Get recommendations based on a specific genre
   */
  static getGenreRecommendations(genre, limit = 10) {
    return new Promise((resolve, reject) => {
      const sql = `
        SELECT m.* FROM movies m
        INNER JOIN movie_genres mg ON m.id = mg.movie_id
        INNER JOIN genres g ON mg.genre_id = g.id
        WHERE g.name = ?
        ORDER BY COALESCE(m.imdb_rating, m.vote_average, 0) DESC
        LIMIT ?
      `;
      
      db.all(sql, [genre, limit], (err, rows) => {
        if (err) reject(err);
        else resolve(rows);
      });
    });
  }

  // ===== PRIVATE HELPER METHODS =====

  /**
   * Get user's watch history
   */
  static getWatchHistory() {
    return new Promise((resolve, reject) => {
      const sql = `
        SELECT m.* FROM watch_progress wp
        INNER JOIN movies m ON wp.movie_id = m.id
        ORDER BY wp.last_watched_at DESC
        LIMIT 20
      `;
      
      db.all(sql, [], (err, rows) => {
        if (err) reject(err);
        else resolve(rows || []);
      });
    });
  }

  /**
   * Content-based filtering: find movies similar to watched movies
   */
  static async getContentBasedRecommendations(watchedMovies, limit) {
    const recommendations = [];
    
    // Get similar movies for each watched movie
    for (const movie of watchedMovies.slice(0, 5)) {
      try {
        const similar = await this.findSimilarByContent(movie, 5);
        recommendations.push(...similar);
      } catch (error) {
        console.error('Error finding similar movies:', error);
      }
    }
    
    return recommendations;
  }

  /**
   * Find movies similar by genres, director, and cast
   */
  static findSimilarByContent(movie, limit) {
    return new Promise((resolve, reject) => {
      // Build similarity query based on available metadata
      let sql = `
        SELECT DISTINCT m.*,
          (CASE WHEN m.director = ? THEN 3 ELSE 0 END +
           CASE WHEN m.genres LIKE ? THEN 2 ELSE 0 END +
           CASE WHEN m.actors LIKE ? THEN 1 ELSE 0 END) as similarity_score
        FROM movies m
        WHERE m.id != ?
      `;
      
      const params = [
        movie.director || '',
        `%${this.extractFirstGenre(movie.genres)}%`,
        `%${this.extractFirstActor(movie.actors)}%`,
        movie.id
      ];

      // If we have genres, prioritize by genre match
      if (movie.genres) {
        sql += ` AND m.genres LIKE ?`;
        params.push(`%${this.extractFirstGenre(movie.genres)}%`);
      }

      sql += `
        ORDER BY similarity_score DESC, 
                 COALESCE(m.imdb_rating, m.vote_average, 0) DESC
        LIMIT ?
      `;
      params.push(limit);

      db.all(sql, params, (err, rows) => {
        if (err) reject(err);
        else resolve(rows || []);
      });
    });
  }

  /**
   * Get trending/popular movies
   */
  static getTrendingMovies(limit) {
    return new Promise((resolve, reject) => {
      const sql = `
        SELECT m.*, COUNT(wp.movie_id) as watch_count
        FROM movies m
        LEFT JOIN watch_progress wp ON m.id = wp.movie_id
        WHERE wp.last_watched_at > datetime('now', '-30 days')
        GROUP BY m.id
        ORDER BY watch_count DESC, COALESCE(m.imdb_rating, m.vote_average, 0) DESC
        LIMIT ?
      `;
      
      db.all(sql, [limit], (err, rows) => {
        if (err) reject(err);
        else resolve(rows || []);
      });
    });
  }

  /**
   * Get popular movies (fallback when no watch history)
   */
  static getPopularMovies(limit) {
    return new Promise((resolve, reject) => {
      const sql = `
        SELECT * FROM movies
        WHERE imdb_rating IS NOT NULL OR vote_average IS NOT NULL
        ORDER BY COALESCE(imdb_rating, vote_average, 0) DESC
        LIMIT ?
      `;
      
      db.all(sql, [limit], (err, rows) => {
        if (err) reject(err);
        else resolve(rows || []);
      });
    });
  }

  /**
   * Combine and deduplicate recommendations
   */
  static combineRecommendations(contentBased, collaborative, watchedMovies) {
    const seen = new Set(watchedMovies.map(m => m.id));
    const combined = [];
    
    // Interleave content-based and collaborative (60/40 split)
    const contentWeight = Math.ceil(contentBased.length * 0.6);
    
    for (let i = 0; i < Math.max(contentBased.length, collaborative.length); i++) {
      if (i < contentWeight && i < contentBased.length) {
        const movie = contentBased[i];
        if (!seen.has(movie.id)) {
          combined.push(movie);
          seen.add(movie.id);
        }
      }
      
      if (i < collaborative.length) {
        const movie = collaborative[i];
        if (!seen.has(movie.id)) {
          combined.push(movie);
          seen.add(movie.id);
        }
      }
    }
    
    return combined;
  }

  /**
   * Extract first genre from genres string
   */
  static extractFirstGenre(genres) {
    if (!genres) return '';
    if (typeof genres === 'string') {
      return genres.split(',')[0].trim();
    }
    return '';
  }

  /**
   * Extract first actor from actors string
   */
  static extractFirstActor(actors) {
    if (!actors) return '';
    if (typeof actors === 'string') {
      return actors.split(',')[0].trim();
    }
    return '';
  }

  /**
   * Get recommendations for movies you might like based on mood
   */
  static async getMoodBasedRecommendations(mood, limit = 10) {
    // Map moods to genres
    const moodToGenres = {
      happy: ['Comedy', 'Family', 'Animation', 'Romance'],
      sad: ['Drama', 'Romance'],
      excited: ['Action', 'Adventure', 'Thriller'],
      relaxed: ['Comedy', 'Family', 'Animation'],
      scared: ['Horror', 'Thriller', 'Mystery'],
      thoughtful: ['Drama', 'Biography', 'History', 'Sci-Fi']
    };

    const genres = moodToGenres[mood.toLowerCase()] || ['Drama'];
    
    return new Promise((resolve, reject) => {
      const sql = `
        SELECT DISTINCT m.* FROM movies m
        INNER JOIN movie_genres mg ON m.id = mg.movie_id
        INNER JOIN genres g ON mg.genre_id = g.id
        WHERE g.name IN (${genres.map(() => '?').join(',')})
        ORDER BY COALESCE(m.imdb_rating, m.vote_average, 0) DESC
        LIMIT ?
      `;
      
      db.all(sql, [...genres, limit], (err, rows) => {
        if (err) reject(err);
        else resolve(rows || []);
      });
    });
  }
}

module.exports = RecommendationEngine;
