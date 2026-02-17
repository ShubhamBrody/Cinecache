// Test with empty searchTerm
const Movie = require('./server/models/Movie');

async function test() {
  try {
    console.log('Testing Movie.enhancedSearch with empty searchTerm...\n');
    
    const filters = {
      genre: 'Thriller',
      minRating: 7
    };
    
    console.log('Calling enhancedSearch with:');
    console.log('  searchTerm: "" (empty)');
    console.log('  filters:', filters);
    
    const movies = await Movie.enhancedSearch('', filters);
    
    console.log(`\nResults: ${movies.length} movies`);
    if (movies.length > 0) {
      console.log('\nFirst 3 movies:');
      movies.slice(0, 3).forEach(m => {
        console.log(`  - ${m.title} (IMDb: ${m.imdb_rating})`);
      });
    }
    
    process.exit(0);
  } catch (error) {
    console.error('Error:', error);
    process.exit(1);
  }
}

test();
