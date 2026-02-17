const { Ollama } = require('ollama');
const Movie = require('../models/Movie');
const config = require('../config/config');

class NLSearchService {
  constructor() {
    this.ollama = new Ollama({ host: config.ollama.baseUrl });
    this.modelName = config.ollama.model;
  }

  /**
   * Check if Ollama is available
   */
  async isAvailable() {
    try {
      await this.ollama.list();
      return true;
    } catch (error) {
      console.log('Ollama not available:', error.message);
      return false;
    }
  }

  /**
   * Process natural language query and return structured search parameters
   */
  async parseQuery(naturalQuery) {
    try {
      const available = await this.isAvailable();
      
      if (!available) {
        // Fallback to simple keyword search
        return this.fallbackParse(naturalQuery);
      }

      const prompt = `You are a movie search assistant. Parse the following natural language query and extract all possible movie-related search parameters.

Query: "${naturalQuery}"

Extract and return ONLY a JSON object (no other text) with these fields:
{
  "Title": "movie title if mentioned, otherwise null",
  "Year": "specific year (YYYY) if mentioned, otherwise null",
  "Rated": "rating like G, PG, PG-13, R, NC-17 if mentioned, otherwise null",
  "Genre": "primary genre if mentioned (Action, Comedy, Drama, Horror, Thriller, Romance, Sci-Fi, Fantasy, Animation, Adventure, Crime, Mystery, Biography, History, War, Family), otherwise null",
  "Director": "director name if mentioned, otherwise null",
  "Writer": "writer name if mentioned, otherwise null",
  "Actors": "actor/actress name(s) if mentioned, otherwise null",
  "Language": "language if mentioned, otherwise null",
  "Country": "country if mentioned, otherwise null",
  "Plot": "plot keywords if mentioned, otherwise null",
  "minRating": "minimum rating as number 0-10 if mentioned (e.g., 'high rating' = 7.0), otherwise null",
  "mood": "emotional mood if mentioned (happy, sad, excited, scared, relaxed, thoughtful), otherwise null",
  "searchTerm": "generic search keywords not fitting other categories, otherwise null",
  "similar": "movie title if asking for similar movies, otherwise null"
}

IMPORTANT:
- For years, extract only YYYY format (e.g., 2010, 1995, 2020)
- If asking for "90s" or "1990s", set Year to "199"
- If asking for "2000s", set Year to "200"
- If asking for "2010s", set Year to "201"
- Set fields to null (not "null" string) if not mentioned
- Genre must be exact match from list
- minRating should be number, not string

Examples:
Query: "Show me action movies from 2010"
Response: {"Title":null,"Year":"2010","Rated":null,"Genre":"Action","Director":null,"Writer":null,"Actors":null,"Language":null,"Country":null,"Plot":null,"minRating":null,"mood":null,"searchTerm":null,"similar":null}

Query: "Find Christopher Nolan movies"
Response: {"Title":null,"Year":null,"Rated":null,"Genre":null,"Director":"Christopher Nolan","Writer":null,"Actors":null,"Language":null,"Country":null,"Plot":null,"minRating":null,"mood":null,"searchTerm":"Christopher Nolan movies","similar":null}

Query: "Movies like Inception with high ratings"
Response: {"Title":null,"Year":null,"Rated":null,"Genre":null,"Director":null,"Writer":null,"Actors":null,"Language":null,"Country":null,"Plot":null,"minRating":7.0,"mood":null,"searchTerm":null,"similar":"Inception"}

Query: "Comedy movies from the 90s"
Response: {"Title":null,"Year":"199","Rated":null,"Genre":"Comedy","Director":null,"Writer":null,"Actors":null,"Language":null,"Country":null,"Plot":null,"minRating":null,"mood":null,"searchTerm":null,"similar":null}

Now parse the query above:`;

      const response = await this.ollama.generate({
        model: this.modelName,
        prompt: prompt,
        stream: false,
        options: {
          temperature: 0.1, // Low temperature for consistent output
          num_predict: 200
        }
      });

      // Extract JSON from response
      const parsed = this.extractJSON(response.response);
      
      if (parsed) {
        return this.cleanParsedData(parsed);
      } else {
        console.log('Failed to parse Ollama response, using fallback');
        return this.fallbackParse(naturalQuery);
      }
    } catch (error) {
      console.error('NL parsing error:', error);
      return this.fallbackParse(naturalQuery);
    }
  }

  /**
   * Execute search based on parsed parameters
   */
  async executeSearch(parsedQuery) {
    try {
      // Handle "similar to" queries
      if (parsedQuery.similar) {
        return await this.findSimilarMovies(parsedQuery.similar);
      }

      // Handle mood-based queries
      if (parsedQuery.mood && !parsedQuery.searchTerm && !parsedQuery.Title) {
        const RecommendationEngine = require('./recommendationEngine');
        const movies = await RecommendationEngine.getMoodBasedRecommendations(parsedQuery.mood, 20);
        return movies;
      }

      // Build filters for enhanced search
      const filters = {
        genre: parsedQuery.Genre,
        minRating: parsedQuery.minRating,
        year: parsedQuery.Year,
        rated: parsedQuery.Rated
      };

      // Build search term - only use Title or Plot, NOT generic query terms
      // If we have genre/year/rating filters, those will narrow results
      let searchTerm = '';
      if (parsedQuery.Title) {
        searchTerm = parsedQuery.Title;
      } else if (parsedQuery.Director) {
        searchTerm = parsedQuery.Director;
      } else if (parsedQuery.Plot) {
        searchTerm = parsedQuery.Plot;
      }
      // Don't use Actors or searchTerm - they're often incorrectly parsed fragments
      
      console.log('=== NL Search calling enhancedSearch ===');
      console.log('searchTerm:', `"${searchTerm}"`);
      console.log('filters:', filters);
      console.log('=======================================');
      
      const movies = await Movie.enhancedSearch(searchTerm, filters);

      // Apply additional filters
      let results = movies;
      
      if (parsedQuery.Director) {
        results = results.filter(m => 
          m.director && m.director.toLowerCase().includes(parsedQuery.Director.toLowerCase())
        );
      }
      
      if (parsedQuery.Actors) {
        results = results.filter(m => 
          m.actors && m.actors.toLowerCase().includes(parsedQuery.Actors.toLowerCase())
        );
      }
      
      if (parsedQuery.Writer) {
        results = results.filter(m => 
          m.writer && m.writer.toLowerCase().includes(parsedQuery.Writer.toLowerCase())
        );
      }
      
      if (parsedQuery.Language) {
        results = results.filter(m => 
          m.language && m.language.toLowerCase().includes(parsedQuery.Language.toLowerCase())
        );
      }
      
      if (parsedQuery.Country) {
        results = results.filter(m => 
          m.country && m.country.toLowerCase().includes(parsedQuery.Country.toLowerCase())
        );
      }

      return results;
    } catch (error) {
      console.error('Search execution error:', error);
      throw error;
    }
  }

  /**
   * Find movies similar to a given title
   */
  async findSimilarMovies(title) {
    const RecommendationEngine = require('./recommendationEngine');
    
    return new Promise((resolve, reject) => {
      // First find the movie by title
      const db = require('../config/database');
      const sql = `
        SELECT * FROM movies 
        WHERE title LIKE ? OR original_title LIKE ? OR extracted_name LIKE ?
        ORDER BY COALESCE(imdb_rating, vote_average, 0) DESC
        LIMIT 1
      `;
      
      const searchTerm = `%${title}%`;
      db.get(sql, [searchTerm, searchTerm, searchTerm], async (err, movie) => {
        if (err) return reject(err);
        if (!movie) {
          // Movie not found, do general search
          const movies = await Movie.enhancedSearch(title, {});
          return resolve(movies);
        }
        
        try {
          // Get similar movies
          const similar = await RecommendationEngine.getSimilarMovies(movie.id, 20);
          resolve(similar);
        } catch (error) {
          reject(error);
        }
      });
    });
  }

  /**
   * Extract JSON from Ollama response
   */
  extractJSON(text) {
    try {
      // Try to find JSON object in the response
      const jsonMatch = text.match(/\{[^{}]*\}/);
      if (jsonMatch) {
        return JSON.parse(jsonMatch[0]);
      }
      
      // Try parsing the whole response
      return JSON.parse(text);
    } catch (error) {
      console.error('JSON extraction error:', error);
      return null;
    }
  }

  /**
   * Clean and validate parsed data
   */
  cleanParsedData(data) {
    // Normalize Genre - ensure it's a string, not an array
    let genre = data.Genre;
    if (Array.isArray(genre)) {
      genre = genre[0]; // Take first genre if array
    }
    if (genre === 'null' || !genre) {
      genre = null;
    }
    
    return {
      Title: data.Title && data.Title !== 'null' ? data.Title : null,
      Year: data.Year && data.Year !== 'null' ? data.Year : null,
      Rated: data.Rated && data.Rated !== 'null' ? data.Rated : null,
      Genre: genre,
      Director: data.Director && data.Director !== 'null' ? data.Director : null,
      Writer: data.Writer && data.Writer !== 'null' ? data.Writer : null,
      Actors: data.Actors && data.Actors !== 'null' ? data.Actors : null,
      Language: data.Language && data.Language !== 'null' ? data.Language : null,
      Country: data.Country && data.Country !== 'null' ? data.Country : null,
      Plot: data.Plot && data.Plot !== 'null' ? data.Plot : null,
      minRating: data.minRating && data.minRating !== 'null' ? parseFloat(data.minRating) : null,
      mood: data.mood && data.mood !== 'null' ? data.mood : null,
      searchTerm: data.searchTerm && data.searchTerm !== 'null' ? data.searchTerm : null,
      similar: data.similar && data.similar !== 'null' ? data.similar : null
    };
  }

  /**
   * Fallback simple parsing when Ollama is not available
   */
  fallbackParse(query) {
    const lowerQuery = query.toLowerCase();
    
    // Initialize with OMDb-like structure
    const parsed = {
      Title: null,
      Year: null,
      Rated: null,
      Genre: null,
      Director: null,
      Writer: null,
      Actors: null,
      Language: null,
      Country: null,
      Plot: null,
      minRating: null,
      mood: null,
      searchTerm: query,
      similar: null
    };

    // Detect genres
    const genres = ['action', 'comedy', 'drama', 'horror', 'thriller', 'romance', 'sci-fi', 'fantasy', 'animation', 'adventure', 'crime', 'mystery'];
    for (const genre of genres) {
      if (lowerQuery.includes(genre)) {
        parsed.Genre = genre.charAt(0).toUpperCase() + genre.slice(1);
        if (genre === 'sci-fi') parsed.Genre = 'Sci-Fi';
        break;
      }
    }

    // Detect year
    const yearMatch = lowerQuery.match(/\b(19\d{2}|20\d{2})\b/);
    if (yearMatch) {
      parsed.Year = yearMatch[1];
    }

    // Detect decade (only if no specific year found)
    if (!parsed.Year) {
      const decadeMatch = lowerQuery.match(/\b(19|20)(\d0)s\b/);
      if (decadeMatch) {
        parsed.Year = decadeMatch[1] + decadeMatch[2].charAt(0);
      }
    }

    // Detect rating requirements
    if (lowerQuery.includes('high rating') || lowerQuery.includes('highly rated') || lowerQuery.includes('best')) {
      parsed.minRating = 7.0;
    }

    // Detect content rating
    const ratedMatch = lowerQuery.match(/\b(G|PG|PG-13|R|NC-17)\b/i);
    if (ratedMatch) {
      parsed.Rated = ratedMatch[1].toUpperCase();
    }

    // Detect "similar to" queries
    const similarMatch = lowerQuery.match(/(?:similar to|like|movies like)\s+(.+?)(?:\s|$)/i);
    if (similarMatch) {
      parsed.similar = similarMatch[1].trim();
      parsed.searchTerm = null;
    }

    // Detect mood
    const moods = ['happy', 'sad', 'excited', 'scared', 'relaxed', 'thoughtful'];
    for (const mood of moods) {
      if (lowerQuery.includes(mood)) {
        parsed.mood = mood;
        break;
      }
    }
    
    // Detect director mentions
    if (lowerQuery.includes('directed by') || lowerQuery.includes('director')) {
      const directorMatch = lowerQuery.match(/directed by\s+([a-z\s]+?)(?:\s|$)/i) || 
                           lowerQuery.match(/([a-z\s]+?)\s+movies/i);
      if (directorMatch) {
        parsed.Director = directorMatch[1].trim();
      }
    }
    
    // Detect actor mentions
    if (lowerQuery.includes('starring') || lowerQuery.includes('with')) {
      const actorMatch = lowerQuery.match(/(?:starring|with)\s+([a-z\s]+?)(?:\s|$)/i);
      if (actorMatch) {
        parsed.Actors = actorMatch[1].trim();
      }
    }

    return parsed;
  }

  /**
   * Generate natural language explanation of search
   */
  async explainSearch(parsedQuery) {
    const parts = [];
    
    if (parsedQuery.similar) {
      return `Finding movies similar to "${parsedQuery.similar}"`;
    }
    
    if (parsedQuery.Title) {
      parts.push(`"${parsedQuery.Title}"`);
    }
    
    if (parsedQuery.mood) {
      parts.push(`movies for ${parsedQuery.mood} mood`);
    }
    
    if (parsedQuery.Genre) {
      parts.push(`${parsedQuery.Genre} movies`);
    }
    
    if (parsedQuery.Year) {
      const yearStr = parsedQuery.Year.length === 3 ? `${parsedQuery.Year}0s` : parsedQuery.Year;
      parts.push(`from ${yearStr}`);
    }
    
    if (parsedQuery.minRating) {
      parts.push(`with rating ${parsedQuery.minRating}+`);
    }
    
    if (parsedQuery.Director) {
      parts.push(`directed by ${parsedQuery.Director}`);
    }
    
    if (parsedQuery.Actors) {
      parts.push(`starring ${parsedQuery.Actors}`);
    }
    
    if (parsedQuery.Rated) {
      parts.push(`rated ${parsedQuery.Rated}`);
    }
    
    if (parsedQuery.searchTerm && !parsedQuery.Genre && !parsedQuery.mood && !parsedQuery.Title) {
      parts.push(`matching "${parsedQuery.searchTerm}"`);
    }
    
    return parts.length > 0 ? `Searching for ${parts.join(', ')}` : 'Searching movies';
  }
}

module.exports = new NLSearchService();
