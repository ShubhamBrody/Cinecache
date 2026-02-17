const db = require('./config/database');
const FranchiseRelationshipService = require('./services/franchiseRelationshipService');

/**
 * Auto-run script for initializing franchise status after movie scanning
 * This ensures all movies have 'unknown' status ready for lazy-loading detection
 */
async function autoRunFranchiseInit() {
  console.log('\n╔══════════════════════════════════════════════════╗');
  console.log('║   AUTO-RUN: Franchise Status Initialization      ║');
  console.log('╚══════════════════════════════════════════════════╝\n');

  try {
    // Initialize franchise status for all movies
    await FranchiseRelationshipService.batchInitializeFranchiseStatus(db);
    
    // Get statistics
    const stats = await FranchiseRelationshipService.getStatistics(db);
    
    console.log('\n✅ Franchise system initialized!');
    console.log('\n📊 Status breakdown:');
    console.log(`   • Unknown (ready for detection): ${stats.unknown || 0}`);
    console.log(`   • In franchise: ${stats.true || 0}`);
    console.log(`   • Standalone: ${stats.false || 0}`);
    console.log(`   • Total: ${(stats.unknown || 0) + (stats.true || 0) + (stats.false || 0)}`);
    
    console.log('\n💡 How it works:');
    console.log('   1. Movies start with "unknown" status');
    console.log('   2. When user plays a movie, AI checks for franchise connections');
    console.log('   3. Results are cached for instant future lookups');
    console.log('   4. Graph-based relationships enable O(1) related movie queries\n');
    
    console.log('✨ System is optimized for performance - detection only happens once per movie!\n');
    
    process.exit(0);
  } catch (error) {
    console.error('\n❌ Error during initialization:', error.message);
    console.error(error.stack);
    process.exit(1);
  }
}

// Run if called directly
if (require.main === module) {
  autoRunFranchiseInit();
}

module.exports = autoRunFranchiseInit;
