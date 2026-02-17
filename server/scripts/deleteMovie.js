const readline = require('readline');
const db = require('../config/database');

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

function question(query) {
  return new Promise(resolve => rl.question(query, resolve));
}

async function searchMovies(searchTerm) {
  return new Promise((resolve, reject) => {
    const sql = `
      SELECT id, filename, extracted_name, title, tmdb_id 
      FROM movies 
      WHERE extracted_name LIKE ? OR filename LIKE ? OR title LIKE ?
      ORDER BY extracted_name
    `;
    db.all(sql, [`%${searchTerm}%`, `%${searchTerm}%`, `%${searchTerm}%`], (err, rows) => {
      if (err) reject(err);
      else resolve(rows);
    });
  });
}

async function deleteMovie(id) {
  return new Promise((resolve, reject) => {
    const sql = `DELETE FROM movies WHERE id = ?`;
    db.run(sql, [id], function(err) {
      if (err) reject(err);
      else resolve(this.changes);
    });
  });
}

async function main() {
  try {
    console.log('\n=== CineCache Movie Deletion Tool ===\n');
    
    const searchTerm = await question('Enter movie name to search (or part of name): ');
    
    if (!searchTerm || searchTerm.trim() === '') {
      console.log('Search term cannot be empty.');
      rl.close();
      return;
    }
    
    console.log('\nSearching...\n');
    const movies = await searchMovies(searchTerm.trim());
    
    if (movies.length === 0) {
      console.log('No movies found matching that search term.');
      rl.close();
      return;
    }
    
    console.log(`Found ${movies.length} movie(s):\n`);
    movies.forEach((movie, index) => {
      console.log(`[${index + 1}] ID: ${movie.id}`);
      console.log(`    Filename: ${movie.filename}`);
      console.log(`    Extracted Name: ${movie.extracted_name || 'N/A'}`);
      console.log(`    Title: ${movie.title || 'N/A'}`);
      console.log(`    TMDB ID: ${movie.tmdb_id || 'N/A'}`);
      console.log('');
    });
    
    const choice = await question('Enter the number to delete (or "all" to delete all, "cancel" to abort): ');
    
    if (choice.toLowerCase() === 'cancel') {
      console.log('\nDeletion cancelled.');
      rl.close();
      return;
    }
    
    let moviesToDelete = [];
    
    if (choice.toLowerCase() === 'all') {
      const confirm = await question(`\nAre you sure you want to delete ALL ${movies.length} movie(s)? (yes/no): `);
      if (confirm.toLowerCase() !== 'yes') {
        console.log('\nDeletion cancelled.');
        rl.close();
        return;
      }
      moviesToDelete = movies;
    } else {
      const index = parseInt(choice) - 1;
      if (isNaN(index) || index < 0 || index >= movies.length) {
        console.log('\nInvalid selection.');
        rl.close();
        return;
      }
      
      const selectedMovie = movies[index];
      const confirm = await question(`\nDelete "${selectedMovie.extracted_name || selectedMovie.filename}"? (yes/no): `);
      if (confirm.toLowerCase() !== 'yes') {
        console.log('\nDeletion cancelled.');
        rl.close();
        return;
      }
      moviesToDelete = [selectedMovie];
    }
    
    console.log('\nDeleting...\n');
    let deletedCount = 0;
    
    for (const movie of moviesToDelete) {
      try {
        await deleteMovie(movie.id);
        console.log(`✓ Deleted: ${movie.extracted_name || movie.filename} (ID: ${movie.id})`);
        deletedCount++;
      } catch (error) {
        console.error(`✗ Failed to delete ID ${movie.id}: ${error.message}`);
      }
    }
    
    console.log(`\n=== Deletion complete! ===`);
    console.log(`Deleted ${deletedCount} movie(s).`);
    
  } catch (error) {
    console.error('\nError:', error.message);
  } finally {
    rl.close();
    // Give time for the close event to complete before exiting
    setTimeout(() => process.exit(0), 100);
  }
}

main();
