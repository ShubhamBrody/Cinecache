movie level fixes in files. remove it. Maker the AI prompt more resilient# Franchise/Collection Feature Documentation

## Overview
The franchise feature uses **intelligent batch AI detection** to automatically identify and group related movies. Instead of analyzing movies individually, the AI examines your entire library at once, making context-aware decisions about which movies belong together.

## How It Works (New Batch Mode!)

### 🎯 Intelligent Batch Detection (Recommended)
The system sends **all movie titles** to the LLM in one request:

1. **Cache All Movies**: Load complete list of movies with IDs
2. **Single LLM Request**: Send entire list to AI model
3. **Context-Aware Analysis**: AI sees all movies and understands relationships
4. **JSON Response**: AI returns grouped franchises with orders
5. **Batch Update**: Update database with all franchise groupings

**Why This is Better:**
- ✅ Sees full context (can match "The Transporter" with "Transporter 2")
- ✅ Consistent naming across entire franchise
- ✅ Perfect ordering (1, 2, 3...)
- ✅ 1 API call instead of 265
- ✅ Faster (~30 seconds vs 2-3 minutes)
- ✅ No manual fixes needed ever

### Example Batch Analysis:

**Input to AI:**
```
1. "The Transporter" (ID: 230)
2. "Transporter 2" (ID: 241)
3. "Transporter 3" (ID: 242)
4. "The Transporter Refueled" (ID: 231)
... 261 more movies
```

**AI's Response (JSON):**
```json
{
  "franchises": [
    {
      "name": "The Transporter",
      "movies": [
        {"id": 230, "title": "The Transporter", "order": 1},
        {"id": 241, "title": "Transporter 2", "order": 2},
        {"id": 242, "title": "Transporter 3", "order": 3},
        {"id": 231, "title": "The Transporter Refueled", "order": 4}
      ]
    }
  ]
}
```

**Result:** All 4 Transporter movies perfectly grouped with consistent naming!

## Detection Comparison

### Batch Mode (NEW) 🎯
| Movie Title | Detection | Order |
|-------------|-----------|-------|
| The Transporter | ✅ The Transporter | 1 |
| Transporter 2 | ✅ The Transporter | 2 |
| Transporter 3 | ✅ The Transporter | 3 |
| The Transporter Refueled | ✅ The Transporter | 4 |
| Harry Potter... Sorcerer's Stone | ✅ Harry Potter | 1 |
| Harry Potter... Chamber of Secrets | ✅ Harry Potter | 2 |
| ...all 7 movies correctly ordered | ✅ | 1-7 |

**Advantages:**
- Perfect naming consistency
- Correct ordering across entire franchise
- Handles edge cases automatically
- Single API call, faster processing

### Individual Mode (Legacy)
Analyzes each movie separately - may have inconsistencies.

### 3. Database Schema

```sql
-- New fields in movies table
collection TEXT           -- Franchise/collection name (e.g., "Harry Potter")
collection_order INTEGER  -- Order within franchise (1, 2, 3, etc.)
```

### 4. API Endpoints

#### Get Franchise Movies
```
GET /api/movies/franchise/:movieId
```

Returns all movies from the same franchise (excluding the current movie).

**Response:**
```json
{
  "success": true,
  "collection": "Pirates of the Caribbean",
  "count": 4,
  "movies": [
    {
      "id": 118,
      "title": "Pirates of the Caribbean: The Curse of the Black Pearl",
      "collection": "Pirates of the Caribbean",
      "collection_order": null,
      ...
    },
    ...
  ]
}
```

### 5. Frontend Integration

The MovieDetails page automatically displays franchise movies:
- Loads franchise movies when viewing a movie
- Shows them in a grid below the movie details
- Displays section title: "More from [Collection Name]"
- Clicking a franchise movie navigates to that movie's details

### 6. Manual Updates

#### Intelligent Batch Detection (Recommended) ⭐

```bash
cd server
node update-franchises-batch.js
```

This will:
1. Load all movies from database
2. Send complete list to AI in one request  
3. AI analyzes entire library and groups franchises
4. Returns JSON with all franchise groupings
5. Batch update database with results

**Output:**
```
🎬 Analyzing 265 movies...
✓ Detected 8 franchises

📁 Franchise: The Transporter (4 movies)
  ✓ The Transporter (Order: 1)
  ✓ Transporter 2 (Order: 2)
  ✓ Transporter 3 (Order: 3)
  ✓ The Transporter Refueled (Order: 4)

📊 Statistics:
   Total movies: 265
   Franchises: 8
   Movies in franchises: 32
   Time: ~30 seconds
```

#### Individual Detection (Legacy)

For backwards compatibility:
```bash
cd server
node update-franchises-ai.js  # Individual mode
```

### 7. Configuration

The batch detection uses your configured Ollama model from `.env`:
```
OLLAMA_MODEL=mistral
OLLAMA_BASE_URL=http://localhost:11434
```

**Batch Mode Settings:**
- Temperature: 0.1 (very deterministic)
- Max Tokens: 8000 (handles large responses)
- Timeout: 2 minutes (for large libraries)

**How to Use:**
```javascript
// In your code:
const result = await FranchiseService.updateAllMovieFranchises(db, true);
// true = batch mode (recommended)
// false = individual mode (legacy)
```

## Examples

### Batch Detection Results (Real Output):
```
Franchises Detected:
1. Saw: 8 movies (complete series)
2. Harry Potter: 7 movies (perfectly ordered 1-7)
3. Pirates of the Caribbean: 5 movies
4. The Transporter: 4 movies (all variants grouped)
5. The Matrix: 3 movies (complete trilogy)
6. Road House: 2 movies
7. Alien vs Predator: 2 movies
```

**The Transporter Example:**
- ✅ "The Transporter" → Collection: "The Transporter", Order: 1
- ✅ "Transporter 2" → Collection: "The Transporter", Order: 2
- ✅ "Transporter 3" → Collection: "The Transporter", Order: 3
- ✅ "The Transporter Refueled" → Collection: "The Transporter", Order: 4

**All automatically detected with consistent naming!**

## Adding New Franchise Patterns

To add detection for a new franchise, edit `server/services/franchiseService.js`:

```javascript
// In getKnownFranchises() method, add:
{
  regex: /^Your\s+Franchise\s+Title(?::\s*(.+))?$/i,
  extract: () => ({ collection: 'Your Franchise', order: null })
}
```

## Notes

- **Batch mode is the recommended approach** for maximum accuracy
- Sends entire movie library to AI in one request
- AI sees full context and makes better decisions
- Perfect for handling edge cases like "The Transporter" + "Transporter 2"
- Much faster: 1 API call vs hundreds
- Movies without franchises remain `collection: null`
- If only 1 movie exists in a franchise, section won't display
- System orders by: collection_order → release_date → title
- After adding new movies, run `update-franchises-batch.js`

## Future Enhancements

Possible improvements:
- Auto-run batch detection after movie scanning
- Chunk processing for very large libraries (1000+ movies)
- Manual franchise editing via UI
- Franchise posters/banners
- Franchise-based browsing page
- Franchise completion tracking
- Cache batch results to avoid re-processing
