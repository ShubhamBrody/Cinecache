const express = require('express');
const router = express.Router();
const movieScanner = require('../services/movieScanner');
const ollamaService = require('../services/ollamaService');
const tmdbService = require('../services/tmdbService');

// Start a full directory scan
router.post('/scan', async (req, res) => {
  try {
    // Start scan asynchronously
    movieScanner.scanDirectory()
      .then(result => {
        console.log('Background scan completed:', result);
      })
      .catch(error => {
        console.error('Background scan error:', error);
      });

    res.json({
      success: true,
      message: 'Scan started in background'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Scan a single file
router.post('/scan/file', async (req, res) => {
  try {
    const { filepath } = req.body;
    
    if (!filepath) {
      return res.status(400).json({
        success: false,
        error: 'Filepath is required'
      });
    }

    const result = await movieScanner.scanSingleFile(filepath);
    res.json(result);
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Test Ollama connection
router.get('/test/ollama', async (req, res) => {
  try {
    const isConnected = await ollamaService.testConnection();
    res.json({
      success: isConnected,
      message: isConnected ? 'Ollama is connected' : 'Ollama is not available'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Test TMDB connection
router.get('/test/tmdb', async (req, res) => {
  try {
    const isConnected = await tmdbService.testConnection();
    res.json({
      success: isConnected,
      message: isConnected ? 'TMDB API is connected' : 'TMDB API is not available'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

module.exports = router;
