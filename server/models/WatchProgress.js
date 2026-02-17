const db = require('../config/database');

class WatchProgress {
  // Save or update watch progress
  static saveProgress(movieId, currentTime, duration) {
    return new Promise((resolve, reject) => {
      const progressPercentage = duration > 0 ? (currentTime / duration) * 100 : 0;
      
      const sql = `
        INSERT INTO watch_progress (movie_id, current_time, duration, progress_percentage, last_watched_at)
        VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)
        ON CONFLICT(movie_id) DO UPDATE SET
          current_time = excluded.current_time,
          duration = excluded.duration,
          progress_percentage = excluded.progress_percentage,
          last_watched_at = CURRENT_TIMESTAMP
      `;

      db.run(sql, [movieId, currentTime, duration, progressPercentage], function(err) {
        if (err) {
          reject(err);
        } else {
          resolve({ 
            id: this.lastID,
            movieId,
            currentTime,
            duration,
            progressPercentage
          });
        }
      });
    });
  }

  // Get watch progress for a specific movie
  static getProgress(movieId) {
    return new Promise((resolve, reject) => {
      const sql = `SELECT * FROM watch_progress WHERE movie_id = ?`;
      
      db.get(sql, [movieId], (err, row) => {
        if (err) {
          reject(err);
        } else {
          resolve(row || null);
        }
      });
    });
  }

  // Get all continue watching movies (with progress < 95%)
  static getContinueWatching(limit = 10) {
    return new Promise((resolve, reject) => {
      const sql = `
        SELECT 
          m.*,
          wp.current_time,
          wp.duration,
          wp.progress_percentage,
          wp.last_watched_at
        FROM watch_progress wp
        INNER JOIN movies m ON wp.movie_id = m.id
        WHERE wp.progress_percentage > 5 AND wp.progress_percentage < 95
        ORDER BY wp.last_watched_at DESC
        LIMIT ?
      `;

      db.all(sql, [limit], (err, rows) => {
        if (err) {
          reject(err);
        } else {
          resolve(rows);
        }
      });
    });
  }

  // Delete watch progress
  static deleteProgress(movieId) {
    return new Promise((resolve, reject) => {
      const sql = `DELETE FROM watch_progress WHERE movie_id = ?`;
      
      db.run(sql, [movieId], function(err) {
        if (err) {
          reject(err);
        } else {
          resolve({ deleted: this.changes });
        }
      });
    });
  }

  // Get recently watched movies (all with progress)
  static getRecentlyWatched(limit = 20) {
    return new Promise((resolve, reject) => {
      const sql = `
        SELECT 
          m.*,
          wp.current_time,
          wp.duration,
          wp.progress_percentage,
          wp.last_watched_at
        FROM watch_progress wp
        INNER JOIN movies m ON wp.movie_id = m.id
        ORDER BY wp.last_watched_at DESC
        LIMIT ?
      `;

      db.all(sql, [limit], (err, rows) => {
        if (err) {
          reject(err);
        } else {
          resolve(rows);
        }
      });
    });
  }
}

module.exports = WatchProgress;
