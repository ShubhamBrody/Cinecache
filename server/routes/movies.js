const express = require('express');
const router = express.Router();
const Movie = require('../models/Movie');
const Genre = require('../models/Genre');
const tmdbService = require('../services/tmdbService');
const RecommendationEngine = require('../services/recommendationEngine');
const nlSearchService = require('../services/nlSearchService');
const FranchiseService = require('../services/franchiseService');
const FranchiseRelationshipService = require('../services/franchiseRelationshipService');
const db = require('../config/database');

// Get all movies
router.get('/', async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 100;
    const offset = parseInt(req.query.offset) || 0;
    
    const movies = await Movie.getAll(limit, offset);
    const moviesWithGenres = await Movie.attachGenresToMovies(movies);
    
    res.json({
      success: true,
      count: moviesWithGenres.length,
      movies: moviesWithGenres
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Get featured movie
router.get('/featured', async (req, res) => {
  try {
    const movie = await Movie.getFeatured();
    
    if (!movie) {
      return res.status(404).json({
        success: false,
        error: 'No featured movie found'
      });
    }

    const movieWithGenres = await Movie.attachGenres(movie);

    res.json({
      success: true,
      movie: movieWithGenres
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Search movies
router.get('/search', async (req, res) => {
  try {
    const query = req.query.q || '';

    // Enhanced search with filters
    const filters = {
      genre: req.query.genre,
      minRating: req.query.minRating ? parseFloat(req.query.minRating) : null,
      year: req.query.year,
      rated: req.query.rated
    };

    // Check if we have at least a query or some filters
    const hasFilters = filters.genre || filters.minRating || filters.year || filters.rated;
    if (!query && !hasFilters) {
      return res.status(400).json({
        success: false,
        error: 'Search query or filters are required'
      });
    }

    const movies = await Movie.enhancedSearch(query, filters);
    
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

// AI-powered natural language search
router.post('/nl-search', async (req, res) => {
  try {
    const { query } = req.body;
    
    if (!query) {
      return res.status(400).json({
        success: false,
        error: 'Natural language query is required'
      });
    }

    // Parse the natural language query
    const parsedQuery = await nlSearchService.parseQuery(query);
    
    // Execute the search
    const movies = await nlSearchService.executeSearch(parsedQuery);
    
    // Get explanation
    const explanation = await nlSearchService.explainSearch(parsedQuery);
    
    res.json({
      success: true,
      query: query,
      parsed: parsedQuery,
      explanation: explanation,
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

// Get AI-powered recommendations
router.get('/recommendations', async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 10;
    
    const recommendations = await RecommendationEngine.getRecommendations(limit);
    
    res.json({
      success: true,
      count: recommendations.length,
      movies: recommendations
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Get similar movies
router.get('/similar/:movieId', async (req, res) => {
  try {
    const movieId = parseInt(req.params.movieId);
    const limit = parseInt(req.query.limit) || 10;
    
    const similar = await RecommendationEngine.getSimilarMovies(movieId, limit);
    
    res.json({
      success: true,
      count: similar.length,
      movies: similar
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Get mood-based recommendations
router.get('/mood/:mood', async (req, res) => {
  try {
    const mood = req.params.mood;
    const limit = parseInt(req.query.limit) || 10;
    
    const movies = await RecommendationEngine.getMoodBasedRecommendations(mood, limit);
    
    res.json({
      success: true,
      mood: mood,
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

// Get movies from the same franchise/collection
router.get('/franchise/:movieId', async (req, res) => {
  try {
    const movieId = parseInt(req.params.movieId);
    
    // First, get the movie to find its collection
    const movie = await Movie.getById(movieId);
    
    if (!movie) {
      return res.status(404).json({
        success: false,
        error: 'Movie not found'
      });
    }

    // If movie has no collection, return empty array
    if (!movie.collection) {
      return res.json({
        success: true,
        collection: null,
        count: 0,
        movies: []
      });
    }

    // Get all movies in the same collection (excluding current movie)
    const collectionMovies = await FranchiseService.getCollectionMovies(
      db,
      movie.collection,
      movieId
    );

    // Attach genres to movies
    const moviesWithGenres = await Movie.attachGenresToMovies(collectionMovies);

    res.json({
      success: true,
      collection: movie.collection,
      count: moviesWithGenres.length,
      movies: moviesWithGenres
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Get movies by genre
router.get('/genre/:genre', async (req, res) => {
  try {
    const genreName = req.params.genre;
    const limit = parseInt(req.query.limit) || 20;
    
    const movies = await Genre.getMoviesByName(genreName, limit);
    
    // Attach genres to each movie
    const moviesWithGenres = await Promise.all(
      movies.map(async (movie) => {
        const genres = await Genre.getForMovie(movie.id);
        return { ...movie, genres };
      })
    );
    
    res.json({
      success: true,
      genre: genreName,
      count: moviesWithGenres.length,
      movies: moviesWithGenres
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Get all genres
router.get('/genres/list', async (req, res) => {
  try {
    const genresWithStats = await Genre.getStats();
    const genreNames = genresWithStats
      .filter(g => g.movie_count > 0)
      .map(g => g.name);
    
    res.json({
      success: true,
      count: genreNames.length,
      genres: genreNames,
      stats: genresWithStats
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Get recently added movies
router.get('/recent/added', async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 20;
    const movies = await Movie.getRecentlyAdded(limit);
    const moviesWithGenres = await Movie.attachGenresToMovies(movies);
    
    res.json({
      success: true,
      count: moviesWithGenres.length,
      movies: moviesWithGenres
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Get movie by ID
router.get('/:id', async (req, res) => {
  try {
    const movie = await Movie.getById(req.params.id);
    
    if (!movie) {
      return res.status(404).json({
        success: false,
        error: 'Movie not found'
      });
    }

    const movieWithGenres = await Movie.attachGenres(movie);

    res.json({
      success: true,
      movie: movieWithGenres
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Update movie
router.put('/:id', async (req, res) => {
  try {
    const result = await Movie.update(req.params.id, req.body);
    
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

// Delete movie
router.delete('/:id', async (req, res) => {
  try {
    const result = await Movie.delete(req.params.id);
    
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

// Get TMDB image URL helper
router.get('/image/:type/:path(*)', (req, res) => {
  const { type, path } = req.params;
  const size = req.query.size || 'original';
  
  let url;
  if (type === 'poster') {
    url = tmdbService.getPosterUrl(`/${path}`, size);
  } else if (type === 'backdrop') {
    url = tmdbService.getBackdropUrl(`/${path}`, size);
  } else {
    url = tmdbService.getImageUrl(`/${path}`, size);
  }
  
  if (url) {
    res.redirect(url);
  } else {
    res.status(404).json({ error: 'Image not found' });
  }
});

// ============================================
// NEW: Lazy-Loading Franchise Detection API
// ============================================

/**
 * Check franchise status for a movie (called when user clicks play)
 * Returns: { status: 'unknown'|'true'|'false', relatedMovies: [], needsDetection: boolean }
 */
router.get('/franchise-status/:imdbId', async (req, res) => {
  try {
    const { imdbId } = req.params;
    
    if (!imdbId || imdbId === 'undefined') {
      return res.status(400).json({
        success: false,
        error: 'IMDB ID is required'
      });
    }

    // Get movie title for context
    const movie = await new Promise((resolve, reject) => {
      db.get('SELECT title FROM movies WHERE imdb_id = ?', [imdbId], (err, row) => {
        if (err) reject(err);
        else resolve(row);
      });
    });

    if (!movie) {
      return res.status(404).json({
        success: false,
        error: 'Movie not found'
      });
    }

    const result = await FranchiseRelationshipService.checkFranchiseStatus(
      db,
      imdbId,
      movie.title
    );

    res.json({
      success: true,
      ...result
    });
  } catch (error) {
    console.error('Franchise status check error:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * Trigger on-demand franchise detection for a movie with 'unknown' status
 * This is called automatically when user plays a movie that hasn't been analyzed yet
 */
router.post('/franchise-detect/:imdbId', async (req, res) => {
  try {
    const { imdbId } = req.params;
    
    if (!imdbId || imdbId === 'undefined') {
      return res.status(400).json({
        success: false,
        error: 'IMDB ID is required'
      });
    }

    // Get movie details
    const movie = await new Promise((resolve, reject) => {
      db.get('SELECT title FROM movies WHERE imdb_id = ?', [imdbId], (err, row) => {
        if (err) reject(err);
        else resolve(row);
      });
    });

    if (!movie) {
      return res.status(404).json({
        success: false,
        error: 'Movie not found'
      });
    }

    console.log(`🎬 Triggering on-demand franchise detection for: ${movie.title}`);

    // Perform AI-powered franchise detection
    const result = await FranchiseRelationshipService.detectFranchiseOnDemand(
      db,
      imdbId,
      movie.title
    );

    res.json({
      success: true,
      ...result,
      message: result.status === 'true' 
        ? `Found ${result.relatedMovies.length} related movies`
        : 'No franchise connections found'
    });
  } catch (error) {
    console.error('On-demand franchise detection error:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * Get related franchise movies using new graph-based system
 * Fast O(1) lookup with adjacency list
 */
router.get('/franchise-related/:imdbId', async (req, res) => {
  try {
    const { imdbId } = req.params;
    
    if (!imdbId || imdbId === 'undefined') {
      return res.json({
        success: true,
        count: 0,
        movies: []
      });
    }

    const relatedMovies = await FranchiseRelationshipService.getRelatedMovies(db, imdbId);

    res.json({
      success: true,
      count: relatedMovies.length,
      franchiseName: relatedMovies[0]?.franchise_name || null,
      movies: relatedMovies
    });
  } catch (error) {
    console.error('Get related movies error:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * Get franchise detection statistics
 */
router.get('/franchise-stats', async (req, res) => {
  try {
    const stats = await FranchiseRelationshipService.getStatistics(db);
    
    res.json({
      success: true,
      stats: {
        unknown: stats.unknown || 0,
        inFranchise: stats.true || 0,
        standalone: stats.false || 0,
        total: (stats.unknown || 0) + (stats.true || 0) + (stats.false || 0)
      }
    });
  } catch (error) {
    console.error('Franchise stats error:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

module.exports = router;
