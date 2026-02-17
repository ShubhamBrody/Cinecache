import { useState, useEffect } from 'react';
import { movieService } from '../services/api';
import MovieCard from '../components/MovieCard';
import '../styles/Movies.css';

function Movies() {
  const [movies, setMovies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const moviesPerPage = 50;

  useEffect(() => {
    loadMovies();
  }, [page]);

  const loadMovies = async () => {
    setLoading(true);
    try {
      const offset = (page - 1) * moviesPerPage;
      const response = await movieService.getAllMovies(moviesPerPage, offset);
      
      if (response.success) {
        if (page === 1) {
          setMovies(response.movies);
        } else {
          setMovies(prev => [...prev, ...response.movies]);
        }
        setHasMore(response.movies.length === moviesPerPage);
      }
    } catch (error) {
      console.error('Error loading movies:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadMore = () => {
    setPage(prev => prev + 1);
  };

  if (loading && page === 1) {
    return (
      <div className="movies-loading">
        <div className="spinner"></div>
        <p>Loading movies...</p>
      </div>
    );
  }

  return (
    <div className="movies-page">
      <div className="movies-header">
        <h1>All Movies</h1>
        <p>{movies.length} movies{hasMore ? '+' : ''}</p>
      </div>

      <div className="movies-grid">
        {movies.map(movie => (
          <MovieCard key={movie.id} movie={movie} />
        ))}
      </div>

      {hasMore && (
        <div className="movies-load-more">
          <button onClick={loadMore} disabled={loading} className="load-more-button">
            {loading ? 'Loading...' : 'Load More'}
          </button>
        </div>
      )}

      {!hasMore && movies.length > 0 && (
        <div className="movies-end">
          <p>You've reached the end!</p>
        </div>
      )}

      {!loading && movies.length === 0 && (
        <div className="movies-empty">
          <h2>No Movies Found</h2>
          <p>Start by scanning your movie directory</p>
        </div>
      )}
    </div>
  );
}

export default Movies;
