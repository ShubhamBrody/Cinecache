import { useState, useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { movieService } from '../services/api';
import MovieCard from '../components/MovieCard';
import '../styles/Search.css';

function Search() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const query = searchParams.get('q') || '';
  const [searchInput, setSearchInput] = useState(query);
  const [movies, setMovies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [genres, setGenres] = useState([]);
  const [filters, setFilters] = useState({
    genre: '',
    minRating: '',
    year: '',
    rated: ''
  });

  useEffect(() => {
    loadGenres();
  }, []);

  useEffect(() => {
    setSearchInput(query);
  }, [query]);

  useEffect(() => {
    searchMovies();
  }, [query, filters]);

  const loadGenres = async () => {
    try {
      const response = await movieService.getAllGenres();
      if (response.success) {
        setGenres(response.genres);
      }
    } catch (error) {
      console.error('Error loading genres:', error);
    }
  };

  const searchMovies = async () => {
    setLoading(true);
    try {
      const response = await movieService.searchMovies(query, filters);
      if (response.success) {
        setMovies(response.movies);
      }
    } catch (error) {
      console.error('Error searching movies:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleFilterChange = (key, value) => {
    setFilters(prev => ({
      ...prev,
      [key]: value
    }));
  };

  const clearFilters = () => {
    setFilters({
      genre: '',
      minRating: '',
      year: '',
      rated: ''
    });
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    const trimmedInput = searchInput.trim();
    if (trimmedInput !== query) {
      navigate(`/search?q=${encodeURIComponent(trimmedInput)}`);
    }
  };

  const handleSearchInputChange = (e) => {
    setSearchInput(e.target.value);
  };

  if (loading) {
    return (
      <div className="search-loading">
        <div className="spinner"></div>
        <p>Searching...</p>
      </div>
    );
  }

  return (
    <div className="search-page">
      <div className="search-header">
        <h1>{query ? `Search Results for "${query}"` : 'Browse Movies'}</h1>
        <p>{movies.length} movie{movies.length !== 1 ? 's' : ''} found</p>
      </div>

      <div className="search-input-section">
        <form onSubmit={handleSearchSubmit}>
          <input
            type="text"
            className="search-input-field"
            value={searchInput}
            onChange={handleSearchInputChange}
            placeholder="Search by title, director, genre..."
          />
          <button type="submit" className="search-submit-button">
            Search
          </button>
        </form>
      </div>

      <div className="search-filters">
        <h3>Filters</h3>
        <div className="filter-controls">
          <div className="filter-group">
            <label>Genre:</label>
            <select 
              value={filters.genre} 
              onChange={(e) => handleFilterChange('genre', e.target.value)}
            >
              <option value="">All Genres</option>
              {genres.map(genre => (
                <option key={genre} value={genre}>{genre}</option>
              ))}
            </select>
          </div>

          <div className="filter-group">
            <label>Min Rating:</label>
            <input 
              type="number" 
              min="0" 
              max="10" 
              step="0.1"
              value={filters.minRating}
              onChange={(e) => handleFilterChange('minRating', e.target.value)}
              placeholder="0-10"
            />
          </div>

          <div className="filter-group">
            <label>Year:</label>
            <input 
              type="number" 
              min="1900" 
              max={new Date().getFullYear()}
              value={filters.year}
              onChange={(e) => handleFilterChange('year', e.target.value)}
              placeholder="e.g., 2020"
            />
          </div>

          <div className="filter-group">
            <label>Rating:</label>
            <select 
              value={filters.rated} 
              onChange={(e) => handleFilterChange('rated', e.target.value)}
            >
              <option value="">All Ratings</option>
              <option value="G">G</option>
              <option value="PG">PG</option>
              <option value="PG-13">PG-13</option>
              <option value="R">R</option>
              <option value="NC-17">NC-17</option>
            </select>
          </div>

          <button className="clear-filters-button" onClick={clearFilters}>
            Clear Filters
          </button>
        </div>
      </div>

      {movies.length > 0 ? (
        <div className="search-results">
          {movies.map(movie => (
            <MovieCard key={movie.id} movie={movie} />
          ))}
        </div>
      ) : (
        <div className="search-empty">
          <h2>No movies found</h2>
          <p>Try a different search term or adjust your filters</p>
        </div>
      )}
    </div>
  );
}

export default Search;
