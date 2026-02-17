const express = require('express');
const router = express.Router();
const WatchProgress = require('../models/WatchProgress');

// Save or update watch progress
router.post('/progress', async (req, res) => {
  try {
    const { movieId, currentTime, duration } = req.body;

    if (!movieId || currentTime === undefined || !duration) {
      return res.status(400).json({
        success: false,
        error: 'movieId, currentTime, and duration are required'
      });
    }

    const progress = await WatchProgress.saveProgress(
      parseInt(movieId),
      parseFloat(currentTime),
      parseFloat(duration)
    );

    res.json({
      success: true,
      progress: progress
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Get watch progress for a movie
router.get('/progress/:movieId', async (req, res) => {
  try {
    const movieId = parseInt(req.params.movieId);
    const progress = await WatchProgress.getProgress(movieId);

    res.json({
      success: true,
      progress: progress
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Get continue watching list
router.get('/continue-watching', async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 10;
    const movies = await WatchProgress.getContinueWatching(limit);

    res.json({
      success: true,
      count: movies.length,
      movies: movies
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Get recently watched movies
router.get('/recently-watched', async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 20;
    const movies = await WatchProgress.getRecentlyWatched(limit);

    res.json({
      success: true,
      count: movies.length,
      movies: movies
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Delete watch progress
router.delete('/progress/:movieId', async (req, res) => {
  try {
    const movieId = parseInt(req.params.movieId);
    const result = await WatchProgress.deleteProgress(movieId);

    res.json({
      success: true,
      result: result
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

module.exports = router;
