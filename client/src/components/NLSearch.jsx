import { useState } from 'react';
import { movieService } from '../services/api';
import MovieCard from './MovieCard';
import '../styles/NLSearch.css';

function NLSearch() {
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState([]);
  const [explanation, setExplanation] = useState('');
  const [showResults, setShowResults] = useState(false);

  const handleSearch = async (e) => {
    e.preventDefault();
    
    if (!query.trim()) return;

    setLoading(true);
    setShowResults(true);

    try {
      const response = await movieService.nlSearch(query);
      
      if (response.success) {
        setResults(response.movies || []);
        setExplanation(response.explanation || '');
      }
    } catch (error) {
      console.error('NL Search error:', error);
      setExplanation('Search failed. Please try again.');
      setResults([]);
    } finally {
      setLoading(false);
    }
  };

  const quickSearches = [
    'Show me action movies from the 90s',
    'Find something like Inception',
    'I want to watch something funny',
    'Thrillers with high ratings',
    'Movies for a relaxed mood',
    'Recent sci-fi movies'
  ];

  const handleQuickSearch = (searchQuery) => {
    setQuery(searchQuery);
    setShowResults(true);
    setLoading(true);
    
    movieService.nlSearch(searchQuery)
      .then(response => {
        if (response.success) {
          setResults(response.movies || []);
          setExplanation(response.explanation || '');
        }
      })
      .catch(error => {
        console.error('NL Search error:', error);
        setExplanation('Search failed. Please try again.');
        setResults([]);
      })
      .finally(() => setLoading(false));
  };

  return (
    <div className="nl-search-container">
      <div className="nl-search-header">
        <h1>🤖 AI-Powered Search</h1>
        <p>Ask me anything about movies in natural language</p>
      </div>

      <form onSubmit={handleSearch} className="nl-search-form">
        <div className="nl-search-input-wrapper">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="e.g., Show me scary movies from 2020 with good ratings..."
            className="nl-search-input"
          />
          <button type="submit" className="nl-search-button" disabled={loading}>
            {loading ? '🔍 Searching...' : '🔍 Search'}
          </button>
        </div>
      </form>

      {!showResults && (
        <div className="quick-searches">
          <h3>Try these:</h3>
          <div className="quick-search-buttons">
            {quickSearches.map((search, index) => (
              <button
                key={index}
                onClick={() => handleQuickSearch(search)}
                className="quick-search-btn"
              >
                {search}
              </button>
            ))}
          </div>
        </div>
      )}

      {showResults && (
        <div className="nl-search-results">
          {explanation && (
            <div className="search-explanation">
              <span className="explanation-icon">💡</span>
              <span>{explanation}</span>
            </div>
          )}

          {loading ? (
            <div className="nl-loading">
              <div className="spinner"></div>
              <p>Searching with AI...</p>
            </div>
          ) : results.length > 0 ? (
            <>
              <div className="results-header">
                <h2>{results.length} movies found</h2>
                <button 
                  onClick={() => setShowResults(false)} 
                  className="new-search-btn"
                >
                  New Search
                </button>
              </div>
              <div className="nl-results-grid">
                {results.map(movie => (
                  <MovieCard key={movie.id} movie={movie} />
                ))}
              </div>
            </>
          ) : (
            <div className="no-results">
              <h2>No movies found</h2>
              <p>Try a different query or check your movie library</p>
              <button 
                onClick={() => setShowResults(false)} 
                className="new-search-btn"
              >
                New Search
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default NLSearch;
