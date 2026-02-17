/**
 * Franchise/Collection Detection Service
 * Identifies movie franchises and series from titles using AI
 */

const axios = require('axios');
const config = require('../config/config');

class FranchiseService {
  /**
   * Detect franchises by analyzing ALL movies together (batch mode)
   * This is more accurate than individual analysis
   * @param {Array} movies - Array of {id, title} objects
   * @returns {Promise<Object>} - Franchise groupings
   */
  static async detectFranchisesBatch(movies) {
    try {
      console.log(`\n🎬 Analyzing ${movies.length} movies for franchise detection...\n`);

      // Create movie list for prompt
      const movieList = movies.map((m, idx) => `${idx + 1}. "${m.title}" (ID: ${m.id})`).join('\n');

      const prompt = `You are a movie franchise expert. Analyze this complete list of movies and group them into franchises/series.

MOVIE LIST:
${movieList}

TASK:
For each movie, determine:
1. Is it part of a franchise/series?
2. What is the franchise name? (consistent across all movies)
3. What is its order/position in the franchise?

CRITICAL RULES:
- "The X" and "X 2" are SAME franchise → Use "The X" for both
- "The Transporter" and "Transporter 2" → SAME franchise: "The Transporter"
- Preserve articles (The, A, An) from the first movie
- First movie = Order 1, sequels = 2, 3, 4...
- Standalone movies without sequels: Don't include in output
- Be consistent with naming across all movies in a franchise

OUTPUT FORMAT (JSON only):
{
  "franchises": [
    {
      "name": "The Transporter",
      "movies": [
        {"id": 230, "title": "The Transporter", "order": 1},
        {"id": 241, "title": "Transporter 2", "order": 2},
        {"id": 242, "title": "Transporter 3", "order": 3},
        {"id": 231, "title": "The Transporter Refueled", "order": 4}
      ]
    },
    {
      "name": "The Matrix",
      "movies": [
        {"id": 101, "title": "The Matrix", "order": 1},
        {"id": 102, "title": "The Matrix Reloaded", "order": 2}
      ]
    }
  ]
}

IMPORTANT: 
- Only include movies that are part of franchises
- Group ALL movies in the same franchise together
- Omit standalone movies (no output needed)
- Be thorough - check for all sequels, prequels, reboots

Your JSON response:`;

      const response = await axios.post(`${config.ollama.baseUrl}/api/generate`, {
        model: config.ollama.model,
        prompt: prompt,
        stream: false,
        options: {
          temperature: 0.1,
          top_p: 0.9,
          num_predict: 8000  // Allow longer response for many movies
        }
      }, {
        timeout: 120000  // 2 minutes for large batch
      });

      if (response.data && response.data.response) {
        let result = response.data.response.trim();
        
        // Extract JSON from response
        const jsonMatch = result.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          const parsed = JSON.parse(jsonMatch[0]);
          
          console.log(`✓ Detected ${parsed.franchises?.length || 0} franchises\n`);
          
          return parsed;
        }
      }

      return { franchises: [] };
    } catch (error) {
      console.error('Batch franchise detection error:', error.message);
      throw error;
    }
  }
  /**
   * Extract franchise name and order from movie title using AI
   * @param {string} title - Movie title
   * @param {boolean} useAI - Whether to use AI (default: true)
   * @returns {Promise<Object>} - { collection: string|null, order: number|null }
   */
  static async extractFranchise(title, useAI = true) {
    if (!title) return { collection: null, order: null };

    // Try AI detection first
    if (useAI) {
      try {
        const aiResult = await this.extractFranchiseWithAI(title);
        if (aiResult && aiResult.collection) {
          return aiResult;
        }
      } catch (error) {
        console.error('AI franchise detection failed, using fallback:', error.message);
      }
    }

    // Fallback to pattern-based detection
    return this.extractFranchisePatternBased(title);
  }

  /**
   * Use AI to detect franchise information
   * @param {string} title - Movie title
   * @returns {Promise<Object>} - { collection: string|null, order: number|null }
   */
  static async extractFranchiseWithAI(title) {
    try {
      const prompt = `You are a movie franchise expert. Analyze this title and determine if it's part of a franchise/series.

Movie Title: "${title}"

CRITICAL THINKING PROCESS:
1. Is this a sequel, prequel, or part of a series? Look for:
   - Numbers (2, 3, II, III) → STRONG indicator
   - "Part", "Chapter", "Volume" → STRONG indicator
   - Subtitles suggesting continuation → WEAK indicator (confirm with knowledge)
   - Known franchise patterns

2. Extract the BASE franchise name:
   - Strip numbers, "Part", subtitles
   - Keep the CORE title (with articles if original)
   - Be consistent: "The Matrix" vs "Matrix", "The Transporter" vs "Transporter"
   - If first movie has "The/A/An", ALL movies use it: "The Transporter" (not "Transporter")

3. Determine sequence order:
   - Explicit numbers: "Title 2" = Order 2
   - Roman numerals: "Title II" = Order 2
   - First movie = Order 1 (even without number)
   - Null if order unclear

4. Standalone check:
   - If NO sequels exist in real world → Collection = null
   - ONE-OFF films with no franchise: null
   - Don't assume franchise from single title alone

INTELLIGENCE RULES:
- "The X" and "X 2" are SAME franchise → Use "The X" for both
- "X: Subtitle" and "X 2" are SAME franchise
- Articles matter: Keep "The/A/An" if in first movie
- Standalone films (no sequels exist): Collection = null, Order = null
- First movie in KNOWN franchise: Order = 1
- Reboot/spin-off of same franchise: Still same collection
- ONLY mark as franchise if you KNOW sequels exist

EXAMPLES (Study these patterns):
✓ "The Transporter" → {"collection": "The Transporter", "order": 1}
✓ "Transporter 2" → {"collection": "The Transporter", "order": 2}  [Same franchise!]
✓ "Transporter 3" → {"collection": "The Transporter", "order": 3}  [Same franchise!]
✓ "The Transporter Refueled" → {"collection": "The Transporter", "order": 4}  [Reboot]
✓ "The Matrix" → {"collection": "The Matrix", "order": 1}
✓ "The Matrix Reloaded" → {"collection": "The Matrix", "order": 2}
✓ "Harry Potter and the Chamber of Secrets" → {"collection": "Harry Potter", "order": 2}
✓ "Taxi" → {"collection": "Taxi", "order": 1}
✓ "Taxi 2" → {"collection": "Taxi", "order": 2}
✓ "Iron Man" → {"collection": "Iron Man", "order": 1}
✓ "Iron Man 3" → {"collection": "Iron Man", "order": 3}
✓ "Pirates of the Caribbean: The Curse of the Black Pearl" → {"collection": "Pirates of the Caribbean", "order": 1}
✓ "Pirates of the Caribbean: Dead Man's Chest" → {"collection": "Pirates of the Caribbean", "order": 2}
✗ "Inception" → {"collection": null, "order": null}  [Standalone, no sequels]
✗ "The Shawshank Redemption" → {"collection": null, "order": null}  [Standalone]
✗ "Interstellar" → {"collection": null, "order": null}  [Standalone]
✗ "The Prestige" → {"collection": null, "order": null}  [Standalone]

IMPORTANT: If you're unsure whether sequels exist, mark as standalone (null). Only mark as franchise if you're CERTAIN.

OUTPUT (JSON only):
{"collection": "Franchise Name or null", "order": number or null}

Your response:`;

      const response = await axios.post(`${config.ollama.baseUrl}/api/generate`, {
        model: config.ollama.model,
        prompt: prompt,
        stream: false,
        options: {
          temperature: 0.2,
          top_p: 0.9
        }
      }, {
        timeout: 15000
      });

      if (response.data && response.data.response) {
        let result = response.data.response.trim();
        
        // Extract JSON from response
        const jsonMatch = result.match(/\{[^}]+\}/);
        if (jsonMatch) {
          const parsed = JSON.parse(jsonMatch[0]);
          
          // Normalize the response
          return {
            collection: parsed.collection === 'null' || parsed.collection === null ? null : parsed.collection,
            order: parsed.order === 'null' || parsed.order === null ? null : parseInt(parsed.order)
          };
        }
      }

      return { collection: null, order: null };
    } catch (error) {
      throw error;
    }
  }

  /**
   * Pattern-based franchise detection (fallback)
   * @param {string} title - Movie title
   * @returns {Object} - { collection: string|null, order: number|null }
   */
  static extractFranchisePatternBased(title) {
    if (!title) return { collection: null, order: null };

    // Common patterns for sequels and series
    const patterns = [
      // Part numbers: "Title Part 1", "Title Part I"
      {
        regex: /^(.+?)\s+(?:Part|Pt\.?)\s+(\d+|[IVX]+)(?:\s|$|:)/i,
        extract: (match) => ({
          collection: match[1].trim(),
          order: this.romanToNumber(match[2]) || parseInt(match[2])
        })
      },
      // Numbered sequels: "Title 2", "Title 3"
      {
        regex: /^(.+?)\s+(\d{1,2})$/,
        extract: (match) => {
          const num = parseInt(match[2]);
          // Only match if number is reasonable for a sequel (1-20)
          if (num >= 1 && num <= 20) {
            return {
              collection: match[1].trim(),
              order: num
            };
          }
          return null;
        }
      },
      // Subtitled sequels: "Title: Subtitle", "Title - Subtitle"
      {
        regex: /^(.+?)(?::|—|-)\s*(.+)$/,
        extract: (match) => {
          const base = match[1].trim();
          const subtitle = match[2].trim();
          
          // Check if subtitle contains sequel indicators
          const sequelIndicators = /(?:part|chapter|episode|book|volume)\s+(\d+|[IVX]+)/i;
          const sequelMatch = subtitle.match(sequelIndicators);
          
          if (sequelMatch) {
            return {
              collection: base,
              order: this.romanToNumber(sequelMatch[1]) || parseInt(sequelMatch[1])
            };
          }
          
          // Check for "The" prefix in subtitle (often indicates sequel)
          // e.g., "Matrix: Reloaded" vs "Matrix: The Matrix Reloaded"
          if (this.isLikelySequel(subtitle)) {
            return { collection: base, order: null };
          }
          
          return null;
        }
      },
      // Known franchise patterns
      ...this.getKnownFranchises()
    ];

    // Try each pattern
    for (const pattern of patterns) {
      const match = title.match(pattern.regex);
      if (match) {
        const result = pattern.extract(match);
        if (result && result.collection) {
          return result;
        }
      }
    }

    return { collection: null, order: null };
  }

  /**
   * Check if subtitle indicates a sequel
   */
  static isLikelySequel(subtitle) {
    const sequelKeywords = [
      'return', 'revenge', 'reloaded', 'resurrections', 'rises',
      'awakens', 'strikes back', 'last', 'final', 'ultimate',
      'legacy', 'origins', 'begins', 'reborn', 'resurrection'
    ];
    
    const lowerSubtitle = subtitle.toLowerCase();
    return sequelKeywords.some(keyword => lowerSubtitle.includes(keyword));
  }

  /**
   * Convert Roman numerals to numbers
   */
  static romanToNumber(roman) {
    if (!roman || typeof roman !== 'string') return null;
    
    const romanNumerals = {
      'I': 1, 'II': 2, 'III': 3, 'IV': 4, 'V': 5,
      'VI': 6, 'VII': 7, 'VIII': 8, 'IX': 9, 'X': 10
    };
    
    return romanNumerals[roman.toUpperCase()] || null;
  }

  /**
   * Define known franchise patterns
   */
  static getKnownFranchises() {
    return [
      // Harry Potter
      {
        regex: /^Harry\s+Potter\s+and\s+the\s+(.+)$/i,
        extract: () => ({ collection: 'Harry Potter', order: null })
      },
      // Lord of the Rings
      {
        regex: /^(?:The\s+)?Lord\s+of\s+the\s+Rings:\s*(.+)$/i,
        extract: () => ({ collection: 'The Lord of the Rings', order: null })
      },
      // The Hobbit
      {
        regex: /^(?:The\s+)?Hobbit:\s*(.+)$/i,
        extract: () => ({ collection: 'The Hobbit', order: null })
      },
      // Star Wars
      {
        regex: /^(?:Star\s+Wars:?\s*)(?:Episode\s+[IVX]+\s*[-–]\s*)?(.+)$/i,
        extract: () => ({ collection: 'Star Wars', order: null })
      },
      // Marvel Cinematic Universe
      {
        regex: /^(Iron\s+Man|Thor|Captain\s+America|Avengers|Guardians\s+of\s+the\s+Galaxy|Ant-Man|Doctor\s+Strange|Black\s+Panther|Spider-Man)(?::\s*(.+))?$/i,
        extract: (match) => ({
          collection: match[1],
          order: null
        })
      },
      // DC Extended Universe
      {
        regex: /^(Batman|Superman|Wonder\s+Woman|Justice\s+League|Aquaman|Shazam|Black\s+Adam)(?::\s*(.+))?$/i,
        extract: (match) => ({
          collection: match[1],
          order: null
        })
      },
      // Fast & Furious
      {
        regex: /^(?:The\s+)?Fast\s+(?:and|&)\s+(?:the\s+)?Furious(?::\s*(.+))?$/i,
        extract: () => ({ collection: 'Fast & Furious', order: null })
      },
      {
        regex: /^F(\d+)$/i,
        extract: (match) => ({
          collection: 'Fast & Furious',
          order: parseInt(match[1])
        })
      },
      // Mission: Impossible
      {
        regex: /^Mission:?\s+Impossible(?:\s*[-–:]\s*(.+))?$/i,
        extract: () => ({ collection: 'Mission Impossible', order: null })
      },
      // Jurassic Park/World
      {
        regex: /^Jurassic\s+(Park|World)(?::\s*(.+))?$/i,
        extract: () => ({ collection: 'Jurassic', order: null })
      },
      // Terminator
      {
        regex: /^(?:The\s+)?Terminator(?:\s*\d+)?(?::\s*(.+))?$/i,
        extract: () => ({ collection: 'Terminator', order: null })
      },
      // Pirates of the Caribbean
      {
        regex: /^Pirates\s+of\s+the\s+Caribbean(?::\s*(.+))?$/i,
        extract: () => ({ collection: 'Pirates of the Caribbean', order: null })
      },
      // Toy Story
      {
        regex: /^Toy\s+Story\s*(\d*)$/i,
        extract: (match) => ({
          collection: 'Toy Story',
          order: match[1] ? parseInt(match[1]) : null
        })
      },
      // Die Hard
      {
        regex: /^(?:Die\s+Hard|A\s+Good\s+Day\s+to\s+Die\s+Hard)(?:\s*\d+)?(?::\s*(.+))?$/i,
        extract: () => ({ collection: 'Die Hard', order: null })
      },
      // Indiana Jones
      {
        regex: /^Indiana\s+Jones\s+and\s+the\s+(.+)$/i,
        extract: () => ({ collection: 'Indiana Jones', order: null })
      },
      // Matrix
      {
        regex: /^(?:The\s+)?Matrix(?::\s*(.+))?$/i,
        extract: () => ({ collection: 'The Matrix', order: null })
      },
      // John Wick
      {
        regex: /^John\s+Wick(?:\s*:\s*Chapter\s*(\d+))?(?::\s*(.+))?$/i,
        extract: (match) => ({
          collection: 'John Wick',
          order: match[1] ? parseInt(match[1]) : null
        })
      }
    ];
  }

  /**
   * Update franchise information for a movie
   */
  static async updateMovieFranchise(db, movieId, title, useAI = true) {
    try {
      const { collection, order } = await this.extractFranchise(title, useAI);
      
      if (!collection) {
        return { updated: false };
      }

      const sql = `UPDATE movies SET collection = ?, collection_order = ? WHERE id = ?`;
      
      return new Promise((resolve, reject) => {
        db.run(sql, [collection, order, movieId], function(err) {
          if (err) {
            reject(err);
          } else {
            resolve({
              updated: true,
              collection,
              order,
              changes: this.changes
            });
          }
        });
      });
    } catch (error) {
      throw error;
    }
  }

  /**
   * Get all movies in the same franchise
   */
  static getCollectionMovies(db, collection, excludeMovieId = null) {
    return new Promise((resolve, reject) => {
      let sql = `
        SELECT * FROM movies 
        WHERE collection = ?
      `;
      const params = [collection];

      if (excludeMovieId) {
        sql += ` AND id != ?`;
        params.push(excludeMovieId);
      }

      sql += ` ORDER BY collection_order ASC, release_date ASC, title ASC`;

      db.all(sql, params, (err, rows) => {
        if (err) {
          reject(err);
        } else {
          resolve(rows || []);
        }
      });
    });
  }

  /**
   * Batch update all movies with franchise information
   * @param {boolean} useBatchMode - Use intelligent batch mode (recommended)
   */
  static async updateAllMovieFranchises(db, useBatchMode = true) {
    return new Promise((resolve, reject) => {
      db.all('SELECT id, title FROM movies WHERE title IS NOT NULL', async (err, movies) => {
        if (err) {
          reject(err);
          return;
        }

        if (useBatchMode) {
          // SMART BATCH MODE: Analyze all movies together
          try {
            console.log('🤖 Using intelligent batch franchise detection\n');
            
            const franchiseData = await this.detectFranchisesBatch(movies);
            let updated = 0;

            // Process each franchise group
            for (const franchise of franchiseData.franchises || []) {
              console.log(`\n📁 Franchise: ${franchise.name} (${franchise.movies.length} movies)`);
              
              for (const movie of franchise.movies) {
                try {
                  await new Promise((resolveUpdate, rejectUpdate) => {
                    db.run(
                      'UPDATE movies SET collection = ?, collection_order = ? WHERE id = ?',
                      [franchise.name, movie.order, movie.id],
                      function(err) {
                        if (err) rejectUpdate(err);
                        else {
                          console.log(`  ✓ ${movie.title} (Order: ${movie.order})`);
                          resolveUpdate();
                        }
                      }
                    );
                  });
                  updated++;
                } catch (error) {
                  console.error(`  ✗ Error updating ${movie.title}:`, error.message);
                }
              }
            }

            resolve({ 
              total: movies.length, 
              processed: movies.length, 
              updated,
              franchises: franchiseData.franchises?.length || 0
            });
          } catch (error) {
            console.error('Batch mode error:', error.message);
            reject(error);
          }
        } else {
          // LEGACY MODE: Individual analysis
          let updated = 0;
          let processed = 0;

          console.log('🤖 Using individual AI franchise detection\n');

          for (const movie of movies) {
            try {
              const result = await this.updateMovieFranchise(db, movie.id, movie.title, true);
              if (result.updated) {
                updated++;
                console.log(`Updated: ${movie.title} -> ${result.collection}${result.order ? ` (${result.order})` : ''}`);
              }
            } catch (error) {
              console.error(`Error updating franchise for ${movie.title}:`, error.message);
            }
            processed++;
            
            if (processed % 10 === 0) {
              console.log(`Progress: ${processed}/${movies.length} (${updated} with franchises)`);
            }
          }

          resolve({ total: movies.length, processed, updated });
        }
      });
    });
  }
}

module.exports = FranchiseService;
