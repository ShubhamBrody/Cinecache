const db = require('../config/database');

class Genre {
  // Get all genres
  static getAll() {
    return new Promise((resolve, reject) => {
      const sql = 'SELECT * FROM genres ORDER BY name';
      db.all(sql, [], (err, rows) => {
        if (err) {
          reject(err);
        } else {
          resolve(rows);
        }
      });
    });
  }

  // Get genre by ID
  static getById(id) {
    return new Promise((resolve, reject) => {
      const sql = 'SELECT * FROM genres WHERE id = ?';
      db.get(sql, [id], (err, row) => {
        if (err) {
          reject(err);
        } else {
          resolve(row);
        }
      });
    });
  }

  // Get genre by name
  static getByName(name) {
    return new Promise((resolve, reject) => {
      const sql = 'SELECT * FROM genres WHERE name = ?';
      db.get(sql, [name], (err, row) => {
        if (err) {
          reject(err);
        } else {
          resolve(row);
        }
      });
    });
  }

  // Create new genre
  static create(name) {
    return new Promise((resolve, reject) => {
      const sql = 'INSERT INTO genres (name) VALUES (?)';
      db.run(sql, [name], function(err) {
        if (err) {
          reject(err);
        } else {
          resolve({ id: this.lastID, name });
        }
      });
    });
  }

  // Get movies by genre
  static getMovies(genreId, limit = 20) {
    return new Promise((resolve, reject) => {
      const sql = `
        SELECT m.* FROM movies m
        INNER JOIN movie_genres mg ON m.id = mg.movie_id
        WHERE mg.genre_id = ?
        ORDER BY m.created_at DESC
        LIMIT ?
      `;
      db.all(sql, [genreId, limit], (err, rows) => {
        if (err) {
          reject(err);
        } else {
          resolve(rows);
        }
      });
    });
  }

  // Get movies by genre name
  static getMoviesByName(genreName, limit = 20) {
    return new Promise((resolve, reject) => {
      const sql = `
        SELECT m.* FROM movies m
        INNER JOIN movie_genres mg ON m.id = mg.movie_id
        INNER JOIN genres g ON mg.genre_id = g.id
        WHERE g.name = ?
        ORDER BY m.created_at DESC
        LIMIT ?
      `;
      db.all(sql, [genreName, limit], (err, rows) => {
        if (err) {
          reject(err);
        } else {
          resolve(rows);
        }
      });
    });
  }

  // Get genres for a movie
  static getForMovie(movieId) {
    return new Promise((resolve, reject) => {
      const sql = `
        SELECT g.* FROM genres g
        INNER JOIN movie_genres mg ON g.id = mg.genre_id
        WHERE mg.movie_id = ?
        ORDER BY g.name
      `;
      db.all(sql, [movieId], (err, rows) => {
        if (err) {
          reject(err);
        } else {
          resolve(rows);
        }
      });
    });
  }

  // Associate movie with genre
  static associateMovie(movieId, genreId) {
    return new Promise((resolve, reject) => {
      const sql = 'INSERT OR IGNORE INTO movie_genres (movie_id, genre_id) VALUES (?, ?)';
      db.run(sql, [movieId, genreId], function(err) {
        if (err) {
          reject(err);
        } else {
          resolve({ movieId, genreId });
        }
      });
    });
  }

  // Remove movie-genre association
  static dissociateMovie(movieId, genreId) {
    return new Promise((resolve, reject) => {
      const sql = 'DELETE FROM movie_genres WHERE movie_id = ? AND genre_id = ?';
      db.run(sql, [movieId, genreId], function(err) {
        if (err) {
          reject(err);
        } else {
          resolve({ deleted: this.changes });
        }
      });
    });
  }

  // Get genre statistics
  static getStats() {
    return new Promise((resolve, reject) => {
      const sql = `
        SELECT g.id, g.name, COUNT(mg.movie_id) as movie_count
        FROM genres g
        LEFT JOIN movie_genres mg ON g.id = mg.genre_id
        GROUP BY g.id, g.name
        ORDER BY movie_count DESC, g.name
      `;
      db.all(sql, [], (err, rows) => {
        if (err) {
          reject(err);
        } else {
          resolve(rows);
        }
      });
    });
  }
}

module.exports = Genre;
