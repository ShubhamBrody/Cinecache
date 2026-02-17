const axios = require('axios');
const config = require('../config/config');
const { HttpsProxyAgent } = require('https-proxy-agent');

class TMDBService {
  constructor() {
    this.apiKey = config.tmdb.apiKey;
    this.baseUrl = config.tmdb.baseUrl;
    this.imageBaseUrl = config.tmdb.imageBaseUrl;
    
    // Configure proxy if available
    this.axiosConfig = {};
    if (process.env.HTTP_PROXY || process.env.HTTPS_PROXY) {
      const proxyUrl = process.env.HTTPS_PROXY || process.env.HTTP_PROXY;
      console.log(`Using proxy for TMDB: ${proxyUrl}`);
      this.axiosConfig.httpsAgent = new HttpsProxyAgent(proxyUrl);
      this.axiosConfig.proxy = false; // Disable axios default proxy
    }
  }

  // Search for a movie by title with retry logic
  async searchMovie(title, retryCount = 0, maxRetries = 2) {
    try {
      if (!this.apiKey || this.apiKey === 'your_tmdb_api_key_here') {
        console.warn('TMDB API key not configured. Please add your API key to .env file.');
        return null;
      }

      const url = `${this.baseUrl}/search/movie`;
      const params = {
        api_key: this.apiKey,
        query: title,
        language: 'en-US',
        page: 1
      };
      
      // Log the full request URL
      const fullUrl = `${url}?${new URLSearchParams(params).toString()}`;
      console.log(`  TMDB API Request: ${fullUrl}`);

      const response = await axios.get(url, {
        params: params,
        timeout: 30000, // Increased to 30 seconds
        ...this.axiosConfig
      });

      if (response.data && response.data.results && response.data.results.length > 0) {
        return response.data.results[0]; // Return the first (most relevant) result
      }

      return null;
    } catch (error) {
      // Retry logic for timeout errors
      if ((error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') && retryCount < maxRetries) {
        const waitTime = Math.pow(2, retryCount) * 1000; // Exponential backoff: 1s, 2s, 4s
        console.log(`  TMDB timeout, retrying in ${waitTime/1000}s... (attempt ${retryCount + 1}/${maxRetries})`);
        await new Promise(resolve => setTimeout(resolve, waitTime));
        return this.searchMovie(title, retryCount + 1, maxRetries);
      }
      
      if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') {
        console.error('  TMDB search timeout (all retries exhausted)');
      } else if (error.response) {
        console.error(`  TMDB search error: ${error.response.status} - ${error.response.statusText}`);
        if (error.response.status === 401) {
          console.error('  Invalid TMDB API key. Please check your .env file.');
        }
      } else {
        console.error('  TMDB search error:', error.message);
      }
      return null;
    }
  }

  // Get detailed movie information
  async getMovieDetails(tmdbId) {
    try {
      if (!this.apiKey) {
        return null;
      }

      const response = await axios.get(`${this.baseUrl}/movie/${tmdbId}`, {
        params: {
          api_key: this.apiKey,
          language: 'en-US',
          append_to_response: 'credits,videos,images'
        },
        ...this.axiosConfig
      });

      return response.data;
    } catch (error) {
      console.error('TMDB details error:', error.message);
      if (error.response) {
        console.error('TMDB response status:', error.response.status);
      }
      return null;
    }
  }

  // Get full image URL
  getImageUrl(path, size = 'original') {
    if (!path) return null;
    
    // Available sizes: w92, w154, w185, w342, w500, w780, original
    return `${this.imageBaseUrl}/${size}${path}`;
  }

  // Get poster URL
  getPosterUrl(path, size = 'w500') {
    return this.getImageUrl(path, size);
  }

  // Get backdrop URL
  getBackdropUrl(path, size = 'original') {
    return this.getImageUrl(path, size);
  }

  // Process movie metadata from TMDB
  async getMovieMetadata(movieTitle) {
    try {
      // Search for the movie
      const searchResult = await this.searchMovie(movieTitle);
      
      if (!searchResult) {
        return null;
      }

      // Get detailed information
      const details = await this.getMovieDetails(searchResult.id);

      if (!details) {
        return {
          tmdb_id: searchResult.id,
          title: searchResult.title,
          original_title: searchResult.original_title,
          overview: searchResult.overview,
          release_date: searchResult.release_date,
          vote_average: searchResult.vote_average,
          vote_count: searchResult.vote_count,
          popularity: searchResult.popularity,
          poster_path: searchResult.poster_path,
          backdrop_path: searchResult.backdrop_path,
          genres: []
        };
      }

      return {
        tmdb_id: details.id,
        title: details.title,
        original_title: details.original_title,
        overview: details.overview,
        release_date: details.release_date,
        runtime: details.runtime,
        vote_average: details.vote_average,
        vote_count: details.vote_count,
        popularity: details.popularity,
        poster_path: details.poster_path,
        backdrop_path: details.backdrop_path,
        genres: details.genres || []
      };
    } catch (error) {
      console.error('Error getting movie metadata:', error.message);
      return null;
    }
  }

  // Test API connection
  async testConnection() {
    try {
      if (!this.apiKey) {
        return false;
      }
      
      const response = await axios.get(`${this.baseUrl}/configuration`, {
        params: { api_key: this.apiKey }
      });
      
      return response.status === 200;
    } catch (error) {
      console.error('TMDB connection test failed:', error.message);
      return false;
    }
  }
}

module.exports = new TMDBService();
