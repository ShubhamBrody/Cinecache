// Test which database the server is actually using
const path = require('path');
const config = require('./server/config/config');

console.log('\n=== Server Database Configuration ===');
console.log('config.dbPath (raw):', config.dbPath);
console.log('config.dbPath (resolved):', path.resolve(config.dbPath));
console.log('config.ollama.model:', config.ollama.model);
console.log('============================\n');

// Now test the actual database connection
const db = require('./server/config/database');
const sqlite3 = require('sqlite3').verbose();

// Check what data is in the database
const dbPath = path.resolve(config.dbPath);
console.log('Opening database at:', dbPath);

const testDb = new sqlite3.Database(dbPath);

testDb.all('SELECT COUNT(*) as count FROM genres', [], (err, rows) => {
  if (err) {
    console.error('Error counting genres:', err);
  } else {
    console.log(`Genres in database: ${rows[0].count}`);
  }
  
  testDb.all(`
    SELECT COUNT(DISTINCT m.id) as count
    FROM movies m
    INNER JOIN movie_genres mg ON m.id = mg.movie_id
    INNER JOIN genres g ON mg.genre_id = g.id
    WHERE g.name = 'Thriller'
    AND (m.imdb_rating >= 7 OR m.vote_average >= 7)
  `, [], (err, rows) => {
    if (err) {
      console.error('Error counting thrillers:', err);
    } else {
      console.log(`Thrillers with rating >= 7: ${rows[0].count}`);
    }
    testDb.close();
    process.exit(0);
  });
});
