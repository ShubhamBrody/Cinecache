# OMDb Metadata Fix Guide

## Problem
Your database has 265 movies but none have OMDb metadata (genres, IMDb ratings, etc.). The OMDb API key is showing a 401 error.

## Solution

### Step 1: Get a New OMDb API Key

1. Go to: http://www.omdbapi.com/apikey.aspx
2. Choose the FREE plan (1,000 requests per day)
3. Enter your email address
4. Check your email for the activation link
5. Click the activation link to activate your key
6. Copy your API key

### Step 2: Update the API Key

Open `.env` file in the root directory and update:
```
OMDB_API_KEY=your_new_api_key_here
```

### Step 3: Restart the Backend Server

1. Stop the current server (Ctrl+C in the terminal running it)
2. Start it again:
   ```powershell
   cd server
   node server.js
   ```

### Step 4: Fetch OMDb Metadata for All Movies

Run this script to fetch metadata for all 265 movies:

```powershell
cd server
node scripts/fetchOMDbMetadata.js
```

This will:
- Go through all 265 movies
- Fetch metadata from OMDb for each movie
- Update genres, ratings, directors, actors, etc.
- Skip movies that already have metadata
- Take ~5-10 minutes (1 second delay between requests)

### Step 5: Verify the Update

After the script completes, check in your browser:
- http://localhost:5173 - Home page should show genre carousels
- Genre filters should work in search

## Alternative: Use the Scanner

If you prefer to use the full scanner (which also re-scans for new files):

```powershell
# In your browser or via API
POST http://localhost:5000/api/scan/scan
```

This will run all phases including OMDb metadata fetch.

## Quick Test

Test if OMDb API is working:
```powershell
cd server
node test-omdb-api.js
```

Should show: ✓ OMDb API is working!

## Troubleshooting

### 401 Error Persists
- Make sure you activated your API key via email
- Check if you're using the correct key format (no quotes, no spaces)
- Free tier limit: 1,000 requests/day

### Genres Still Not Showing
- Clear browser cache
- Restart frontend: `npm run dev` in client folder
- Check browser console for errors

### Movies Not Found
- OMDb requires exact or close movie titles
- Some movies might not be in OMDb database
- Check `data/omdb_responses/` folder for saved JSON responses
