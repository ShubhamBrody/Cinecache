const sqlite3 = require('sqlite3').verbose();
const path = require('path');

// Check root database
const rootDb = path.join(__dirname, 'data', 'cinecache.db');
const serverDb = path.join(__dirname, 'server', 'data', 'cinecache.db');

console.log('Root DB path:', rootDb);
console.log('Server DB path:', serverDb);

const db = new sqlite3.Database(rootDb);

db.all("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name", [], (err, rows) => {
  if (err) {
    console.error('Error:', err);
    db.close();
    return;
  }
  
  console.log('\n=== Tables in Root Database ===');
  rows.forEach(row => {
    console.log(`  - ${row.name}`);
  });
  
  // Check if genres table exists
  const hasGenres = rows.some(row => row.name === 'genres');
  console.log(`\nGenres table exists: ${hasGenres}`);
  
  if (hasGenres) {
    db.all('SELECT COUNT(*) as count FROM genres', [], (err, countRows) => {
      if (err) {
        console.error('Error:', err);
      } else {
        console.log(`Genres count: ${countRows[0].count}`);
      }
      db.close();
    });
  } else {
    db.close();
  }
});
