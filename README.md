# CineCache 🎬

A Netflix-like movie streaming application with AI-powered metadata extraction using Ollama LLM and TMDB API.

## Features

- 🎥 Netflix-inspired UI with hero carousel and movie cards
- 🤖 AI-powered movie name extraction from filenames using Ollama
- 📊 Automatic metadata fetching from TMDB API
- 💾 Persistent SQLite database for movie information
- 🎮 Custom video player with Netflix-like controls
- 🖼️ High-quality movie posters and backdrops
- 🔍 Search and filter capabilities

## Tech Stack

### Backend
- Node.js + Express
- SQLite database
- Ollama API for name extraction
- TMDB API for metadata

### Frontend
- React + Vite
- Modern CSS with Netflix-style design
- Custom video player component

## Installation

1. Clone the repository:
```bash
git clone <repository-url>
cd CineCache
```

2. Install dependencies:
```bash
npm run install-all
```

3. Configure environment variables:
```bash
cp .env.example .env
# Edit .env with your settings
```

4. Make sure Ollama is running:
```bash
ollama serve
```

5. Scan your movie directory:
```bash
npm run scan
```

6. Start the application:
```bash
npm run dev
```

The application will be available at:
- Frontend: http://localhost:5173
- Backend: http://localhost:5000

## Configuration

### TMDB API Key
1. Sign up at https://www.themoviedb.org/
2. Get your API key from account settings
3. Add it to `.env` file

### Movie Directory
Update the `MOVIES_PATH` in `.env` to point to your movies folder.

## Usage

1. **Initial Scan**: Run `npm run scan` to scan your movie directory
2. **Browse Movies**: Open the web interface to browse your collection
3. **Watch Movies**: Click on any movie card to view details and play

## Directory Structure

```
CineCache/
├── server/              # Backend application
│   ├── config/         # Configuration files
│   ├── models/         # Database models
│   ├── routes/         # API routes
│   ├── services/       # Business logic
│   └── middleware/     # Express middleware
├── client/             # Frontend application
│   ├── src/
│   │   ├── components/ # React components
│   │   ├── pages/      # Page components
│   │   ├── services/   # API services
│   │   ├── hooks/      # Custom hooks
│   │   └── styles/     # CSS files
└── data/               # SQLite database

```

## License

MIT
