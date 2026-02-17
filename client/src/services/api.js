import axios from 'axios';

const API_BASE_URL = '/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

export const movieService = {
  // Get all movies
  getAllMovies: async (limit = 100, offset = 0) => {
    const response = await api.get(`/movies?limit=${limit}&offset=${offset}`);
    return response.data;
  },

  // Get featured movie
  getFeaturedMovie: async () => {
    const response = await api.get('/movies/featured');
    return response.data;
  },

  // Get movie by ID
  getMovieById: async (id) => {
    const response = await api.get(`/movies/${id}`);
    return response.data;
  },

  // Search movies with filters
  searchMovies: async (query, filters = {}) => {
    let url = `/movies/search?q=${encodeURIComponent(query)}`;
    if (filters.genre) url += `&genre=${encodeURIComponent(filters.genre)}`;
    if (filters.minRating) url += `&minRating=${filters.minRating}`;
    if (filters.year) url += `&year=${filters.year}`;
    if (filters.rated) url += `&rated=${encodeURIComponent(filters.rated)}`;
    
    const response = await api.get(url);
    return response.data;
  },

  // Get movies by genre
  getMoviesByGenre: async (genre, limit = 20) => {
    const response = await api.get(`/movies/genre/${genre}?limit=${limit}`);
    return response.data;
  },

  // Get all genres
  getAllGenres: async () => {
    const response = await api.get('/movies/genres/list');
    return response.data;
  },

  // Get recently added movies
  getRecentlyAdded: async (limit = 20) => {
    const response = await api.get(`/movies/recent/added?limit=${limit}`);
    return response.data;
  },

  // Get stream URL
  getStreamUrl: (id) => {
    return `${API_BASE_URL}/stream/${id}`;
  },

  // Get image URL (supports both TMDB and OMDb)
  getImageUrl: (path, type = 'poster', size = 'w500') => {
    if (!path) return null;
    
    // If it's already a full URL (OMDb), return as-is
    if (path.startsWith('http://') || path.startsWith('https://')) {
      return path;
    }
    
    // Otherwise, it's a TMDB path
    return `https://image.tmdb.org/t/p/${size}${path}`;
  },

  // Trigger scan
  triggerScan: async () => {
    const response = await api.post('/scan/scan');
    return response.data;
  },

  // Test connections
  testOllama: async () => {
    const response = await api.get('/scan/test/ollama');
    return response.data;
  },

  testTMDB: async () => {
    const response = await api.get('/scan/test/tmdb');
    return response.data;
  },

  // AI-powered natural language search
  nlSearch: async (query) => {
    const response = await api.post('/movies/nl-search', { query });
    return response.data;
  },

  // Get AI recommendations
  getRecommendations: async (limit = 10) => {
    const response = await api.get(`/movies/recommendations?limit=${limit}`);
    return response.data;
  },

  // Get similar movies
  getSimilarMovies: async (movieId, limit = 10) => {
    const response = await api.get(`/movies/similar/${movieId}?limit=${limit}`);
    return response.data;
  },

  // Get mood-based recommendations
  getMoodRecommendations: async (mood, limit = 10) => {
    const response = await api.get(`/movies/mood/${mood}?limit=${limit}`);
    return response.data;
  },

  // Get movies from the same franchise/collection (legacy, old collection system)
  getFranchiseMovies: async (movieId) => {
    const response = await api.get(`/movies/franchise/${movieId}`);
    return response.data;
  },

  // NEW: Lazy-loading franchise detection system
  // Check franchise status (unknown/true/false)
  getFranchiseStatus: async (imdbId) => {
    if (!imdbId || imdbId === 'undefined') {
      return { success: true, status: 'false', relatedMovies: [], needsDetection: false };
    }
    const response = await api.get(`/movies/franchise-status/${imdbId}`);
    return response.data;
  },

  // Trigger on-demand franchise detection
  detectFranchise: async (imdbId) => {
    if (!imdbId || imdbId === 'undefined') {
      return { success: true, status: 'false', relatedMovies: [] };
    }
    const response = await api.post(`/movies/franchise-detect/${imdbId}`);
    return response.data;
  },

  // Get related franchise movies (graph-based adjacency list)
  getRelatedFranchiseMovies: async (imdbId) => {
    if (!imdbId || imdbId === 'undefined') {
      return { success: true, count: 0, movies: [] };
    }
    const response = await api.get(`/movies/franchise-related/${imdbId}`);
    return response.data;
  },

  // Get franchise detection statistics
  getFranchiseStats: async () => {
    const response = await api.get('/movies/franchise-stats');
    return response.data;
  }
};

export const watchService = {
  // Save watch progress
  saveProgress: async (movieId, currentTime, duration) => {
    const response = await api.post('/watch/progress', {
      movieId,
      currentTime,
      duration
    });
    return response.data;
  },

  // Get watch progress
  getProgress: async (movieId) => {
    const response = await api.get(`/watch/progress/${movieId}`);
    return response.data;
  },

  // Get continue watching list
  getContinueWatching: async (limit = 10) => {
    const response = await api.get(`/watch/continue-watching?limit=${limit}`);
    return response.data;
  },

  // Get recently watched
  getRecentlyWatched: async (limit = 20) => {
    const response = await api.get(`/watch/recently-watched?limit=${limit}`);
    return response.data;
  },

  // Delete watch progress
  deleteProgress: async (movieId) => {
    const response = await api.delete(`/watch/progress/${movieId}`);
    return response.data;
  }
};

export default api;
