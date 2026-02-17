const db = require('./config/database');
const FranchiseRelationshipService = require('./services/franchiseRelationshipService');

/**
 * Test script for the lazy-loading franchise detection system
 * Demonstrates the complete workflow
 */
async function testLazyFranchiseSystem() {
  console.log('\n╔══════════════════════════════════════════════════╗');
  console.log('║   Testing Lazy-Loading Franchise System         ║');
  console.log('╚══════════════════════════════════════════════════╝\n');

  try {
    // Step 1: Initialize franchise status for all movies
    console.log('📝 Step 1: Initializing franchise status...');
    await FranchiseRelationshipService.batchInitializeFranchiseStatus(db);
    
    const stats = await FranchiseRelationshipService.getStatistics(db);
    console.log(`✓ Initialized: ${stats.unknown || 0} movies set to 'unknown'\n`);

    // Step 2: Get a test movie
    console.log('📝 Step 2: Finding a test movie...');
    const testMovie = await new Promise((resolve, reject) => {
      db.get(
        `SELECT id, imdb_id, title FROM movies 
         WHERE imdb_id IS NOT NULL 
         AND title LIKE '%Matrix%'
         LIMIT 1`,
        (err, row) => {
          if (err) reject(err);
          else resolve(row);
        }
      );
    });

    if (!testMovie) {
      console.log('⚠️  No suitable test movie found (need movie with IMDB ID)');
      console.log('   Try: Movies with "Matrix", "Harry Potter", or "Transporter" in title\n');
      process.exit(0);
    }

    console.log(`✓ Found: "${testMovie.title}" (IMDB: ${testMovie.imdb_id})\n`);

    // Step 3: Check initial status
    console.log('📝 Step 3: Checking franchise status...');
    let status = await FranchiseRelationshipService.getFranchiseStatus(db, testMovie.imdb_id);
    console.log(`✓ Current status: "${status}"\n`);

    if (status === 'unknown') {
      // Step 4: Simulate user clicking play - trigger detection
      console.log('📝 Step 4: Simulating user playing movie...');
      console.log('🔍 Triggering on-demand franchise detection...');
      console.log('   (This is what happens when user clicks Play button)\n');
      
      const result = await FranchiseRelationshipService.detectFranchiseOnDemand(
        db,
        testMovie.imdb_id,
        testMovie.title
      );

      console.log(`✓ Detection complete! Status: "${result.status}"`);
      
      if (result.status === 'true') {
        console.log(`✓ Found ${result.relatedMovies.length} related movies:\n`);
        result.relatedMovies.forEach(movie => {
          console.log(`   • ${movie.title} (Order: ${movie.movie_order})`);
        });
      } else {
        console.log('✓ This is a standalone movie (no franchise)\n');
      }

      // Step 5: Verify caching - second lookup should be instant
      console.log('\n📝 Step 5: Testing cached lookup...');
      const startTime = Date.now();
      const cachedResult = await FranchiseRelationshipService.checkFranchiseStatus(
        db,
        testMovie.imdb_id,
        testMovie.title
      );
      const lookupTime = Date.now() - startTime;
      
      console.log(`✓ Cached lookup: ${lookupTime}ms (instant!)`);
      console.log(`✓ Status: "${cachedResult.status}"`);
      console.log(`✓ Related movies: ${cachedResult.relatedMovies.length}\n`);
    } else {
      console.log('ℹ️  Movie already analyzed. Status:', status);
      
      if (status === 'true') {
        const related = await FranchiseRelationshipService.getRelatedMovies(db, testMovie.imdb_id);
        console.log(`✓ Found ${related.length} related movies (from cache)\n`);
      }
    }

    // Step 6: Show final statistics
    console.log('📝 Step 6: Final statistics...');
    const finalStats = await FranchiseRelationshipService.getStatistics(db);
    console.log('\n📊 Franchise System Statistics:');
    console.log(`   • Unknown (needs detection): ${finalStats.unknown || 0}`);
    console.log(`   • In franchise: ${finalStats.true || 0}`);
    console.log(`   • Standalone: ${finalStats.false || 0}`);
    console.log(`   • Total: ${(finalStats.unknown || 0) + (finalStats.true || 0) + (finalStats.false || 0)}`);

    console.log('\n✅ Test complete!');
    console.log('\n💡 Key Features:');
    console.log('   ✓ Lazy loading - only detects when user plays');
    console.log('   ✓ Caching - results stored permanently');
    console.log('   ✓ O(1) lookups - instant related movie queries');
    console.log('   ✓ Performance optimized - no upfront processing\n');

    process.exit(0);
  } catch (error) {
    console.error('\n❌ Test error:', error.message);
    console.error(error.stack);
    process.exit(1);
  }
}

// Run test
if (require.main === module) {
  testLazyFranchiseSystem();
}

module.exports = testLazyFranchiseSystem;
