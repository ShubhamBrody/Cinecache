const db = require('./config/database');
const FranchiseService = require('./services/franchiseService');

console.log('🤖 Starting AI-powered franchise detection...\n');

// Wait for database to be ready
setTimeout(async () => {
  try {
    // First, clear existing franchise data
    console.log('Clearing existing franchise data...');
    await new Promise((resolve, reject) => {
      db.run('UPDATE movies SET collection = NULL, collection_order = NULL', (err) => {
        if (err) reject(err);
        else resolve();
      });
    });
    console.log('✓ Cleared\n');

    // Run AI-powered detection
    const result = await FranchiseService.updateAllMovieFranchises(db, true);
    
    console.log('\n=== AI-Powered Franchise Update Complete ===');
    console.log(`Total movies: ${result.total}`);
    console.log(`Processed: ${result.processed}`);
    console.log(`Updated with franchise info: ${result.updated}`);
    
    // Show some examples
    console.log('\n=== Franchise Examples ===');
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
        collections.forEach(c => {
          console.log(`${c.collection}: ${c.count} movies`);
        });
      }
      db.close();
      process.exit(0);
    });
  } catch (error) {
    console.error('Error updating franchises:', error);
    db.close();
    process.exit(1);
  }
}, 2000);
