const express = require('express');
const router = express.Router();
const db = require('../config/database');

// Test genres table directly
router.get('/test/genres', async (req, res) => {
  db.all('SELECT * FROM genres', [], (err, rows) => {
    if (err) {
      res.json({ error: err.message });
    } else {
      res.json({ count: rows.length, genres: rows });
    }
  });
});

// Test movie_genres table
router.get('/test/movie-genres', async (req, res) => {
  db.all('SELECT COUNT(*) as count FROM movie_genres', [], (err, rows) => {
    if (err) {
      res.json({ error: err.message });
    } else {
      res.json(rows[0]);
    }
  });
});

module.exports = router;
