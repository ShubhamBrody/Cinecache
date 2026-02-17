const db = require('../config/database');

// Check movies missing OMDb metadata
db.all(`
  SELECT id, filename, extracted_name, imdb_id 
  FROM movies 
  WHERE extracted_name IS NOT NULL AND imdb_id IS NULL
  ORDER BY extracted_name
`, [], (err, rows) => {
  if (err) {
    console.error('Error querying database:', err.message);
    process.exit(1);
  }

  console.log('\n=== Movies Missing OMDb Metadata ===');
  console.log(`Total: ${rows.length}\n`);

  if (rows.length === 0) {
    console.log('All movies have OMDb metadata!');
  } else {
    console.log('API calls needed:\n');
    rows.forEach((movie, index) => {
      const searchTitle = encodeURIComponent(movie.extracted_name);
      const apiUrl = `http://www.omdbapi.com/?apikey=bacc7821&t=${searchTitle}&type=movie&plot=full`;
      console.log(`${index + 1}. ${movie.extracted_name}`);
      console.log(`   File: ${movie.filename}`);
      console.log(`   API: ${apiUrl}`);
      console.log('');
    });
  }

  // Also show movies with metadata
  db.all(`
    SELECT COUNT(*) as count FROM movies WHERE imdb_id IS NOT NULL
  `, [], (err2, rows2) => {
    if (!err2 && rows2.length > 0) {
      console.log(`\nMovies with OMDb metadata: ${rows2[0].count}`);
    }
    
    // Show total movies
    db.all(`SELECT COUNT(*) as count FROM movies`, [], (err3, rows3) => {
      if (!err3 && rows3.length > 0) {
        console.log(`Total movies in database: ${rows3[0].count}`);
      }
      process.exit(0);
    });
  });
});
