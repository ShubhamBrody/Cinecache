const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });

// Resolve database path to absolute path (relative to project root)
const dbPath = process.env.DB_PATH || './data/cinecache.db';
const absoluteDbPath = path.isAbsolute(dbPath) 
  ? dbPath 
  : path.resolve(__dirname, '../..', dbPath);

module.exports = {
  port: process.env.PORT || 5000,
  nodeEnv: process.env.NODE_ENV || 'development',
  moviesPath: process.env.MOVIES_PATH || 'D:\\Movies-Shows-Anime',
  dbPath: absoluteDbPath,
  tmdb: {
    apiKey: process.env.TMDB_API_KEY,
    baseUrl: process.env.TMDB_BASE_URL || 'https://api.themoviedb.org/3',
    imageBaseUrl: 'https://image.tmdb.org/t/p'
  },
  omdbApiKey: process.env.OMDB_API_KEY,
  ollama: {
    baseUrl: process.env.OLLAMA_BASE_URL || 'http://localhost:11434',
    model: process.env.OLLAMA_MODEL || 'llama2'
  },
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173'
};
