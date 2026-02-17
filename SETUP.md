# CineCache Setup Guide

## Prerequisites

Before setting up CineCache, ensure you have the following installed:

1. **Node.js** (v16 or higher)
   - Download from: https://nodejs.org/
   - Verify: `node --version`

2. **Ollama** (for AI-powered movie name extraction)
   - Download from: https://ollama.ai/
   - After installation, run: `ollama pull llama2`
   - Start Ollama: `ollama serve`

3. **TMDB API Key** (for movie metadata)
   - Sign up at: https://www.themoviedb.org/
   - Navigate to: Settings → API → Create API Key
   - Copy your API key

## Installation Steps

### 1. Install Dependencies

```bash
# Install backend dependencies
npm install

# Install frontend dependencies
cd client
npm install
cd ..
```

### 2. Configure Environment Variables

The `.env` file has been created in the root directory. Update it with your settings:

```env
# Update this path to your movies directory
MOVIES_PATH=D:\\Movies-Shows-Anime

# Add your TMDB API key here
TMDB_API_KEY=your_actual_api_key_here

# Other settings can remain as default
PORT=5000
OLLAMA_BASE_URL=http://localhost:11434
OLLAMA_MODEL=llama2
```

### 3. Test Connections

Before scanning movies, verify your setup:

```bash
# Start the backend server
npm run server
```

In another terminal, test the connections:

```bash
# Test Ollama connection
curl http://localhost:5000/api/scan/test/ollama

# Test TMDB connection
curl http://localhost:5000/api/scan/test/tmdb
```

Both should return `{"success": true}`.

### 4. Scan Your Movie Library

```bash
# Run the movie scanner
npm run scan
```

This will:
- Scan your movies directory recursively
- Extract clean movie names using Ollama LLM
- Fetch metadata from TMDB
- Store everything in the SQLite database

**Note:** The initial scan may take time depending on:
- Number of movies
- Ollama processing speed
- TMDB API rate limits

### 5. Start the Application

```bash
# Start both backend and frontend
npm run dev
```

This will start:
- Backend server on http://localhost:5000
- Frontend on http://localhost:5173

## Usage

1. **Browse Movies**: Visit http://localhost:5173
2. **Search**: Use the search icon in the navbar
3. **Watch**: Click any movie card to view details and play

## Troubleshooting

### Ollama Issues

**Problem**: Ollama connection fails

**Solutions**:
- Ensure Ollama is running: `ollama serve`
- Check if the model is installed: `ollama list`
- Install the model: `ollama pull llama2`
- Verify the URL in `.env` matches your Ollama instance

### TMDB Issues

**Problem**: Movies don't have metadata/images

**Solutions**:
- Verify your API key is correct in `.env`
- Check your TMDB account is activated
- Test the API key: `curl "https://api.themoviedb.org/3/movie/550?api_key=YOUR_KEY"`

### File Path Issues

**Problem**: Scanner can't find movies

**Solutions**:
- Use double backslashes in Windows paths: `D:\\Movies-Shows-Anime`
- Or use forward slashes: `D:/Movies-Shows-Anime`
- Ensure the path exists and is accessible
- Check file permissions

### Port Conflicts

**Problem**: Port 5000 or 5173 already in use

**Solutions**:
- Change `PORT` in `.env` to another port (e.g., 3000)
- Update `vite.config.js` to change frontend port
- Kill the process using the port

### Database Issues

**Problem**: Database errors or old data

**Solutions**:
```bash
# Delete the database and rescan
rm -rf data/
npm run scan
```

## Project Structure

```
CineCache/
├── server/                 # Backend
│   ├── config/            # Configuration files
│   │   ├── config.js      # App configuration
│   │   └── database.js    # SQLite setup
│   ├── models/            # Database models
│   │   └── Movie.js       # Movie model
│   ├── routes/            # API routes
│   │   ├── movies.js      # Movie endpoints
│   │   ├── scan.js        # Scanner endpoints
│   │   └── stream.js      # Video streaming
│   ├── services/          # Business logic
│   │   ├── movieScanner.js    # File scanner
│   │   ├── ollamaService.js   # Ollama integration
│   │   └── tmdbService.js     # TMDB integration
│   └── server.js          # Express server
├── client/                # Frontend (React)
│   ├── src/
│   │   ├── components/    # React components
│   │   ├── pages/         # Page components
│   │   ├── services/      # API services
│   │   └── styles/        # CSS files
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
├── data/                  # SQLite database (auto-created)
├── .env                   # Environment variables
├── .env.example           # Example configuration
├── package.json           # Backend dependencies
└── README.md             # Documentation
```

## API Endpoints

### Movies
- `GET /api/movies` - Get all movies
- `GET /api/movies/featured` - Get featured movie
- `GET /api/movies/:id` - Get movie by ID
- `GET /api/movies/search?q=query` - Search movies
- `GET /api/movies/genre/:genre` - Get movies by genre

### Scanning
- `POST /api/scan/scan` - Start directory scan
- `POST /api/scan/file` - Scan single file
- `GET /api/scan/test/ollama` - Test Ollama connection
- `GET /api/scan/test/tmdb` - Test TMDB connection

### Streaming
- `GET /api/stream/:id` - Stream movie by ID

## Advanced Configuration

### Using Different Ollama Models

You can use different models for better name extraction:

```bash
# Install a different model
ollama pull mistral

# Update .env
OLLAMA_MODEL=mistral
```

### Custom Movie Formats

Edit `server/services/movieScanner.js` to add more formats:

```javascript
this.supportedFormats = ['.mp4', '.mkv', '.avi', '.mov', '.wmv', '.flv', '.webm', '.m4v', '.ts'];
```

### Database Backup

```bash
# Backup database
cp data/cinecache.db data/cinecache.backup.db

# Restore backup
cp data/cinecache.backup.db data/cinecache.db
```

## Performance Tips

1. **First Scan**: Use a smaller subset of movies for testing
2. **Ollama**: Use a faster model like `llama2:7b` instead of larger models
3. **TMDB**: The free tier has rate limits; scanning large libraries may take time
4. **Caching**: Movie metadata is cached in the database, subsequent launches are instant

## Security Notes

- Never commit `.env` file to version control
- Keep your TMDB API key private
- The app streams local files - use proper network security if exposing to network
- Consider adding authentication for production use

## Next Steps

- Add user authentication
- Implement playlists
- Add subtitle support
- Create mobile app
- Add TV show support
- Implement watch history
- Add recommendations based on viewing history

## Support

For issues or questions:
1. Check the Troubleshooting section
2. Verify all prerequisites are installed
3. Review server logs for errors
4. Check browser console for frontend errors

Enjoy your personal Netflix! 🎬🍿
