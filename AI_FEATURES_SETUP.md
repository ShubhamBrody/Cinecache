# CineCache AI Features Setup Guide

## 🎯 Overview

CineCache now includes two powerful AI features:
1. **AI-Powered Recommendations** - Personalized movie suggestions based on watch history
2. **Natural Language Search** - Search movies using natural language queries

## 🚀 Quick Start (Recommendations Only)

The recommendation engine works immediately without any setup! It uses:
- **Collaborative Filtering**: Movies other users watched
- **Content-Based Filtering**: Similar genres, directors, and cast
- **Hybrid Approach**: Combines both methods for better results

## 🤖 Ollama Setup (For Natural Language Search)

### Step 1: Install Ollama

**Windows:**
1. Download from [https://ollama.ai](https://ollama.ai)
2. Run the installer
3. Ollama will start automatically

**macOS:**
```bash
brew install ollama
```

**Linux:**
```bash
curl -fsSL https://ollama.ai/install.sh | sh
```

### Step 2: Download AI Model

**Choose a model** (supports any Ollama model):

**Recommended models:**
- `mistral` - Fast and accurate (4GB) - **Default in CineCache**
- `llama3.2` - Good balance (2GB)
- `llama2` - Faster, smaller (3.8GB)
- `phi3` - Very fast, smaller (2.3GB)

Download your chosen model:
```bash
# For mistral (default)
ollama pull mistral

# OR for llama3.2
ollama pull llama3.2

# OR for llama2
ollama pull llama2
```

### Step 3: Configure CineCache

Edit your `.env` file to set the model:

```env
# Ollama Configuration
OLLAMA_BASE_URL=http://localhost:11434
OLLAMA_MODEL=mistral
```

Change `OLLAMA_MODEL` to whichever model you downloaded.

### Step 4: Verify Installation

```bash
ollama list
```

You should see your downloaded model in the list.

### Step 5: Start Ollama Service

Ollama usually runs automatically. If not:

**Windows:** Already running as a service

**macOS/Linux:**
```bash
ollama serve
```

### Step 6: Restart CineCache Server

After configuring the model in `.env`, restart your CineCache server to apply changes.

## 🎬 Using AI Features

### 1. AI Recommendations

**On Home Page:**
- Scroll down to see "🤖 Recommended For You" section
- Recommendations update based on your watch history

**API Endpoint:**
```javascript
GET /api/movies/recommendations?limit=10
```

### 2. Natural Language Search

**In the App:**
- Click "🤖 AI Search" in the navigation bar
- Type natural language queries like:
  - "Show me action movies from the 90s"
  - "Find something like Inception"
  - "I want to watch something funny"
  - "Thrillers with high ratings"

**API Endpoint:**
```javascript
POST /api/movies/nl-search
Body: { "query": "your natural language query" }
```

### 3. Similar Movies

**API Endpoint:**
```javascript
GET /api/movies/similar/:movieId?limit=10
```

### 4. Mood-Based Recommendations

**Available Moods:**
- `happy` - Comedy, Family, Animation, Romance
- `sad` - Drama, Romance
- `excited` - Action, Adventure, Thriller
- `relaxed` - Comedy, Family, Animation
- `scared` - Horror, Thriller, Mystery
- `thoughtful` - Drama, Biography, History, Sci-Fi

**API Endpoint:**
```javascript
GET /api/movies/mood/:mood?limit=10
```

## 🔧 Troubleshooting

### "Model not found" Error

**Issue:** The model specified in `.env` is not downloaded

**Solution:**
```bash
# Check which model is configured
cat .env | grep OLLAMA_MODEL

# Download that model
ollama pull mistral  # or whatever model is in your .env
```

**Or** change `.env` to a model you have:
```env
OLLAMA_MODEL=llama2  # Change to a model you've downloaded
```

Then restart the CineCache server.

### Natural Language Search Returns Empty Results

**Issue:** Ollama is not running

**Solution:**
```bash
# Check if Ollama is running
ollama list

# If not, start it
ollama serve
```

### Recommendations Show Popular Movies Instead of Personalized

**Issue:** No watch history yet

**Solution:** Watch some movies! Recommendations improve as you watch more content.

### Ollama Connection Failed

**Issue:** Wrong base URL or Ollama not running

**Solution:**
```bash
# Check Ollama status
ollama list

# Check .env configuration
OLLAMA_BASE_URL=http://localhost:11434  # Default

# Restart Ollama if needed
ollama serve
```

### "Model not found" Error (Legacy)

**Issue:** Llama 3.2 model not downloaded

**Solution:**
```bash
ollama pull llama3.2
```

## 📊 How It Works

### Recommendation Engine

1. **Analyzes your watch history**
2. **Finds movies with similar:**
   - Genres
   - Directors
   - Cast members
   - Ratings
3. **Combines with trending movies**
4. **Returns personalized suggestions**

### Natural Language Search

1. **Parses your query using Ollama LLM**
2. **Extracts parameters:**
   - Search terms
   - Genres
   - Years
   - Ratings
   - Moods
   - Directors/Actors
3. **Converts to database query**
4. **Returns matching movies**

**Fallback:** If Ollama is unavailable, uses simple keyword matching.

## 🎯 Example Queries

### Natural Language Search Examples

```
"Show me action movies from the 90s"
→ Searches: Genre=Action, Year=199X

"Find something like Inception"
→ Finds movies similar to Inception

"I want to watch something funny"
→ Searches: Genre=Comedy, Mood=happy

"Thrillers with high ratings"
→ Searches: Genre=Thriller, MinRating=7.0

"Movies directed by Christopher Nolan"
→ Searches: Director=Christopher Nolan

"Recent sci-fi movies"
→ Searches: Genre=Sci-Fi, Year=recent

"Something for a relaxed mood"
→ Mood-based: Comedy, Family, Animation
```

## 🔮 Future Enhancements

- **Voice Search**: Speak your queries
- **AI Summaries**: Generate movie summaries
- **Smart Playlists**: Auto-curated movie collections
- **Sentiment Analysis**: Detect movie themes and emotions
- **Multi-language Support**: Search in any language

## 💡 Tips

1. **Build Watch History**: The more you watch, the better recommendations become
2. **Try Natural Queries**: Don't overthink it - just ask naturally
3. **Use Quick Searches**: Click suggested queries to see examples
4. **Explore Moods**: Try mood-based search for variety
5. **Check Similar Movies**: Find more movies like your favorites

## 📝 Technical Details

### Technology Stack

- **Recommendation Engine**: Pure algorithmic (no external API)
- **Natural Language**: Ollama + Llama 3.2 (local LLM)
- **Database**: SQLite with optimized queries
- **Fallback**: Keyword matching when Ollama unavailable

### API Endpoints Summary

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/movies/recommendations` | GET | Get personalized recommendations |
| `/api/movies/nl-search` | POST | Natural language search |
| `/api/movies/similar/:id` | GET | Get similar movies |
| `/api/movies/mood/:mood` | GET | Get mood-based recommendations |

### Performance

- Recommendations: < 100ms
- NL Search (with Ollama): 1-3 seconds
- NL Search (fallback): < 100ms
- Similar Movies: < 50ms

## 🆘 Support

If you encounter issues:

1. Check Ollama is running: `ollama list`
2. Check server logs for errors
3. Try the fallback (it works without Ollama)
4. Restart the CineCache server

## ✅ Summary

- ✅ **Recommendations work immediately** - no setup needed
- ✅ **NL Search requires Ollama** - 5 minute setup
- ✅ **Completely free** - no API costs
- ✅ **Privacy-focused** - everything runs locally
- ✅ **Smart fallbacks** - works even without Ollama

Enjoy your AI-powered movie experience! 🎬🤖
