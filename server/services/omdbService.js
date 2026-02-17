const axios = require('axios');
const config = require('../config/config');
const fs = require('fs');
const path = require('path');

// Ensure JSON backup directory exists
const jsonBackupDir = path.join(__dirname, '../../data/omdb_responses');
if (!fs.existsSync(jsonBackupDir)) {
  fs.mkdirSync(jsonBackupDir, { recursive: true });
}

class OMDbService {
  constructor() {
    this.apiKey = config.omdbApiKey;
    this.baseUrl = 'http://www.omdbapi.com/';
    this.requestDelay = 1000; // 1 second between requests to respect rate limits
    this.lastRequestTime = 0;
  }

  /**
   * Add delay between requests to respect rate limits
   */
  async rateLimit() {
    const now = Date.now();
    const timeSinceLastRequest = now - this.lastRequestTime;
    if (timeSinceLastRequest < this.requestDelay) {
      await new Promise(resolve => setTimeout(resolve, this.requestDelay - timeSinceLastRequest));
    }
    this.lastRequestTime = Date.now();
  }

  /**
   * Save raw JSON response to file for backup
   */
  saveRawResponse(movieTitle, data) {
    try {
      const sanitizedTitle = movieTitle.replace(/[^a-z0-9]/gi, '_').toLowerCase();
      const timestamp = Date.now();
      const filename = `${sanitizedTitle}_${timestamp}.json`;
      const filepath = path.join(jsonBackupDir, filename);
      fs.writeFileSync(filepath, JSON.stringify(data, null, 2));
      console.log(`Saved raw OMDb response to ${filename}`);
      return filepath;
    } catch (error) {
      console.error('Error saving raw response:', error.message);
      return null;
    }
  }

  /**
   * Search for a movie by title
   * @param {string} title - Movie title to search
   * @param {number} year - Optional year to narrow search
   * @returns {Promise<Object|null>} Movie data or null if not found
   */
  async searchMovie(title, year = null) {
    try {
      await this.rateLimit();

      const params = {
        apikey: this.apiKey,
        t: title,
        type: 'movie',
        plot: 'full'
      };

      if (year) {
        params.y = year;
      }

      console.log(`Searching OMDb for: ${title}${year ? ` (${year})` : ''}`);

      const response = await axios.get(this.baseUrl, {
        params,
        timeout: 10000
      });

      if (response.data.Response === 'False') {
        console.log(`OMDb: Movie not found - ${title}`);
        return null;
      }

      // Save raw response to JSON file
      this.saveRawResponse(title, response.data);

      return this.mapOMDbData(response.data);
    } catch (error) {
      console.error('OMDb search error:', error.message);
      return null;
    }
  }

  /**
   * Search by IMDb ID
   * @param {string} imdbId - IMDb ID (e.g., tt1234567)
   * @returns {Promise<Object|null>} Movie data or null if not found
   */
  async getByImdbId(imdbId) {
    try {
      await this.rateLimit();

      const params = {
        apikey: this.apiKey,
        i: imdbId,
        plot: 'full'
      };

      console.log(`Fetching OMDb data for IMDb ID: ${imdbId}`);

      const response = await axios.get(this.baseUrl, {
        params,
        timeout: 10000
      });

      if (response.data.Response === 'False') {
        console.log(`OMDb: Movie not found for IMDb ID - ${imdbId}`);
        return null;
      }

      // Save raw response to JSON file
      this.saveRawResponse(imdbId, response.data);

      return this.mapOMDbData(response.data);
    } catch (error) {
      console.error('OMDb fetch error:', error.message);
      return null;
    }
  }

  /**
   * Map OMDb API response to our database schema
   * @param {Object} omdbData - Raw OMDb response
   * @returns {Object} Mapped data for database
   */
  mapOMDbData(omdbData) {
    // Extract year from Released date if available
    let releaseDate = null;
    if (omdbData.Released && omdbData.Released !== 'N/A') {
      try {
        const date = new Date(omdbData.Released);
        releaseDate = date.toISOString().split('T')[0]; // YYYY-MM-DD format
      } catch (e) {
        console.log('Could not parse release date:', omdbData.Released);
      }
    }

    // Parse runtime (e.g., "120 min" -> 120)
    let runtime = null;
    if (omdbData.Runtime && omdbData.Runtime !== 'N/A') {
      const match = omdbData.Runtime.match(/(\d+)/);
      if (match) {
        runtime = parseInt(match[1]);
      }
    }

    // Get poster URL (OMDb returns full URL)
    const posterPath = (omdbData.Poster && omdbData.Poster !== 'N/A') ? omdbData.Poster : null;

    // Parse genres from comma-separated string to array
    let genres = [];
    if (omdbData.Genre && omdbData.Genre !== 'N/A') {
      genres = omdbData.Genre.split(',').map(g => g.trim());
    }

    return {
      imdb_id: omdbData.imdbID || null,
      title: omdbData.Title || null,
      original_title: omdbData.Title || null,
      overview: omdbData.Plot !== 'N/A' ? omdbData.Plot : null,
      release_date: releaseDate,
      runtime: runtime,
      genres: genres,
      poster_path: posterPath,
      rated: omdbData.Rated !== 'N/A' ? omdbData.Rated : null,
      director: omdbData.Director !== 'N/A' ? omdbData.Director : null,
      writer: omdbData.Writer !== 'N/A' ? omdbData.Writer : null,
      actors: omdbData.Actors !== 'N/A' ? omdbData.Actors : null,
      imdb_rating: omdbData.imdbRating !== 'N/A' ? omdbData.imdbRating : null,
      imdb_votes: omdbData.imdbVotes !== 'N/A' ? omdbData.imdbVotes : null,
      metascore: omdbData.Metascore !== 'N/A' ? omdbData.Metascore : null,
      awards: omdbData.Awards !== 'N/A' ? omdbData.Awards : null,
      box_office: omdbData.BoxOffice !== 'N/A' ? omdbData.BoxOffice : null,
      language: omdbData.Language !== 'N/A' ? omdbData.Language : null,
      country: omdbData.Country !== 'N/A' ? omdbData.Country : null,
      raw_metadata_json: JSON.stringify(omdbData)
    };
  }

  /**
   * Get poster URL (OMDb returns full URL directly)
   * @param {string} posterPath - Poster path or URL
   * @returns {string|null} Full poster URL
   */
  getPosterUrl(posterPath) {
    if (!posterPath || posterPath === 'N/A') {
      return null;
    }
    return posterPath; // OMDb already returns full URL
  }
}

module.exports = new OMDbService();
