const Movie = require('../models/Movie');
const omdbService = require('../services/omdbService');

async function fetchOMDbForAllMovies() {
  try {
    console.log('Starting OMDb metadata fetch for all movies...\n');
    
    // Get all movies
    const movies = await Movie.getAll(500, 0);
    console.log(`Found ${movies.length} movies in database\n`);
    
    let processed = 0;
    let succeeded = 0;
    let failed = 0;
    let skipped = 0;
    
    for (const movie of movies) {
      processed++;
      console.log(`\n[${processed}/${movies.length}] Processing: ${movie.title || movie.extracted_name}`);
      
      // Skip if already has OMDb data
      if (movie.imdb_id) {
        console.log('  ⊘ Already has OMDb data');
        skipped++;
        continue;
      }
      
      try {
        // Fetch from OMDb
        const metadata = await omdbService.searchMovie(movie.title || movie.extracted_name);
        
        if (metadata && metadata.imdb_id) {
          // Update movie with OMDb data
          const updateData = {
            imdb_id: metadata.imdb_id,
            original_title: metadata.original_title,
            overview: metadata.overview,
            release_date: metadata.release_date,
            runtime: metadata.runtime,
            poster_path: metadata.poster_path,
            genres: metadata.genres,
            rated: metadata.rated,
            director: metadata.director,
            writer: metadata.writer,
            actors: metadata.actors,
            imdb_rating: metadata.imdb_rating,
            imdb_votes: metadata.imdb_votes,
            metascore: metadata.metascore,
            awards: metadata.awards,
            box_office: metadata.box_office,
            language: metadata.language,
            country: metadata.country,
            raw_metadata_json: metadata.raw_metadata_json
          };
          
          await Movie.update(movie.id, updateData);
          console.log(`  ✓ Updated with OMDb data`);
          console.log(`    IMDb: ${metadata.imdb_id}`);
          console.log(`    Genres: ${metadata.genres.join(', ')}`);
          succeeded++;
        } else {
          console.log('  ✗ Not found on OMDb');
          failed++;
        }
      } catch (error) {
        console.error(`  ✗ Error: ${error.message}`);
        failed++;
      }
      
      // Progress update every 10 movies
      if (processed % 10 === 0) {
        console.log(`\n--- Progress: ${processed}/${movies.length} | Success: ${succeeded} | Failed: ${failed} | Skipped: ${skipped} ---\n`);
      }
    }
    
    console.log('\n=== Final Results ===');
    console.log(`Total processed: ${processed}`);
    console.log(`Successfully updated: ${succeeded}`);
    console.log(`Failed/Not found: ${failed}`);
    console.log(`Skipped (already have data): ${skipped}`);
    
  } catch (error) {
    console.error('Fatal error:', error);
  } finally {
    process.exit(0);
  }
}

// Run the script
fetchOMDbForAllMovies();
