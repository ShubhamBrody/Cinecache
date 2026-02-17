# CineCache - Quick Start Guide 🎬

Get your personal Netflix-like movie streaming app running in 5 minutes!

## Quick Installation

### Step 1: Install Ollama
```bash
# Download and install from https://ollama.ai/
# Then pull the model:
ollama pull llama2
ollama serve
```

### Step 2: Install Dependencies
```bash
npm run install-all
```

### Step 3: Configure
Edit `.env` file:
- Add your movie directory path
- Add your TMDB API key (get from https://www.themoviedb.org/)

### Step 4: Scan Movies
```bash
npm run scan
```

### Step 5: Launch
```bash
npm run dev
```

Visit http://localhost:5173 🎉

## What You Get

✅ Netflix-inspired UI with hero carousel  
✅ AI-powered movie name extraction (Ollama)  
✅ Automatic metadata from TMDB  
✅ Custom video player with Netflix controls  
✅ Search and filter capabilities  
✅ Responsive design  
✅ Local streaming from your files  

## Key Features

### For Users
- Beautiful Netflix-like interface
- Browse by genre
- Search movies
- Watch with custom player
- Keyboard shortcuts (Space, ←, →, F, M, Esc)

### For Developers
- Full-stack JavaScript (Node.js + React)
- REST API with Express
- SQLite database
- Ollama LLM integration
- TMDB API integration
- Video streaming with range support

## File Naming

Your movie files can have any naming convention! Examples:
- `The.Matrix.1999.1080p.BluRay.x264.mkv`
- `[Group] Movie Name (2020) [1080p].mp4`
- `movie_name_year_quality.avi`

CineCache uses AI to extract the clean movie name automatically! 🤖

## Commands

```bash
# Development
npm run dev          # Start both frontend and backend
npm run server       # Start backend only
npm run client       # Start frontend only

# Scanning
npm run scan         # Scan your movie directory

# Installation
npm run install-all  # Install all dependencies
```

## Architecture

```
┌─────────────────┐
│   React UI      │  ← Netflix-like interface
│  (Port 5173)    │
└────────┬────────┘
         │
         ↓
┌─────────────────┐
│  Express API    │  ← REST API
│  (Port 5000)    │
└────────┬────────┘
         │
    ┌────┴────┐
    ↓         ↓
┌────────┐ ┌─────────┐
│ Ollama │ │  TMDB   │  ← AI + Metadata
│  LLM   │ │   API   │
└────────┘ └─────────┘
    │
    ↓
┌─────────────────┐
│ SQLite Database │  ← Persistent storage
└─────────────────┘
```

## Supported Formats

- MP4
- MKV
- AVI
- MOV
- WMV
- FLV
- WebM
- M4V

## Video Player Controls

- **Space**: Play/Pause
- **← →**: Skip 10 seconds
- **M**: Mute/Unmute
- **F**: Fullscreen
- **Esc**: Exit player

## Tips

💡 **First time?** Test with a small folder of movies first  
💡 **Slow scanning?** Ollama processes movies one by one - be patient  
💡 **No images?** Make sure your TMDB API key is valid  
💡 **Can't stream?** Check file permissions and paths  

## Common Issues

**"Ollama not connected"**
→ Run `ollama serve` in a terminal

**"TMDB not connected"**
→ Check your API key in `.env`

**"No movies found"**
→ Verify `MOVIES_PATH` in `.env` is correct

**"Port already in use"**
→ Change `PORT` in `.env`

## What's Next?

After setup, you can:
1. 🎯 Browse your movie collection
2. 🔍 Search for specific movies
3. 🎬 Watch with the custom player
4. 📱 Access from any device on your network

## Tech Stack

**Frontend:**
- React 18
- Vite
- React Router
- Axios

**Backend:**
- Node.js
- Express
- SQLite3
- Axios

**External Services:**
- Ollama (AI name extraction)
- TMDB (Movie metadata)

## Need Help?

Check `SETUP.md` for detailed instructions and troubleshooting.

---

Made with ❤️ for movie lovers who want their own Netflix!
