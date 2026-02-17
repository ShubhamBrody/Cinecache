# Lazy-Loading Franchise Detection System

## Overview
A **performance-optimized** franchise detection system that uses:
- **3-state status tracking**: `unknown` → AI detection → `true`/`false`
- **Lazy-loading**: Only detects when user plays a movie
- **Graph-based relationships**: Bidirectional adjacency list for O(1) lookups
- **Caching**: Results stored permanently, detection happens only once

## Architecture

### Database Schema

#### `franchise_status` table
```sql
CREATE TABLE franchise_status (
  imdb_id TEXT PRIMARY KEY,
  status TEXT NOT NULL DEFAULT 'unknown',  -- 'unknown', 'true', 'false'
  last_checked DATETIME,
  CHECK (status IN ('unknown', 'true', 'false'))
)
```

#### `franchise_relationships` table (Adjacency List)
```sql
CREATE TABLE franchise_relationships (
  movie_imdb_id TEXT NOT NULL,
  related_imdb_id TEXT NOT NULL,
  franchise_name TEXT NOT NULL,
  movie_order INTEGER,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (movie_imdb_id, related_imdb_id)
)
```

**Graph Structure**: Each movie has edges to all related franchise movies
```
The Matrix (tt0133093) ←→ The Matrix Reloaded (tt0234215)
                       ←→ The Matrix Revolutions (tt0242653)
```

### Workflow

```
┌─────────────┐
│ Movie Scan  │
└──────┬──────┘
       │
       ▼
┌─────────────────────┐
│ Set status='unknown'│ ← All movies initialized
└──────┬──────────────┘
       │
       │ User clicks Play
       ▼
┌──────────────┐
│ Check Status │
└──────┬───────┘
       │
       ├──→ 'true' → Fetch from adjacency list (instant)
       │
       ├──→ 'false' → Skip (standalone movie)
       │
       └──→ 'unknown' → Run AI detection
                         │
                         ▼
                    ┌────────────────┐
                    │ AI analyzes     │
                    │ all movies      │
                    │ in library      │
                    └────────┬────────┘
                             │
                   ┌─────────┴─────────┐
                   │                   │
                   ▼                   ▼
            Found franchise       Standalone
            status='true'        status='false'
            Create relationships  No relationships
```

## API Endpoints

### 1. Check Franchise Status
```http
GET /api/movies/franchise-status/:imdbId
```
**Response:**
```json
{
  "success": true,
  "status": "unknown|true|false",
  "relatedMovies": [...],
  "needsDetection": true|false
}
```

### 2. Trigger On-Demand Detection
```http
POST /api/movies/franchise-detect/:imdbId
```
Runs AI analysis if status is 'unknown'. Returns detected relationships.

### 3. Get Related Movies (Fast Lookup)
```http
GET /api/movies/franchise-related/:imdbId
```
O(1) lookup using adjacency list.

### 4. Get Statistics
```http
GET /api/movies/franchise-stats
```
```json
{
  "stats": {
    "unknown": 200,
    "inFranchise": 32,
    "standalone": 33,
    "total": 265
  }
}
```

## Frontend Integration

### MovieDetails.jsx Flow
```javascript
useEffect(() => {
  // 1. Load movie
  loadMovie();
  
  // 2. Check franchise status
  if (movie.imdb_id) {
    checkFranchiseStatus(movie.imdb_id);
  }
}, [id]);

const handlePlayClick = async () => {
  // 3. If unknown, trigger detection
  if (franchiseStatus === 'unknown') {
    await detectFranchise(movie.imdb_id);
  }
  
  // 4. Play movie
  setShowPlayer(true);
};
```

## Performance Benefits

### Before (Batch Detection)
- ❌ Analyze all 265 movies upfront
- ❌ 1 LLM call, but processes movies user may never watch
- ❌ ~30 seconds wait time on scan

### After (Lazy Loading)
- ✅ Analyze only when user plays a movie
- ✅ 1 LLM call per unique franchise detection
- ✅ Instant for previously analyzed movies
- ✅ No upfront wait time
- ✅ Results cached forever

### Lookup Performance
```
Status check:      O(1) - Single SELECT by primary key
Graph traversal:   O(1) - Index lookup on adjacency list
AI detection:      ~3-5 seconds (only once per movie)
```

## Usage

### Automatic (After Scanning)
The movie scanner automatically initializes franchise status to 'unknown':
```bash
node scan-movies.js
# Automatically sets all movies to 'unknown' status
```

### Manual Initialization
```bash
cd server
node auto-init-franchise.js
```

### Test the System
1. Start the server
2. Navigate to any movie details page
3. Click "Play Movie"
4. If status is 'unknown', AI will detect franchise in 3-5 seconds
5. Related movies appear below movie details

## Example Detection Prompt

```
You are a movie franchise expert. Analyze if "The Matrix Reloaded" is part of a franchise.

Available movies in library:
- "The Matrix" (1999)
- "The Matrix Reloaded" (2003)
- "The Matrix Revolutions" (2003)
- "Inception" (2010)
... 261 more

Task: Determine if "The Matrix Reloaded" has franchise connections.

Respond with:
{
  "standalone": false,
  "franchiseName": "The Matrix",
  "order": 2,
  "relatedMovies": [
    {"title": "The Matrix", "order": 1},
    {"title": "The Matrix Revolutions", "order": 3}
  ]
}
```

## Graph Relationships

### Creating Bidirectional Edges
When franchise detected, create edges in both directions:
```javascript
// Movie A → Movie B
INSERT INTO franchise_relationships 
  (movie_imdb_id, related_imdb_id, franchise_name, movie_order)
VALUES ('tt0133093', 'tt0234215', 'The Matrix', 1);

// Movie B → Movie A (bidirectional)
INSERT INTO franchise_relationships 
  (movie_imdb_id, related_imdb_id, franchise_name, movie_order)
VALUES ('tt0234215', 'tt0133093', 'The Matrix', 2);
```

### Querying Related Movies
```sql
SELECT m.* 
FROM franchise_relationships fr
JOIN movies m ON m.imdb_id = fr.related_imdb_id
WHERE fr.movie_imdb_id = 'tt0133093'
ORDER BY fr.movie_order;
```
Returns all franchise movies in chronological order.

## Statistics & Monitoring

```javascript
const stats = await FranchiseRelationshipService.getStatistics(db);
// { unknown: 200, true: 32, false: 33 }
```

Track:
- How many movies need detection (unknown)
- How many are in franchises (true)
- How many are standalone (false)

## Optimization Tips

1. **Indexes**: All key columns indexed for fast lookups
2. **Caching**: Status and relationships cached in DB
3. **Lazy Loading**: Only process what users actually watch
4. **Timeout**: AI detection has 60s timeout to prevent hangs
5. **Error Handling**: Graceful fallback if AI unavailable

## Migration from Old System

The old batch system stored:
- `collection` (TEXT) - Franchise name in movies table
- `collection_order` (INTEGER) - Movie order in movies table

New system uses:
- **Separate tables** for better normalization
- **Graph structure** for bidirectional relationships
- **Status tracking** for lazy loading

Both systems can coexist - old `collection` field is fallback if new system fails.

## Future Enhancements

1. **Preemptive Detection**: Detect franchises for popular movies in background
2. **User Feedback**: Allow manual franchise corrections
3. **Franchise Statistics**: Track most-watched franchises
4. **Completion Tracking**: Show "You've watched 2/7 movies in this franchise"
5. **Parallel Detection**: Detect multiple movies simultaneously
6. **Smart Caching**: Prioritize detection for highly-rated movies

## Troubleshooting

### Movies not detecting franchises
- Check Ollama is running: `curl http://localhost:11434/api/generate`
- Check movie has IMDB ID: `SELECT imdb_id FROM movies WHERE id = ?`
- Check AI prompt response in console logs

### Related movies not showing
- Check franchise_relationships table: `SELECT * FROM franchise_relationships WHERE movie_imdb_id = ?`
- Verify status is 'true': `SELECT status FROM franchise_status WHERE imdb_id = ?`

### Slow detection
- Normal: AI detection takes 3-5 seconds
- Check Ollama model performance
- Consider using faster model (e.g., mistral instead of llama2)
