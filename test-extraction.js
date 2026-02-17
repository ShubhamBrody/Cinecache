// Test movie name extraction
require('dotenv').config();
const ollamaService = require('./server/services/ollamaService');

// Test filenames
const testFilenames = [
  '12.Strong.2018.2160p.4K.BluRay.x265.10bit.AAC5.1-[YTS.MX].mkv',
  'Avatar.2009.1080p.BluRay.x264.mkv',
  'The.Matrix.1999.720p.WEB-DL.mkv',
  'Inception.2010.1080p.BluRay.x264-SPARKS.mkv',
  'Interstellar.2014.2160p.BluRay.REMUX.HEVC.DTS-HD.MA.TrueHD.7.1.Atmos-FGT.mkv',
  '[YTS.MX] Joker 2019 1080p BluRay x264.mkv'
];

console.log('🎬 Testing Movie Name Extraction\n');
console.log('='

.repeat(80));

async function testBatchExtraction() {
  console.log('\n📦 BATCH EXTRACTION TEST\n');
  
  try {
    const extracted = await ollamaService.extractMovieNamesBatch(testFilenames);
    
    console.log('\nResults:');
    console.log('-'.repeat(80));
    testFilenames.forEach((filename, index) => {
      console.log(`\n${index + 1}. Original:`);
      console.log(`   ${filename}`);
      console.log(`   Extracted:`);
      console.log(`   "${extracted[index] || 'ERROR'}"`);
    });
    
  } catch (error) {
    console.error('Error:', error.message);
  }
}

async function testSingleExtraction() {
  console.log('\n\n🔍 SINGLE EXTRACTION TEST\n');
  
  const testFile = '12.Strong.2018.2160p.4K.BluRay.x265.10bit.AAC5.1-[YTS.MX].mkv';
  console.log(`Testing: ${testFile}\n`);
  
  try {
    const extracted = await ollamaService.extractMovieName(testFile);
    console.log(`Result: "${extracted}"`);
    console.log(`Expected: "12 Strong"`);
    console.log(`Match: ${extracted === '12 Strong' ? '✓' : '✗'}`);
  } catch (error) {
    console.error('Error:', error.message);
  }
}

async function testCleanup() {
  console.log('\n\n🧹 CLEANUP METHOD TEST\n');
  
  const testCases = [
    { input: '12 Strong 4K x 10bit 5 1', expected: '12 Strong' },
    { input: 'Avatar 2009 1080p BluRay', expected: 'Avatar' },
    { input: 'The Matrix 1999 720p', expected: 'The Matrix' },
    { input: 'Inception HDR 10bit HEVC', expected: 'Inception' }
  ];
  
  testCases.forEach(({ input, expected }, index) => {
    const result = ollamaService.cleanupExtractedName(input);
    const match = result === expected ? '✓' : '✗';
    console.log(`${index + 1}. ${match} Input: "${input}"`);
    console.log(`   Result: "${result}"`);
    console.log(`   Expected: "${expected}"`);
    console.log();
  });
}

async function testFallback() {
  console.log('\n\n🔧 FALLBACK EXTRACTION TEST\n');
  
  const testCases = [
    { 
      input: '12.Strong.2018.2160p.4K.BluRay.x265.10bit.AAC5.1-[YTS.MX].mkv', 
      expected: '12 Strong' 
    },
    { 
      input: 'Avatar.2009.1080p.BluRay.x264.mkv', 
      expected: 'Avatar' 
    },
    { 
      input: 'The.Matrix.1999.720p.WEB-DL.mkv', 
      expected: 'The Matrix' 
    },
    { 
      input: '[YTS.MX] Joker 2019 1080p BluRay x264.mkv', 
      expected: 'Joker' 
    },
    {
      input: 'Interstellar.2014.2160p.BluRay.REMUX.HEVC.DTS-HD.MA.TrueHD.7.1.Atmos-FGT.mkv',
      expected: 'Interstellar'
    }
  ];
  
  console.log('Testing fallback extraction (regex-based):\n');
  testCases.forEach(({ input, expected }, index) => {
    const result = ollamaService.fallbackExtraction(input);
    const match = result === expected ? '✓' : '✗';
    console.log(`${index + 1}. ${match}`);
    console.log(`   Input:    ${input}`);
    console.log(`   Result:   "${result}"`);
    console.log(`   Expected: "${expected}"`);
    console.log();
  });
}

async function main() {
  console.log('\nChecking Ollama connection...');
  const isConnected = await ollamaService.testConnection();
  
  if (!isConnected) {
    console.error('\n❌ Ollama is not running!');
    console.log('Please start Ollama: ollama serve');
    process.exit(1);
  }
  
  console.log('✓ Ollama is connected\n');
  
  // Run tests
  await testFallback();
  await testCleanup();
  await testSingleExtraction();
  await testBatchExtraction();
  
  console.log('\n' + '='.repeat(80));
  console.log('✓ Tests complete!');
}

main().catch(error => {
  console.error('Fatal error:', error);
  process.exit(1);
});
