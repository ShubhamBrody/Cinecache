const db = require('./config/database');
const FranchiseService = require('./services/franchiseService');

console.log('🚀 Starting SMART Batch Franchise Detection\n');
console.log('This will analyze ALL movies together for maximum accuracy!\n');

setTimeout(async () => {
  try {
    // Clear existing franchise data
    console.log('Clearing existing franchise data...');
    await new Promise((resolve, reject) => {
      db.run('UPDATE movies SET collection = NULL, collection_order = NULL', (err) => {
        if (err) reject(err);
        else resolve();
      });
    });
    console.log('✓ Cleared\n');

    // Run intelligent batch detection
    const result = await FranchiseService.updateAllMovieFranchises(db, true);
    
    console.log('\n╔════════════════════════════════════════╗');
    console.log('║   BATCH FRANCHISE DETECTION COMPLETE   ║');
    console.log('╚════════════════════════════════════════╝\n');
    console.log(`📊 Statistics:`);
    console.log(`   Total movies scanned: ${result.total}`);
    console.log(`   Franchises detected: ${result.franchises || 'N/A'}`);
    console.log(`   Movies in franchises: ${result.updated}`);
    console.log(`   Standalone movies: ${result.total - result.updated}\n`);
    
    // Show top franchises
    console.log('🎬 Top Franchises:\n');
    db.all(`
      SELECT collection, COUNT(*) as count 
      FROM movies 
      WHERE collection IS NOT NULL 
      GROUP BY collection 
      ORDER BY count DESC 
      LIMIT 10
    `, (err, collections) => {
      if (err) {
        console.error('Error:', err);
      } else {
        collections.forEach((c, idx) => {
          console.log(`   ${idx + 1}. ${c.collection}: ${c.count} movies`);
        });
      }
      
      console.log('\n✨ All franchises detected and grouped intelligently!');
      db.close();
      process.exit(0);
    });
  } catch (error) {
    console.error('❌ Error:', error.message);
    db.close();
    process.exit(1);
  }
}, 2000);
