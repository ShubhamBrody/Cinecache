const axios = require('axios');
const config = require('../config/config');

class OllamaService {
  constructor() {
    this.baseUrl = config.ollama.baseUrl;
    this.model = config.ollama.model;
  }

  // Extract clean movie name from filename
  async extractMovieName(filename) {
    try {
      const prompt = `Extract ONLY the movie title from this filename. Remove everything except the movie name.

Rules:
- Remove: years (2018, 1999, etc.)
- Remove: quality (1080p, 720p, 4K, 2160p, etc.)
- Remove: codecs (x264, x265, H.264, HEVC, etc.)
- Remove: audio (AAC, AC3, 5.1, DTS, etc.)
- Remove: source (BluRay, WEB-DL, DVDRip, etc.)
- Remove: bit depth (8bit, 10bit, etc.)
- Remove: release groups ([YTS], [RARBG], etc.)
- Keep ONLY the movie title

Examples:
"Avatar.2009.1080p.BluRay.x264.mkv" → "Avatar"
"The.Matrix.1999.720p.WEB-DL.mkv" → "The Matrix"
"12.Strong.2018.2160p.4K.BluRay.x265.10bit.AAC5.1-[YTS.MX].mkv" → "12 Strong"

Filename: "${filename}"

Extracted title:`;

      const response = await axios.post(`${this.baseUrl}/api/generate`, {
        model: this.model,
        prompt: prompt,
        stream: false,
        options: {
          temperature: 0.1,
          top_p: 0.9
        }
      }, {
        timeout: 30000
      });

      if (response.data && response.data.response) {
        // Clean up the response
        let extractedName = response.data.response.trim();
        
        // Remove common artifacts
        extractedName = extractedName
          .replace(/^["']|["']$/g, '') // Remove surrounding quotes
          .replace(/\s+/g, ' ') // Normalize whitespace
          .replace(/^(movie title:|title:|extracted title:)\s*/i, '') // Remove prefixes
          .trim();

        // Additional cleanup - remove quality/codec info that might slip through
        extractedName = this.cleanupExtractedName(extractedName);

        return extractedName;
      }

      // Fallback: basic filename cleaning
      return this.fallbackExtraction(filename);
    } catch (error) {
      console.error('Ollama extraction error:', error.message);
      // Use fallback method if Ollama fails
      return this.fallbackExtraction(filename);
    }
  }

  // Batch extract movie names from a list of filenames
  async extractMovieNamesBatch(filenames) {
    try {
      console.log(`\nBatch extracting names for ${filenames.length} movies...`);
      
      // If too many files, process in chunks
      const CHUNK_SIZE = 50;
      if (filenames.length > CHUNK_SIZE) {
        console.log(`Processing in chunks of ${CHUNK_SIZE}...`);
        const allExtracted = [];
        
        for (let i = 0; i < filenames.length; i += CHUNK_SIZE) {
          const chunk = filenames.slice(i, i + CHUNK_SIZE);
          const chunkNumber = Math.floor(i / CHUNK_SIZE) + 1;
          console.log(`  Chunk ${chunkNumber}/${Math.ceil(filenames.length / CHUNK_SIZE)} (${chunk.length} files)`);
          
          try {
            const chunkResults = await this.extractMovieNamesBatchSingle(chunk, chunkNumber);
            allExtracted.push(...chunkResults);
          } catch (error) {
            console.error(`  Chunk failed: ${error.message}`);
            // Use fallback for this chunk
            console.log(`  Using fallback for chunk...`);
            allExtracted.push(...chunk.map(f => this.fallbackExtraction(f)));
          }
          
          // Small delay between chunks
          await new Promise(resolve => setTimeout(resolve, 1000));
        }
        
        console.log(`✓ Batch extraction complete (${allExtracted.length} names)`);
        return allExtracted;
      }
      
      return await this.extractMovieNamesBatchSingle(filenames);
    } catch (error) {
      console.error('Ollama batch extraction error:', error.message);
      console.error('Full error:', error);
      console.log('Using fallback extraction for all files...');
      return filenames.map(f => this.fallbackExtraction(f));
    }
  }

  // Extract a single batch (internal method)
  async extractMovieNamesBatchSingle(filenames, chunkNumber = 0) {
    // Create a list of filenames
    const fileList = filenames.join('\n');
    
    if (chunkNumber === 1) {
      console.log('\n=== CHUNK 1 - INPUT FILENAMES ===');
      console.log(fileList);
      console.log('=== END INPUT ===\n');
    }
      
      const prompt = `Extract ONLY the movie titles from these filenames. Return a JSON object where each EXACT FULL filename (as provided) is the key and the extracted movie title is the value.

IMPORTANT: Use the EXACT filename as provided in the list as the JSON key. Do NOT simplify or shorten the filename.

Rules for extracting title (remove from title only, NOT from the key):
- Years (2018, 1999, etc.)
- Quality (1080p, 720p, 4K, 2160p, HDR, etc.)
- Codecs (x264, x265, H.264, H.265, HEVC, etc.)
- Audio (AAC, AAC5.1, AC3, DTS, Atmos, 5.1, 7.1, etc.)
- Source (BluRay, WEB-DL, DVDRip, BRRip, WEBRip, etc.)
- Bit depth (8bit, 10bit, 12bit, etc.)
- Release groups ([YTS.MX], [RARBG], [YTS], etc.)
- File extensions (.mkv, .mp4, etc.)

Example:
Input: "12.Strong.2018.2160p.4K.BluRay.x265.10bit.AAC5.1-[YTS.MX].mkv"
JSON: {"12.Strong.2018.2160p.4K.BluRay.x265.10bit.AAC5.1-[YTS.MX].mkv": "12 Strong"}

Filenames:
${fileList}

Respond with ONLY valid JSON. Use the EXACT filename as the key:`;

    const response = await axios.post(`${this.baseUrl}/api/generate`, {
      model: this.model,
      prompt: prompt,
      stream: false,
      options: {
        temperature: 0.1,
        top_p: 0.9,
        num_predict: 5000  // Allow longer responses for batch processing
      }
    }, {
      timeout: 180000  // 3 minute timeout for batch processing
    });

    if (response.data && response.data.response) {
      const rawResponse = response.data.response;
      
      // Debug: log response
      if (chunkNumber === 1) {
        console.log('\n=== CHUNK 1 - OLLAMA FULL RESPONSE ===');
        console.log(rawResponse);
        console.log('=== END RESPONSE ===\n');
      } else if (process.env.DEBUG_OLLAMA) {
        console.log('\n--- Ollama Response (first 500 chars) ---');
        console.log(rawResponse.substring(0, 500));
        console.log('--- End Response ---\n');
      }
      
      const extractedNames = this.parseBatchResponse(rawResponse, filenames, chunkNumber);
      
      // Validate we got the right number of names
      if (extractedNames.length !== filenames.length) {
        console.warn(`Warning: Expected ${filenames.length} names, got ${extractedNames.length}. Using fallback for missing entries.`);
        // Fill in any missing with fallback
        while (extractedNames.length < filenames.length) {
          const index = extractedNames.length;
          extractedNames.push(this.fallbackExtraction(filenames[index]));
        }
      }
      
      return extractedNames;
    }

    // Fallback: use fallback extraction for all
    console.warn('Ollama batch response invalid, using fallback extraction');
    return filenames.map(f => this.fallbackExtraction(f));
  }

  // Parse batch response from Ollama
  parseBatchResponse(response, originalFilenames, chunkNumber = 0) {
    try {
      // Try to extract JSON from response (might have extra text)
      let jsonStr = response.trim();
      
      // Find JSON object in response
      const jsonStart = jsonStr.indexOf('{');
      const jsonEnd = jsonStr.lastIndexOf('}');
      
      if (jsonStart === -1 || jsonEnd === -1) {
        console.warn('No JSON object found in response');
        return [];
      }
      
      jsonStr = jsonStr.substring(jsonStart, jsonEnd + 1);
      
      // Parse JSON
      const extractedMap = JSON.parse(jsonStr);
      
      // Track missing filenames
      const missingFilenames = [];
      
      // Build ordered array matching originalFilenames order
      const extractedNames = [];
      for (const filename of originalFilenames) {
        if (extractedMap[filename]) {
          let name = extractedMap[filename].trim();
          
          // Clean up the response
          name = name
            .replace(/^["']|["']$/g, '') // Remove surrounding quotes
            .replace(/^(movie title:|title:|extracted title:)\s*/i, '') // Remove prefixes
            .replace(/\s+/g, ' ') // Normalize whitespace
            .trim();
          
          // Additional cleanup to remove quality/codec info
          name = this.cleanupExtractedName(name);
          
          extractedNames.push(name);
        } else {
          // Missing entry - will be filled with fallback later
          missingFilenames.push(filename);
          extractedNames.push(null);
        }
      }
      
      // Log missing filenames for all chunks
      if (missingFilenames.length > 0) {
        console.log(`\n=== CHUNK ${chunkNumber} - MISSING FILENAMES ===`);
        console.log(`Total missing: ${missingFilenames.length}/${originalFilenames.length}`);
        missingFilenames.forEach((filename, idx) => {
          console.log(`${idx + 1}. ${filename}`);
        });
        console.log('=== END MISSING ===\n');
      }
      
      // Remove nulls and let the caller handle fallback
      return extractedNames.filter(name => name !== null);
    } catch (error) {
      console.error('Error parsing JSON response:', error.message);
      if (process.env.DEBUG_OLLAMA) {
        console.log('Response was:', response);
      }
      return [];
    }
  }

  // Clean up extracted name to remove quality/codec artifacts
  cleanupExtractedName(name) {
    let cleaned = name;

    // Remove common quality/format indicators that might remain
    cleaned = cleaned
      // Remove resolutions and formats
      .replace(/\b(4K|2160p|1080p|720p|480p|HDR|HDR10|UHD|SD|HD)\b/gi, '')
      // Remove codecs
      .replace(/\b(x264|x265|H\.?264|H\.?265|HEVC|AVC|10bit|8bit|12bit)\b/gi, '')
      // Remove audio formats - be careful with patterns like "5.1"
      .replace(/\b(AAC\d*\.?\d*|AC3|DTS|DTS-HD|TrueHD|Atmos|DD\d*\.?\d*)\b/gi, '')
      .replace(/\b\d\.\d\b/g, '') // Remove patterns like "5.1" or "7.1"
      // Remove sources
      .replace(/\b(BluRay|BRRip|WEB-?DL|WEBRip|DVDRip|HDTV|SDTV|BDRip)\b/gi, '')
      // Remove years if isolated
      .replace(/\b(19|20)\d{2}\b/g, '')
      // Remove release group patterns
      .replace(/\[.*?\]/g, '')
      .replace(/\(.*?\)/g, '')
      // Remove extra punctuation and whitespace
      .replace(/[_.-]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    return cleaned;
  }

  // Fallback method for basic filename cleaning
  fallbackExtraction(filename) {
    let name = filename;

    // Remove file extension
    name = name.replace(/\.[^.]+$/, '');

    // Remove release groups first (they often contain year-like numbers)
    name = name
      .replace(/\[.*?\]/g, '') // Remove content in brackets like [YTS.MX]
      .replace(/-\[.*?\]$/g, '') // Remove trailing release groups
      .replace(/\([^)]*\d{4}[^)]*\)/g, '') // Remove parentheses with years in them
      .replace(/\(.*?\)/g, ''); // Remove remaining parentheses

    // Remove quality indicators (before year to avoid confusion)
    name = name
      .replace(/\b(2160p|1080p|720p|480p|4K|HD|UHD|SDR|HDR\d*|10bit|8bit|12bit)\b/gi, '')
      .replace(/\b(x264|x265|H\.?264|H\.?265|HEVC|AVC|XviD)\b/gi, '')
      .replace(/\b(BluRay|BRRip|BDRip|HDRip|WEBRip|WEB-DL|DVDRip|HDTV)\b/gi, '')
      .replace(/\b(AAC\d*\.?\d*|AC3|DTS[-.\w]*|TrueHD|Atmos|DD\d*\.?\d*|MP3|FLAC)\b/gi, '')
      .replace(/\b\d\.\d\b/g, ''); // Remove patterns like "5.1" or "7.1"

    // Now extract title and year pattern (common format: Title.Year.)
    const yearMatch = name.match(/^(.+?)\.(19\d{2}|20\d{2})/);
    if (yearMatch) {
      name = yearMatch[1]; // Get everything before the year
    } else {
      // Remove isolated years if no clear pattern
      name = name.replace(/\b(19\d{2}|20\d{2})\b/g, '');
    }

    // Clean up separators and whitespace
    name = name
      .replace(/[-_.]+/g, ' ') // Replace separators with spaces
      .replace(/\s+/g, ' ') // Normalize whitespace
      .trim();

    return name;
  }

  // Test Ollama connection
  async testConnection() {
    try {
      const response = await axios.get(`${this.baseUrl}/api/tags`, {
        timeout: 5000
      });
      return response.status === 200;
    } catch (error) {
      console.error('Ollama connection test failed:', error.message);
      return false;
    }
  }
}

module.exports = new OllamaService();
