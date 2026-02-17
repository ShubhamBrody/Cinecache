import { useState, useEffect } from 'react';
import Hero from '../components/Hero';
import MovieRow from '../components/MovieRow';
import { movieService, watchService } from '../services/api';
import '../styles/Home.css';

function Home() {
  const [loading, setLoading] = useState(true);
  const [continueWatching, setContinueWatching] = useState([]);
  const [recommendations, setRecommendations] = useState([]);
  const [recentlyAdded, setRecentlyAdded] = useState([]);
  const [genres, setGenres] = useState([]);
  const [genreMovies, setGenreMovies] = useState({});

  useEffect(() => {
    loadAllData();
  }, []);

  const loadAllData = async () => {
    try {
      // Load continue watching
      const continueRes = await watchService.getContinueWatching(10);
      if (continueRes.success) {
        setContinueWatching(continueRes.movies);
      }

      // Load AI recommendations
      try {
        const recRes = await movieService.getRecommendations(20);
        if (recRes.success && recRes.movies) {
          setRecommendations(recRes.movies);
        }
      } catch (error) {
        console.log('Recommendations not available:', error.message);
      }

      // Load recently added
      const recentRes = await movieService.getRecentlyAdded(20);
      if (recentRes.success) {
        setRecentlyAdded(recentRes.movies);
      }

      // Load all genres
      const genresRes = await movieService.getAllGenres();
      if (genresRes.success && genresRes.genres.length > 0) {
        const topGenres = genresRes.genres.slice(0, 8); // Show top 8 genres
        setGenres(topGenres);
        
        // Load movies for each genre
        const genrePromises = topGenres.map(async (genre) => {
          const genreRes = await movieService.getMoviesByGenre(genre, 20);
          return { genre, movies: genreRes.movies || [] };
        });
        
        const results = await Promise.all(genrePromises);
        const moviesMap = {};
        results.forEach(({ genre, movies }) => {
          moviesMap[genre] = movies;
        });
        setGenreMovies(moviesMap);
      } else {
        // If no genres, load all movies
        const allMoviesRes = await movieService.getAllMovies(100);
        if (allMoviesRes.success) {
          setGenreMovies({ 'All Movies': allMoviesRes.movies });
          setGenres(['All Movies']);
        }
      }
    } catch (error) {
      console.error('Error loading data:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="home-loading">
        <div className="spinner"></div>
        <p>Loading your movies...</p>
      </div>
    );
  }

  if (recentlyAdded.length === 0) {
    return (
      <div className="home-empty">
        <div className="empty-state">
          <h1>🎬</h1>
          <h2>No Movies Found</h2>
          <p>Start by scanning your movie directory</p>
          <button onClick={() => movieService.triggerScan()} className="scan-button">
            Scan Movie Library
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="home">
      <Hero />
      
      <div className="home-content">
        {continueWatching.length > 0 && (
          <MovieRow 
            title="Continue Watching" 
            movies={continueWatching}
            showProgress={true}
          />
        )}

        {recommendations.length > 0 && (
          <MovieRow 
            title="🤖 Recommended For You" 
            movies={recommendations}
          />
        )}

        {recentlyAdded.length > 0 && (
          <MovieRow title="Recently Added" movies={recentlyAdded} />
        )}

        {genres.map(genre => (
          genreMovies[genre] && genreMovies[genre].length > 0 && (
            <MovieRow 
              key={genre} 
              title={genre} 
              movies={genreMovies[genre]} 
            />
          )
        ))}
      </div>
    </div>
  );
}

export default Home;
