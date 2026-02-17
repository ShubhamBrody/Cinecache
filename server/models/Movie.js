const db = require('../config/database');

class Movie {
  // Create a new movie record
  static create(movieData) {
    return new Promise((resolve, reject) => {
      const {
        filename, filepath, extracted_name, tmdb_id, imdb_id, title, original_title,
        overview, release_date, runtime, vote_average, vote_count, popularity,
        poster_path, backdrop_path, genres, rated, director, writer, actors,
        imdb_rating, imdb_votes, metascore, awards, box_office, language, country,
        raw_metadata_json, video_codec, resolution, file_size, duration
      } = movieData;

      const sql = `
        INSERT INTO movies (
          filename, filepath, extracted_name, tmdb_id, imdb_id, title, original_title,
          overview, release_date, runtime, vote_average, vote_count, popularity,
          poster_path, backdrop_path, genres, rated, director, writer, actors,
          imdb_rating, imdb_votes, metascore, awards, box_office, language, country,
          raw_metadata_json, video_codec, resolution, file_size, duration
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `;

      const params = [
        filename, filepath, extracted_name, tmdb_id, imdb_id, title, original_title,
        overview, release_date, runtime, vote_average, vote_count, popularity,
        poster_path, backdrop_path, JSON.stringify(genres), rated, director, writer, actors,
        imdb_rating, imdb_votes, metascore, awards, box_office, language, country,
        raw_metadata_json, video_codec, resolution, file_size, duration
      ];

      db.run(sql, params, function(err) {
        if (err) {
          reject(err);
        } else {
          resolve({ id: this.lastID, ...movieData });
        }
      });
    });
  }

  // Helper function to parse genres (handles both TMDB JSON array and OMDb comma-separated string)
  // Helper to attach genres from junction table
  static async attachGenres(movie) {
    return new Promise((resolve, reject) => {
      const sql = `
        SELECT g.name FROM genres g
        INNER JOIN movie_genres mg ON g.id = mg.genre_id
        WHERE mg.movie_id = ?
        ORDER BY g.name
      `;
      db.all(sql, [movie.id], (err, rows) => {
        if (err) {
          reject(err);
        } else {
          resolve({
            ...movie,
            genres: rows.map(r => r.name)
          });
        }
      });
    });
  }

  // Helper to attach genres to multiple movies
  static async attachGenresToMovies(movies) {
    return Promise.all(movies.map(movie => this.attachGenres(movie)));
  }

  static parseGenres(genresString) {
    if (!genresString) return [];
    
    try {
      // Try parsing as JSON first (TMDB format)
      const parsed = JSON.parse(genresString);
      if (Array.isArray(parsed)) {
        return parsed;
      }
      return [];
    } catch (e) {
      // If JSON parse fails, treat as OMDb comma-separated string
      return genresString.split(',').map(g => g.trim()).filter(g => g);
    }
  }

  // Get all movies
  static getAll(limit = 100, offset = 0) {
    return new Promise((resolve, reject) => {
      const sql = `SELECT * FROM movies ORDER BY created_at DESC LIMIT ? OFFSET ?`;
      db.all(sql, [limit, offset], (err, rows) => {
        if (err) {
          reject(err);
        } else {
          resolve(rows.map(row => ({
            ...row,
            genres: this.parseGenres(row.genres)
          })));
        }
      });
    });
  }

  // Get movie by ID
  static getById(id) {
    return new Promise((resolve, reject) => {
      const sql = `SELECT * FROM movies WHERE id = ?`;
      db.get(sql, [id], (err, row) => {
        if (err) {
          reject(err);
        } else if (row) {
          resolve({
            ...row,
            genres: this.parseGenres(row.genres)
          });
        } else {
          resolve(null);
        }
      });
    });
  }

  // Search movies by title
  static search(query) {
    return new Promise((resolve, reject) => {
      const sql = `
        SELECT * FROM movies 
        WHERE title LIKE ? OR original_title LIKE ? OR extracted_name LIKE ?
        ORDER BY popularity DESC
        LIMIT 50
      `;
      const searchTerm = `%${query}%`;
      db.all(sql, [searchTerm, searchTerm, searchTerm], (err, rows) => {
        if (err) {
          reject(err);
        } else {
          resolve(rows.map(row => ({
            ...row,
            genres: this.parseGenres(row.genres)
          })));
        }
      });
    });
  }

  // Get movies by genre
  static getByGenre(genreName, limit = 20) {
    return new Promise((resolve, reject) => {
      const sql = `
        SELECT * FROM movies 
        WHERE genres LIKE ?
        ORDER BY popularity DESC
        LIMIT ?
      `;
      db.all(sql, [`%"${genreName}"%`, limit], (err, rows) => {
        if (err) {
          reject(err);
        } else {
          resolve(rows.map(row => ({
            ...row,
            genres: this.parseGenres(row.genres)
          })));
        }
      });
    });
  }

  // Update movie
  static update(id, movieData) {
    return new Promise((resolve, reject) => {
      const fields = [];
      const values = [];

      Object.keys(movieData).forEach(key => {
        if (key !== 'id') {
          fields.push(`${key} = ?`);
          values.push(key === 'genres' ? JSON.stringify(movieData[key]) : movieData[key]);
        }
      });

      fields.push('updated_at = CURRENT_TIMESTAMP');
      values.push(id);

      const sql = `UPDATE movies SET ${fields.join(', ')} WHERE id = ?`;

      db.run(sql, values, function(err) {
        if (err) {
          reject(err);
        } else {
          resolve({ updated: this.changes });
        }
      });
    });
  }

  // Delete movie
  static delete(id) {
    return new Promise((resolve, reject) => {
      const sql = `DELETE FROM movies WHERE id = ?`;
      db.run(sql, [id], function(err) {
        if (err) {
          reject(err);
        } else {
          resolve({ deleted: this.changes });
        }
      });
    });
  }

  // Get featured movie (highest rated recent movie)
  static getFeatured() {
    return new Promise((resolve, reject) => {
      // First try to get a movie with backdrop
      const sqlWithBackdrop = `
        SELECT * FROM movies 
        WHERE backdrop_path IS NOT NULL 
        ORDER BY vote_average DESC, popularity DESC 
        LIMIT 1
      `;
      
      db.get(sqlWithBackdrop, [], (err, row) => {
        if (err) {
          reject(err);
        } else if (row) {
          resolve({
            ...row,
            genres: this.parseGenres(row.genres)
          });
        } else {
          // Fallback: get any movie if no backdrops available
          const sqlAny = `
            SELECT * FROM movies 
            ORDER BY RANDOM() 
            LIMIT 1
          `;
          db.get(sqlAny, [], (err2, row2) => {
            if (err2) {
              reject(err2);
            } else if (row2) {
              resolve({
                ...row2,
                genres: this.parseGenres(row2.genres)
              });
            } else {
              resolve(null);
            }
          });
        }
      });
    });
  }

  // Get movie by filename
  static getByFilename(filename) {
    return new Promise((resolve, reject) => {
      const sql = `SELECT * FROM movies WHERE filename = ?`;
      db.get(sql, [filename], (err, row) => {
        if (err) {
          reject(err);
        } else if (row) {
          resolve({
            ...row,
            genres: this.parseGenres(row.genres)
          });
        } else {
          resolve(null);
        }
      });
    });
  }

  // Check if movie exists by filename
  static existsByFilename(filename) {
    return new Promise((resolve, reject) => {
      const sql = `SELECT id FROM movies WHERE filename = ?`;
      db.get(sql, [filename], (err, row) => {
        if (err) {
          reject(err);
        } else {
          resolve(!!row);
        }
      });
    });
  }

  // Get recently added movies
  static getRecentlyAdded(limit = 20) {
    return new Promise((resolve, reject) => {
      const sql = `SELECT * FROM movies ORDER BY created_at DESC LIMIT ?`;
      db.all(sql, [limit], (err, rows) => {
        if (err) {
          reject(err);
        } else {
          resolve(rows.map(row => ({
            ...row,
            genres: this.parseGenres(row.genres)
          })));
        }
      });
    });
  }

  // Enhanced search (searches in title, director, actors, genres, overview)
  static enhancedSearch(query, filters = {}) {
    return new Promise((resolve, reject) => {
      // Debug: check database file
      db.get("PRAGMA database_list", [], (err,row) => {
        if (!err && row) {
          console.log('=== Database file being queried ===');
          console.log(JSON.stringify(row, null, 2));
          console.log('===================================');
        }
      });
      
      let sql = `SELECT DISTINCT m.* FROM movies m`;
      const params = [];
      let whereConditions = [];

      // Join with genres table if genre filter is specified
      if (filters.genre) {
        sql += ` INNER JOIN movie_genres mg ON m.id = mg.movie_id
                 INNER JOIN genres g ON mg.genre_id = g.id`;
      }

      // Add search query if provided
      if (query && query.trim()) {
        whereConditions.push(`(
          m.title LIKE ? OR 
          m.original_title LIKE ? OR 
          m.extracted_name LIKE ? OR
          m.director LIKE ? OR
          m.actors LIKE ? OR
          m.genres LIKE ? OR
          m.overview LIKE ?
        )`);
        const searchTerm = `%${query}%`;
        params.push(searchTerm, searchTerm, searchTerm, searchTerm, searchTerm, searchTerm, searchTerm);
      }

      // Add genre filter using junction table
      if (filters.genre) {
        whereConditions.push(`g.name = ?`);
        params.push(filters.genre);
      }

      // Add rating filter
      if (filters.minRating) {
        whereConditions.push(`(m.imdb_rating >= ? OR m.vote_average >= ?)`);
        params.push(filters.minRating, filters.minRating);
      }

      // Add year filter
      if (filters.year) {
        whereConditions.push(`m.release_date LIKE ?`);
        params.push(`${filters.year}%`);
      }

      // Add rated filter (e.g., PG, PG-13, R)
      if (filters.rated) {
        whereConditions.push(`m.rated = ?`);
        params.push(filters.rated);
      }

      // Build WHERE clause
      if (whereConditions.length > 0) {
        sql += ` WHERE ` + whereConditions.join(' AND ');
      }

      // Order results by relevance if query provided, otherwise by rating
      if (query && query.trim()) {
        const searchTerm = `%${query}%`;
        sql += ` ORDER BY 
          CASE 
            WHEN m.title LIKE ? THEN 1
            WHEN m.director LIKE ? THEN 2
            WHEN m.actors LIKE ? THEN 3
            ELSE 4
          END,
          COALESCE(m.imdb_rating, m.vote_average, 0) DESC
        `;
        params.push(searchTerm, searchTerm, searchTerm);
      } else {
        sql += ` ORDER BY COALESCE(m.imdb_rating, m.vote_average, 0) DESC`;
      }

      sql += ` LIMIT 100`;

      // Debug logging
      console.log('\n=== EnhancedSearch Debug ===');
      console.log('SQL:', sql);
      console.log('Params:', params);
      console.log('==========================\n');

      db.all(sql, params, (err, rows) => {
        if (err) {
          console.error('Database error:', err);
          reject(err);
        } else {
          console.log(`Found ${rows.length} movies before attaching genres`);
          // Attach genres from junction table
          this.attachGenresToMovies(rows)
            .then(moviesWithGenres => {
              console.log(`Returning ${moviesWithGenres.length} movies after attaching genres`);
              resolve(moviesWithGenres);
            })
            .catch(error => {
              console.error('Error attaching genres:', error);
              reject(error);
            });
        }
      });
    });
  }

  // Get all unique genres
  static getAllGenres() {
    return new Promise((resolve, reject) => {
      const sql = `SELECT DISTINCT genres FROM movies WHERE genres IS NOT NULL AND genres != ''`;
      
      db.all(sql, [], (err, rows) => {
        if (err) {
          reject(err);
        } else {
          const genresSet = new Set();
          rows.forEach(row => {
            const genres = this.parseGenres(row.genres);
            genres.forEach(genre => {
              if (genre && typeof genre === 'string') {
                genresSet.add(genre.trim());
              } else if (genre && genre.name) {
                genresSet.add(genre.name.trim());
              }
            });
          });
          resolve(Array.from(genresSet).sort());
        }
      });
    });
  }

  // Get movies by multiple genres
  static getByGenres(genres, limit = 20) {
    return new Promise((resolve, reject) => {
      if (!genres || genres.length === 0) {
        resolve([]);
        return;
      }

      const conditions = genres.map(() => 'genres LIKE ?').join(' AND ');
      const sql = `
        SELECT * FROM movies 
        WHERE ${conditions}
        ORDER BY COALESCE(imdb_rating, vote_average, 0) DESC, popularity DESC
        LIMIT ?
      `;
      
      const params = [...genres.map(g => `%${g}%`), limit];

      db.all(sql, params, (err, rows) => {
        if (err) {
          reject(err);
        } else {
          resolve(rows.map(row => ({
            ...row,
            genres: this.parseGenres(row.genres)
          })));
        }
      });
    });
  }
}

module.exports = Movie;
