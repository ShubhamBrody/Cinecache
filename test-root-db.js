const sqlite3 = require('sqlite3').verbose();
const path = require('path');

// Use ROOT database (the one the server uses)
const db = new sqlite3.Database('./data/cinecache.db');

console.log('Testing ROOT database (the one server uses)\n');

// Test 1: Count all movies
db.all('SELECT COUNT(*) as count FROM movies', [], (err, rows) => {
  if (err) {
    console.error('Error:', err);
    return;
  }
  console.log(`Total movies in database: ${rows[0].count}`);
  
  // Test 2: Count Thriller genre
  db.all('SELECT id, name FROM genres WHERE name = ?', ['Thriller'], (err, genres) => {
    if (err) {
      console.error('Error:', err);
      return;
    }
    
    if (genres.length === 0) {
      console.log('\nNo "Thriller" genre found!');
      console.log('Lets check what genres exist:');
      db.all('SELECT * FROM genres ORDER BY name', [], (err, allGenres) => {
        allGenres.forEach(g => console.log(`  - ${g.name}`));
        db.close();
      });
    } else {
      const genreId = genres[0].id;
      console.log(`\nThriller genre ID: ${genreId}`);
      
      // Test 3: Count thriller movies with high ratings
      const sql = `
        SELECT COUNT(DISTINCT m.id) as count
        FROM movies m
        INNER JOIN movie_genres mg ON m.id = mg.movie_id
        WHERE mg.genre_id = ?
        AND (m.imdb_rating >= 7 OR m.vote_average >= 7)
      `;
      
      db.all(sql, [genreId], (err, rows) => {
        if (err) {
          console.error('Error:', err);
          db.close();
          return;
        }
        console.log(`Thrillers with rating >= 7: ${rows[0].count}`);
        
        // Test 4: Get first 3 examples
        const sql2 = `
          SELECT DISTINCT m.id, m.title, m.imdb_rating, m.vote_average
          FROM movies m
          INNER JOIN movie_genres mg ON m.id = mg.movie_id
          WHERE mg.genre_id = ?
          AND (m.imdb_rating >= 7 OR m.vote_average >= 7)
          ORDER BY m.imdb_rating DESC
          LIMIT 3
        `;
        
        db.all(sql2, [genreId], (err, movies) => {
          if (err) {
            console.error('Error:', err);
          } else {
            console.log('\nFirst 3 examples:');
            movies.forEach(m => {
              console.log(`  - ${m.title} (IMDb: ${m.imdb_rating}, TMDb: ${m.vote_average})`);
            });
          }
          db.close();
        });
      });
    }
  });
});
