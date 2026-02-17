import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { movieService } from '../services/api';
import VideoPlayer from '../components/VideoPlayer';
import MovieCard from '../components/MovieCard';
import '../styles/MovieDetails.css';

function MovieDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [movie, setMovie] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showPlayer, setShowPlayer] = useState(false);
  const [franchiseMovies, setFranchiseMovies] = useState([]);
  const [loadingFranchise, setLoadingFranchise] = useState(false);
  const [franchiseStatus, setFranchiseStatus] = useState('unknown');
  const [detectingFranchise, setDetectingFranchise] = useState(false);

  useEffect(() => {
    loadMovie();
  }, [id]);

  const loadMovie = async () => {
    try {
      const response = await movieService.getMovieById(id);
      if (response.success) {
        setMovie(response.movie);
        // After loading movie, check franchise status
        if (response.movie.imdb_id) {
          await checkFranchiseStatus(response.movie.imdb_id);
        }
      }
    } catch (error) {
      console.error('Error loading movie:', error);
    } finally {
      setLoading(false);
    }
  };

  const checkFranchiseStatus = async (imdbId) => {
    try {
      const response = await movieService.getFranchiseStatus(imdbId);
      if (response.success) {
        setFranchiseStatus(response.status);
        
        // If status is 'true', load related movies immediately
        if (response.status === 'true') {
          await loadRelatedFranchiseMovies(imdbId);
        }
      }
    } catch (error) {
      console.error('Error checking franchise status:', error);
    }
  };

  const loadRelatedFranchiseMovies = async (imdbId) => {
    setLoadingFranchise(true);
    try {
      const response = await movieService.getRelatedFranchiseMovies(imdbId);
      if (response.success && response.movies.length > 0) {
        setFranchiseMovies(response.movies);
      }
    } catch (error) {
      console.error('Error loading franchise movies:', error);
    } finally {
      setLoadingFranchise(false);
    }
  };

  const handlePlayClick = async () => {
    // If franchise status is 'unknown', trigger detection before playing
    if (franchiseStatus === 'unknown' && movie.imdb_id) {
      setDetectingFranchise(true);
      try {
        console.log('🔍 Detecting franchise connections...');
        const response = await movieService.detectFranchise(movie.imdb_id);
        if (response.success) {
          setFranchiseStatus(response.status);
          
          // If franchise found, load related movies
          if (response.status === 'true' && response.relatedMovies.length > 0) {
            setFranchiseMovies(response.relatedMovies);
          }
        }
      } catch (error) {
        console.error('Error detecting franchise:', error);
      } finally {
        setDetectingFranchise(false);
      }
    }
    
    // Play the movie
    setShowPlayer(true);
  };

  if (loading) {
    return (
      <div className="movie-details-loading">
        <div className="spinner"></div>
      </div>
    );
  }

  if (!movie) {
    return (
      <div className="movie-details-error">
        <h2>Movie not found</h2>
        <button onClick={() => navigate('/')}>Go Home</button>
      </div>
    );
  }

  if (showPlayer) {
    return <VideoPlayer movieId={movie.id} onClose={() => setShowPlayer(false)} />;
  }

  const backdropUrl = movieService.getImageUrl(movie.backdrop_path, 'backdrop', 'original');
  const posterUrl = movieService.getImageUrl(movie.poster_path, 'poster', 'w500');

  return (
    <div className="movie-details">
      <div 
        className="details-backdrop"
        style={{ backgroundImage: backdropUrl ? `url(${backdropUrl})` : 'none' }}
      >
        <div className="details-overlay"></div>
      </div>

      <div className="details-content">
        <button className="back-button" onClick={() => navigate('/')}>
          ← Back
        </button>

        <div className="details-main">
          {posterUrl && (
            <div className="details-poster">
              <img src={posterUrl} alt={movie.title} />
            </div>
          )}

          <div className="details-info">
            <h1 className="details-title">{movie.title || movie.extracted_name}</h1>

            {movie.original_title && movie.original_title !== movie.title && (
              <p className="details-original-title">{movie.original_title}</p>
            )}

            <div className="details-meta">
              {(movie.imdb_rating || movie.vote_average) && (
                <span className="meta-item">
                  ⭐ {movie.imdb_rating || movie.vote_average.toFixed(1)}/10
                </span>
              )}
              {movie.rated && (
                <span className="meta-item rated-badge">
                  {movie.rated}
                </span>
              )}
              {movie.release_date && (
                <span className="meta-item">
                  📅 {new Date(movie.release_date).getFullYear()}
                </span>
              )}
              {movie.runtime && (
                <span className="meta-item">
                  ⏱ {movie.runtime} min
                </span>
              )}
              {movie.language && (
                <span className="meta-item">
                  🌐 {movie.language}
                </span>
              )}
            </div>

            {movie.genres && movie.genres.length > 0 && (
              <div className="details-genres">
                {movie.genres.map((genre, index) => (
                  <span key={index} className="genre-badge">
                    {genre.name || genre}
                  </span>
                ))}
              </div>
            )}

            {movie.overview && (
              <div className="details-overview">
                <h3>Overview</h3>
                <p>{movie.overview}</p>
              </div>
            )}

            {(movie.director || movie.writer || movie.actors) && (
              <div className="details-cast-crew">
                <h3>Cast & Crew</h3>
                <div className="cast-crew-grid">
                  {movie.director && (
                    <div className="cast-crew-item">
                      <span className="cast-crew-label">Director:</span>
                      <span className="cast-crew-value">{movie.director}</span>
                    </div>
                  )}
                  {movie.writer && (
                    <div className="cast-crew-item">
                      <span className="cast-crew-label">Writer:</span>
                      <span className="cast-crew-value">{movie.writer}</span>
                    </div>
                  )}
                  {movie.actors && (
                    <div className="cast-crew-item">
                      <span className="cast-crew-label">Actors:</span>
                      <span className="cast-crew-value">{movie.actors}</span>
                    </div>
                  )}
                </div>
              </div>
            )}

            {(movie.awards || movie.metascore || movie.imdb_votes || movie.box_office) && (
              <div className="details-awards-stats">
                <h3>Additional Info</h3>
                <div className="awards-stats-grid">
                  {movie.awards && (
                    <div className="awards-stats-item">
                      <span className="awards-stats-label">🏆 Awards:</span>
                      <span className="awards-stats-value">{movie.awards}</span>
                    </div>
                  )}
                  {movie.metascore && (
                    <div className="awards-stats-item">
                      <span className="awards-stats-label">📊 Metascore:</span>
                      <span className="awards-stats-value">{movie.metascore}/100</span>
                    </div>
                  )}
                  {movie.imdb_votes && (
                    <div className="awards-stats-item">
                      <span className="awards-stats-label">🗳️ IMDb Votes:</span>
                      <span className="awards-stats-value">{movie.imdb_votes}</span>
                    </div>
                  )}
                  {movie.box_office && (
                    <div className="awards-stats-item">
                      <span className="awards-stats-label">💰 Box Office:</span>
                      <span className="awards-stats-value">{movie.box_office}</span>
                    </div>
                  )}
                  {movie.country && (
                    <div className="awards-stats-item">
                      <span className="awards-stats-label">🌍 Country:</span>
                      <span className="awards-stats-value">{movie.country}</span>
                    </div>
                  )}
                </div>
              </div>
            )}

            <div className="details-buttons">
              <button 
                className="play-button" 
                onClick={handlePlayClick}
                disabled={detectingFranchise}
              >
                {detectingFranchise ? '🔍 Analyzing franchise...' : '▶ Play Movie'}
              </button>
              {franchiseStatus === 'unknown' && !detectingFranchise && (
                <span className="franchise-hint" style={{ fontSize: '0.8rem', color: '#888', marginLeft: '10px' }}>
                  (Will check for franchise on play)
                </span>
              )}
            </div>

            <div className="details-technical">
              <h3>Technical Details</h3>
              <div className="technical-grid">
                {movie.filename && (
                  <div className="technical-item">
                    <span className="technical-label">File:</span>
                    <span className="technical-value">{movie.filename}</span>
                  </div>
                )}
                {movie.file_size && (
                  <div className="technical-item">
                    <span className="technical-label">Size:</span>
                    <span className="technical-value">
                      {(movie.file_size / (1024 * 1024 * 1024)).toFixed(2)} GB
                    </span>
                  </div>
                )}
                {movie.resolution && (
                  <div className="technical-item">
                    <span className="technical-label">Resolution:</span>
                    <span className="technical-value">{movie.resolution}</span>
                  </div>
                )}
                {movie.video_codec && (
                  <div className="technical-item">
                    <span className="technical-label">Codec:</span>
                    <span className="technical-value">{movie.video_codec}</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Franchise/Collection Movies - NEW: Graph-based lazy loading */}
        {loadingFranchise && (
          <div className="franchise-section">
            <div className="spinner"></div>
          </div>
        )}
        {!loadingFranchise && franchiseMovies.length > 0 && (
          <div className="franchise-section">
            <h2 className="franchise-title">
              More from {franchiseMovies[0]?.franchise_name || movie.collection || 'this collection'}
            </h2>
            <div className="franchise-movies">
              {franchiseMovies.map((franchiseMovie) => (
                <MovieCard 
                  key={franchiseMovie.id} 
                  movie={franchiseMovie}
                  onClick={() => navigate(`/movie/${franchiseMovie.id}`)}
                />
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default MovieDetails;
