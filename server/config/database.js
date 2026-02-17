const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs');
const config = require('./config');

// Ensure data directory exists
const dataDir = path.dirname(config.dbPath);
console.log('Database path:', path.resolve(config.dbPath));
console.log('Database directory:', path.resolve(dataDir));
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

// Create database connection
const db = new sqlite3.Database(config.dbPath, (err) => {
  if (err) {
    console.error('Error opening database:', err.message);
  } else {
    console.log('Connected to SQLite database');
    initializeDatabase();
  }
});

// Helper function to add column if it doesn't exist
function addColumnIfNotExists(tableName, columnName, columnType) {
  db.all(`PRAGMA table_info(${tableName})`, (err, columns) => {
    if (err) {
      console.error(`Error checking ${tableName} columns:`, err.message);
      return;
    }
    const columnExists = columns.some(col => col.name === columnName);
    if (!columnExists) {
      db.run(`ALTER TABLE ${tableName} ADD COLUMN ${columnName} ${columnType}`, (err) => {
        if (err) {
          console.error(`Error adding column ${columnName}:`, err.message);
        } else {
          console.log(`Added column ${columnName} to ${tableName}`);
        }
      });
    }
  });
}

// Initialize database schema
function initializeDatabase() {
  db.serialize(() => {
    // Movies table
    db.run(`
      CREATE TABLE IF NOT EXISTS movies (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        filename TEXT NOT NULL UNIQUE,
        filepath TEXT NOT NULL,
        extracted_name TEXT,
        tmdb_id INTEGER,
        imdb_id TEXT,
        title TEXT,
        original_title TEXT,
        overview TEXT,
        release_date TEXT,
        runtime INTEGER,
        vote_average REAL,
        vote_count INTEGER,
        popularity REAL,
        poster_path TEXT,
        backdrop_path TEXT,
        genres TEXT,
        rated TEXT,
        director TEXT,
        writer TEXT,
        actors TEXT,
        imdb_rating TEXT,
        imdb_votes TEXT,
        metascore TEXT,
        awards TEXT,
        box_office TEXT,
        language TEXT,
        country TEXT,
        raw_metadata_json TEXT,
        video_codec TEXT,
        resolution TEXT,
        file_size INTEGER,
        duration INTEGER,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `, (err) => {
      if (err) {
        console.error('Error creating movies table:', err.message);
      } else {
        console.log('Movies table ready');
        // Add new columns if they don't exist (for existing databases)
        addColumnIfNotExists('movies', 'imdb_id', 'TEXT');
        addColumnIfNotExists('movies', 'rated', 'TEXT');
        addColumnIfNotExists('movies', 'director', 'TEXT');
        addColumnIfNotExists('movies', 'writer', 'TEXT');
        addColumnIfNotExists('movies', 'actors', 'TEXT');
        addColumnIfNotExists('movies', 'imdb_rating', 'TEXT');
        addColumnIfNotExists('movies', 'imdb_votes', 'TEXT');
        addColumnIfNotExists('movies', 'metascore', 'TEXT');
        addColumnIfNotExists('movies', 'awards', 'TEXT');
        addColumnIfNotExists('movies', 'box_office', 'TEXT');
        addColumnIfNotExists('movies', 'language', 'TEXT');
        addColumnIfNotExists('movies', 'country', 'TEXT');
        addColumnIfNotExists('movies', 'raw_metadata_json', 'TEXT');
        addColumnIfNotExists('movies', 'collection', 'TEXT');
        addColumnIfNotExists('movies', 'collection_order', 'INTEGER');
      }
    });

    // Genres table
    db.run(`
      CREATE TABLE IF NOT EXISTS genres (
        id INTEGER PRIMARY KEY,
        name TEXT NOT NULL UNIQUE
      )
    `);

    // Movie-Genre relationship table
    db.run(`
      CREATE TABLE IF NOT EXISTS movie_genres (
        movie_id INTEGER,
        genre_id INTEGER,
        FOREIGN KEY (movie_id) REFERENCES movies (id),
        FOREIGN KEY (genre_id) REFERENCES genres (id),
        PRIMARY KEY (movie_id, genre_id)
      )
    `);

    // Watch progress table
    db.run(`
      CREATE TABLE IF NOT EXISTS watch_progress (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        movie_id INTEGER NOT NULL,
        current_time REAL NOT NULL DEFAULT 0,
        duration REAL,
        progress_percentage REAL DEFAULT 0,
        last_watched_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (movie_id) REFERENCES movies (id) ON DELETE CASCADE,
        UNIQUE(movie_id)
      )
    `, (err) => {
      if (err) {
        console.error('Error creating watch_progress table:', err.message);
      } else {
        console.log('Watch progress table ready');
      }
    });

    // Franchise status table - tracks whether movie is part of franchise (unknown/true/false)
    db.run(`
      CREATE TABLE IF NOT EXISTS franchise_status (
        imdb_id TEXT PRIMARY KEY,
        status TEXT NOT NULL DEFAULT 'unknown',
        last_checked DATETIME,
        CHECK (status IN ('unknown', 'true', 'false'))
      )
    `, (err) => {
      if (err) {
        console.error('Error creating franchise_status table:', err.message);
      } else {
        console.log('Franchise status table ready');
      }
    });

    // Franchise relationships table - adjacency list for bidirectional franchise connections
    db.run(`
      CREATE TABLE IF NOT EXISTS franchise_relationships (
        movie_imdb_id TEXT NOT NULL,
        related_imdb_id TEXT NOT NULL,
        franchise_name TEXT NOT NULL,
        movie_order INTEGER,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (movie_imdb_id, related_imdb_id),
        FOREIGN KEY (movie_imdb_id) REFERENCES movies (imdb_id) ON DELETE CASCADE,
        FOREIGN KEY (related_imdb_id) REFERENCES movies (imdb_id) ON DELETE CASCADE
      )
    `, (err) => {
      if (err) {
        console.error('Error creating franchise_relationships table:', err.message);
      } else {
        console.log('Franchise relationships table ready');
      }
    });

    // Create indexes for better performance
    db.run(`CREATE INDEX IF NOT EXISTS idx_movies_tmdb_id ON movies(tmdb_id)`);
    db.run(`CREATE INDEX IF NOT EXISTS idx_movies_imdb_id ON movies(imdb_id)`);
    db.run(`CREATE INDEX IF NOT EXISTS idx_movies_title ON movies(title)`);
    db.run(`CREATE INDEX IF NOT EXISTS idx_movies_release_date ON movies(release_date)`);
    db.run(`CREATE INDEX IF NOT EXISTS idx_watch_progress_movie_id ON watch_progress(movie_id)`);
    db.run(`CREATE INDEX IF NOT EXISTS idx_watch_progress_last_watched ON watch_progress(last_watched_at)`);
    db.run(`CREATE INDEX IF NOT EXISTS idx_franchise_status_status ON franchise_status(status)`);
    db.run(`CREATE INDEX IF NOT EXISTS idx_franchise_relationships_movie ON franchise_relationships(movie_imdb_id)`);
    db.run(`CREATE INDEX IF NOT EXISTS idx_franchise_relationships_related ON franchise_relationships(related_imdb_id)`);
    db.run(`CREATE INDEX IF NOT EXISTS idx_franchise_relationships_name ON franchise_relationships(franchise_name)`);
  });
}

module.exports = db;
