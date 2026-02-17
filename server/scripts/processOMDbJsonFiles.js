const fs = require('fs');
const path = require('path');
const sqlite3 = require('sqlite3').verbose();

const db = new sqlite3.Database('./data/cinecache.db');
const jsonDir = './data/omdb_responses';

// Statistics
const stats = {
  totalFiles: 0,
  processed: 0,
  failed: 0,
  genresCreated: 0,
  moviesUpdated: 0,
  unclassified: 0
};

// Helper to get or create genre
function getOrCreateGenre(genreName) {
  return new Promise((resolve, reject) => {
    db.get('SELECT id FROM genres WHERE name = ?', [genreName], (err, row) => {
      if (err) {
        reject(err);
      } else if (row) {
        resolve(row.id);
      } else {
        // Create new genre
        db.run('INSERT INTO genres (name) VALUES (?)', [genreName], function(err) {
          if (err) {
            reject(err);
          } else {
            console.log(`  Created new genre: ${genreName}`);
            stats.genresCreated++;
            resolve(this.lastID);
          }
        });
      }
    });
  });
}

// Helper to find movie by title
function findMovieByTitle(title) {
  return new Promise((resolve, reject) => {
    // Try exact match first
    db.get('SELECT id FROM movies WHERE title = ? OR extracted_name = ?', [title, title], (err, row) => {
      if (err) {
        reject(err);
      } else {
        resolve(row ? row.id : null);
      }
    });
  });
}

// Helper to associate movie with genre
function associateMovieGenre(movieId, genreId) {
  return new Promise((resolve, reject) => {
    db.run(
      'INSERT OR IGNORE INTO movie_genres (movie_id, genre_id) VALUES (?, ?)',
      [movieId, genreId],
      (err) => {
        if (err) {
          reject(err);
        } else {
          resolve();
        }
      }
    );
  });
}

// Helper to update movie with imdb_id
function updateMovieImdbId(movieId, imdbId) {
  return new Promise((resolve, reject) => {
    db.run('UPDATE movies SET imdb_id = ? WHERE id = ?', [imdbId, movieId], (err) => {
      if (err) {
        reject(err);
      } else {
        resolve();
      }
    });
  });
}

// Process a single JSON file
async function processJsonFile(filename) {
  try {
    const filePath = path.join(jsonDir, filename);
    const content = fs.readFileSync(filePath, 'utf8');
    const data = JSON.parse(content);

    if (data.Response === 'False') {
      console.log(`  ⊘ Skipping ${filename} - Movie not found in OMDb`);
      stats.failed++;
      return;
    }

    const title = data.Title;
    const imdbId = data.imdbID;
    const genreString = data.Genre;

    console.log(`\n[${stats.processed + 1}/${stats.totalFiles}] Processing: ${title}`);
    console.log(`  IMDb ID: ${imdbId}`);
    console.log(`  Genres: ${genreString || 'N/A'}`);

    // Find movie in database
    const movieId = await findMovieByTitle(title);
    
    if (!movieId) {
      console.log(`  ✗ Movie not found in database: ${title}`);
      stats.failed++;
      return;
    }

    // Update movie with IMDb ID
    await updateMovieImdbId(movieId, imdbId);

    // Process genres
    if (genreString && genreString !== 'N/A') {
      const genres = genreString.split(',').map(g => g.trim());
      
      for (const genreName of genres) {
        const genreId = await getOrCreateGenre(genreName);
        await associateMovieGenre(movieId, genreId);
      }
      
      console.log(`  ✓ Updated with ${genres.length} genre(s)`);
      stats.moviesUpdated++;
    } else {
      // Add to Unclassified
      const unclassifiedId = await getOrCreateGenre('Unclassified');
      await associateMovieGenre(movieId, unclassifiedId);
      console.log(`  ⊙ Added to Unclassified (no genres in OMDb)`);
      stats.unclassified++;
      stats.moviesUpdated++;
    }

    stats.processed++;

  } catch (error) {
    console.error(`  ✗ Error processing ${filename}:`, error.message);
    stats.failed++;
  }
}

// Main processing function
async function processAllJsonFiles() {
  console.log('=== Processing OMDb JSON Files ===\n');

  try {
    // Get all JSON files
    const files = fs.readdirSync(jsonDir).filter(f => f.endsWith('.json'));
    stats.totalFiles = files.length;

    console.log(`Found ${stats.totalFiles} JSON files to process\n`);

    // Create Unclassified genre preemptively
    await getOrCreateGenre('Unclassified');

    // Process each file sequentially
    for (const file of files) {
      await processJsonFile(file);
      
      // Progress update every 25 files
      if ((stats.processed + stats.failed) % 25 === 0) {
        console.log(`\n--- Progress: ${stats.processed + stats.failed}/${stats.totalFiles} ---\n`);
      }
    }

    // Final statistics
    console.log('\n=== Processing Complete ===');
    console.log(`Total files: ${stats.totalFiles}`);
    console.log(`Successfully processed: ${stats.processed}`);
    console.log(`Failed/Skipped: ${stats.failed}`);
    console.log(`New genres created: ${stats.genresCreated}`);
    console.log(`Movies updated: ${stats.moviesUpdated}`);
    console.log(`Unclassified movies: ${stats.unclassified}`);

    // Show all genres
    db.all('SELECT name FROM genres ORDER BY name', [], (err, rows) => {
      if (!err) {
        console.log(`\nTotal genres in database: ${rows.length}`);
        console.log('Genres:', rows.map(r => r.name).join(', '));
      }
      db.close();
    });

  } catch (error) {
    console.error('Fatal error:', error);
    db.close();
  }
}

// Run the script
processAllJsonFiles();
