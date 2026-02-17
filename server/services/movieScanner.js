const fs = require('fs').promises;
const path = require('path');
const config = require('../config/config');
const Movie = require('../models/Movie');
const ollamaService = require('./ollamaService');
const omdbService = require('./omdbService');
const FranchiseService = require('./franchiseService');
const FranchiseRelationshipService = require('./franchiseRelationshipService');
const db = require('../config/database');

class MovieScanner {
  constructor() {
    this.moviesPath = config.moviesPath;
    this.supportedFormats = ['.mp4', '.mkv', '.avi', '.mov', '.wmv', '.flv', '.webm', '.m4v'];
  }

  // Scan the movies directory
  async scanDirectory() {
    try {
      console.log(`Starting scan of: ${this.moviesPath}`);
      
      // Check if directory exists
      try {
        await fs.access(this.moviesPath);
      } catch (error) {
        console.error(`Directory not found: ${this.moviesPath}`);
        return { success: false, error: 'Movies directory not found' };
      }

      const results = {
        total: 0,
        processed: 0,
        skipped: 0,
        errors: 0,
        movies: []
      };

      // PHASE 1: Collect all movie files
      console.log('\n=== PHASE 1: Collecting movie files ===');
      const movieFiles = [];
      await this.collectMovieFiles(this.moviesPath, movieFiles);
      results.total = movieFiles.length;
      console.log(`Found ${movieFiles.length} movie files\n`);

      if (movieFiles.length === 0) {
        console.log('No movie files found');
        return { success: true, results };
      }

      // PHASE 2: Check existing movies and categorize
      console.log('=== PHASE 2: Checking existing movies ===');
      const newMovies = [];
      const needsExtraction = [];
      const toProcess = []; // All movies with extracted names (will check imdb_id during processing)
      
      for (const movieFile of movieFiles) {
        const existingMovie = await Movie.getByFilename(movieFile.filename);
        if (!existingMovie) {
          newMovies.push(movieFile);
        } else if (!existingMovie.extracted_name) {
          needsExtraction.push({ ...movieFile, dbId: existingMovie.id });
        } else {
          // Movie has extracted name - add to processing queue (will check imdb_id later)
          toProcess.push({ 
            ...movieFile, 
            dbId: existingMovie.id, 
            extractedName: existingMovie.extracted_name,
            hasImdbId: !!existingMovie.imdb_id 
          });
        }
      }
      
      console.log(`New movies: ${newMovies.length}`);
      console.log(`Need extraction: ${needsExtraction.length}`);
      console.log(`To process (will check for OMDb data): ${toProcess.length}\n`);

      // PHASE 3: Batch extract movie names using Ollama (only for movies without extracted names)
      const moviesToExtract = [...newMovies, ...needsExtraction];
      
      if (moviesToExtract.length > 0) {
        console.log('=== PHASE 3: Extracting movie names (AI) ===');
        const filenames = moviesToExtract.map(m => m.filename);
        const extractedNames = await ollamaService.extractMovieNamesBatch(filenames);
        
        // Add extracted names to movie files
        moviesToExtract.forEach((movie, index) => {
          movie.extractedName = extractedNames[index] || ollamaService.fallbackExtraction(movie.filename);
        });
        
        // Save/update immediately after extraction
        console.log('\n=== Saving extracted names to database ===');
        for (let i = 0; i < moviesToExtract.length; i++) {
          const movie = moviesToExtract[i];
          console.log(`[${i + 1}/${moviesToExtract.length}] ${movie.filename} -> "${movie.extractedName}"`);
          
          try {
            if (movie.dbId) {
              // Update existing movie
              await Movie.update(movie.dbId, { extracted_name: movie.extractedName });
            } else {
              // Create new movie with just extracted name (no OMDb yet)
              const movieData = {
                filename: movie.filename,
                filepath: movie.filepath,
                extracted_name: movie.extractedName,
                file_size: movie.fileSize,
                title: movie.extractedName // Use extracted name as title initially
              };
              const result = await Movie.create(movieData);
              movie.dbId = result.id;
            }
            // Add to processing queue for OMDb (no metadata yet)
            toProcess.push({ 
              ...movie, 
              hasImdbId: false 
            });
            console.log(`  ✓ Saved to database`);
          } catch (error) {
            console.error(`  Error saving: ${error.message}`);
            results.errors++;
          }
        }
      } else {
        console.log('=== PHASE 3: Skipping extraction (all movies have names) ===\n');
      }

      // PHASE 4: Process all movies - check each one for OMDb metadata
      if (toProcess.length > 0) {
        console.log(`\n=== PHASE 4: Processing ${toProcess.length} movies (checking OMDb) ===`);
        let alreadyHaveMetadata = 0;
        let fetchedMetadata = 0;
        
        for (let i = 0; i < toProcess.length; i++) {
          const movie = toProcess[i];
          console.log(`\n[${i + 1}/${toProcess.length}] ${movie.filename}`);
          console.log(`  Extracted name: ${movie.extractedName}`);
          
          // Check if movie already has OMDb metadata
          const currentMovie = await Movie.getById(movie.dbId);
          if (currentMovie && currentMovie.imdb_id) {
            console.log(`  ✓ Already has OMDb metadata (IMDb ID: ${currentMovie.imdb_id}) - Skipping API call`);
            alreadyHaveMetadata++;
            results.skipped++;
            continue;
          }
          
          // Movie needs OMDb metadata - fetch it
          console.log('  - Needs OMDb metadata, fetching...');
          try {
            await this.fetchAndUpdateOMDB(movie, results);
            fetchedMetadata++;
          } catch (error) {
            console.error(`  Error: ${error.message}`);
            results.errors++;
          }
          
          // Delay between API requests to respect OMDb rate limits
          if (i < toProcess.length - 1) {
            await new Promise(resolve => setTimeout(resolve, 1000));
          }
        }
        
        console.log(`\n  Summary: ${alreadyHaveMetadata} already had metadata, ${fetchedMetadata} fetched from OMDb`);
      } else {
        console.log('\n=== PHASE 4: No movies to process ===\n');
      }

      console.log('\n=== Scan complete! ===');
      console.log(`Total files found: ${results.total}`);
      console.log(`Processed (OMDb fetched): ${results.processed}`);
      console.log(`Skipped (already have OMDb): ${results.skipped}`);
      console.log(`Errors: ${results.errors}`);
      
      // Show database stats
      const allMovies = await Movie.getAll(1000);
      const withMetadata = allMovies.filter(m => m.imdb_id);
      const withoutMetadata = allMovies.filter(m => m.extracted_name && !m.imdb_id);
      console.log(`\nDatabase Summary:`);
      console.log(`  Total movies: ${allMovies.length}`);
      console.log(`  With OMDb metadata: ${withMetadata.length}`);
      console.log(`  Missing OMDb metadata: ${withoutMetadata.length}`);

      // Auto-initialize franchise status for all movies (lazy-loading system)
      console.log('\n=== Initializing franchise status ===');
      try {
        await FranchiseRelationshipService.batchInitializeFranchiseStatus(db);
        const stats = await FranchiseRelationshipService.getStatistics(db);
        console.log('✓ Franchise status initialized');
        console.log(`  Unknown: ${stats.unknown || 0}`);
        console.log(`  In franchise: ${stats.true || 0}`);
        console.log(`  Standalone: ${stats.false || 0}`);
        console.log('\nℹ️  Franchise detection runs on-demand when you play a movie');
      } catch (error) {
        console.error('Warning: Franchise initialization failed:', error.message);
      }

      return { success: true, results };
    } catch (error) {
      console.error('Scan error:', error);
      return { success: false, error: error.message };
    }
  }

  // Collect all movie files recursively
  async collectMovieFiles(dirPath, movieFiles) {
    try {
      const entries = await fs.readdir(dirPath, { withFileTypes: true });

      for (const entry of entries) {
        const fullPath = path.join(dirPath, entry.name);

        if (entry.isDirectory()) {
          // Skip Anime and TV Shows folders
          const folderNameLower = entry.name.toLowerCase();
          if (folderNameLower.includes('anime') || 
              folderNameLower.includes('tv show') || 
              folderNameLower.includes('tv-show') || 
              folderNameLower.includes('tvshow') ||
              folderNameLower.includes('series')) {
            console.log(`  Skipping folder: ${entry.name}`);
            continue;
          }
          await this.collectMovieFiles(fullPath, movieFiles);
        } else if (entry.isFile()) {
          const ext = path.extname(entry.name).toLowerCase();
          
          if (this.supportedFormats.includes(ext)) {
            const stats = await fs.stat(fullPath);
            movieFiles.push({
              filename: entry.name,
              filepath: fullPath,
              fileSize: stats.size
            });
          }
        }
      }
    } catch (error) {
      console.error(`Error collecting files from ${dirPath}:`, error.message);
    }
  }

  // Fetch OMDb metadata and update existing movie in database
  async fetchAndUpdateOMDB(movieFile, results) {
    try {
      // Safety check: verify movie doesn't already have OMDb metadata
      const currentMovie = await Movie.getById(movieFile.dbId);
      if (currentMovie && currentMovie.imdb_id) {
        console.log('  ⊘ Skipping (already has OMDb data)');
        results.skipped++;
        return;
      }

      // Get metadata from OMDb
      console.log('  - Fetching metadata from OMDb...');
      const metadata = await omdbService.searchMovie(movieFile.extractedName);

      if (metadata) {
        console.log(`  - Found on OMDb: ${metadata.title}`);
        console.log(`  - Keeping extracted name as title: ${movieFile.extractedName}`);
        
        // Update movie with OMDb data (but keep extracted name as title)
        const updateData = {
          imdb_id: metadata.imdb_id,
          // Keep extracted_name as title, only store OMDb's title as original_title for reference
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
        
        await Movie.update(movieFile.dbId, updateData);
        console.log(`  ✓ Updated with OMDb data (title remains: ${movieFile.extractedName})`);
        
        // Note: Franchise detection is done in batch mode for better accuracy
        // Run update-franchises-batch.js after scanning to detect all franchises
        
        results.processed++;
      } else {
        console.log('  - Not found on OMDb, keeping extracted name');
        // Movie remains in DB with just extracted_name and no imdb_id
      }
    } catch (error) {
      throw error;
    }
  }

  // Process a movie with pre-extracted name
  async processMovieWithExtractedName(movieFile, results) {
    try {
      // Get metadata from TMDB
      console.log('  - Fetching metadata from TMDB...');
      const metadata = await tmdbService.getMovieMetadata(movieFile.extractedName);

      if (metadata) {
        console.log(`  - Found on TMDB: ${metadata.title}`);
      } else {
        console.log('  - Not found on TMDB, using extracted name');
      }

      // Prepare movie data
      const movieData = {
        filename: movieFile.filename,
        filepath: movieFile.filepath,
        extracted_name: movieFile.extractedName,
        file_size: movieFile.fileSize,
        ...(metadata || { title: movieFile.extractedName })
      };

      // Save to database
      await Movie.create(movieData);
      console.log(`  ✓ Added to database`);

      results.processed++;
      results.movies.push({
        filename: movieFile.filename,
        title: movieData.title || movieFile.extractedName
      });
    } catch (error) {
      throw error;
    }
  }

  // Process a single movie file (legacy method for single file scanning)
  async processMovie(filepath, filename, results) {
    try {
      console.log(`Processing: ${filename}`);

      // Check if movie already exists
      const exists = await Movie.existsByFilename(filename);
      if (exists) {
        console.log(`Skipping (already in database): ${filename}`);
        results.skipped++;
        return;
      }

      // Get file stats
      const stats = await fs.stat(filepath);
      const fileSize = stats.size;

      // Extract movie name using Ollama (single extraction)
      console.log('  - Extracting movie name with Ollama...');
      const extractedName = await ollamaService.extractMovieName(filename);
      console.log(`  - Extracted name: ${extractedName}`);

      // Get metadata from TMDB
      console.log('  - Fetching metadata from TMDB...');
      const metadata = await tmdbService.getMovieMetadata(extractedName);

      if (metadata) {
        console.log(`  - Found on TMDB: ${metadata.title}`);
      } else {
        console.log('  - Not found on TMDB, using extracted name');
      }

      // Prepare movie data
      const movieData = {
        filename: filename,
        filepath: filepath,
        extracted_name: extractedName,
        file_size: fileSize,
        ...(metadata || { title: extractedName })
      };

      // Save to database
      await Movie.create(movieData);
      console.log(`  ✓ Added to database`);

      results.processed++;
      results.movies.push({
        filename,
        title: movieData.title || extractedName
      });

    } catch (error) {
      console.error(`Error processing ${filename}:`, error.message);
      results.errors++;
    }
  }

  // Scan a single file
  async scanSingleFile(filepath) {
    try {
      const filename = path.basename(filepath);
      const ext = path.extname(filename).toLowerCase();

      if (!this.supportedFormats.includes(ext)) {
        return { success: false, error: 'Unsupported file format' };
      }

      const stats = await fs.stat(filepath);
      const fileSize = stats.size;

      const extractedName = await ollamaService.extractMovieName(filename);
      const metadata = await tmdbService.getMovieMetadata(extractedName);

      const movieData = {
        filename: filename,
        filepath: filepath,
        extracted_name: extractedName,
        file_size: fileSize,
        ...(metadata || { title: extractedName })
      };

      const movie = await Movie.create(movieData);

      return { success: true, movie };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }
}

module.exports = new MovieScanner();

// Allow running as standalone script
if (require.main === module) {
  const scanner = new MovieScanner();
  scanner.scanDirectory()
    .then(result => {
      if (result.success) {
        console.log('\nScan completed successfully!');
        process.exit(0);
      } else {
        console.error('\nScan failed:', result.error);
        process.exit(1);
      }
    })
    .catch(error => {
      console.error('Unexpected error:', error);
      process.exit(1);
    });
}
