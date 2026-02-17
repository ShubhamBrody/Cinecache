import { Link } from 'react-router-dom';
import { movieService } from '../services/api';
import '../styles/MovieCard.css';

function MovieCard({ movie, showProgress = false }) {
  const imageUrl = movieService.getImageUrl(
    movie.poster_path || movie.backdrop_path, 
    'poster', 
    'w500'
  );

  const progressPercentage = movie.progress_percentage || 0;

  return (
    <Link to={`/movie/${movie.id}`} className="movie-card">
      <div className="movie-card-image">
        {imageUrl ? (
          <img src={imageUrl} alt={movie.title} loading="lazy" />
        ) : (
          <div className="movie-card-placeholder">
            <span>🎬</span>
            <p>{movie.title || movie.extracted_name}</p>
          </div>
        )}
        
        {showProgress && progressPercentage > 0 && (
          <div className="movie-card-progress">
            <div 
              className="movie-card-progress-bar" 
              style={{ width: `${progressPercentage}%` }}
            />
          </div>
        )}
      </div>
      
      <div className="movie-card-overlay">
        <div className="movie-card-info">
          <h3>{movie.title || movie.extracted_name}</h3>
          
          <div className="movie-card-meta">
            {(movie.imdb_rating || movie.vote_average) && (
              <div className="movie-card-rating">
                ⭐ {movie.imdb_rating || movie.vote_average.toFixed(1)}
              </div>
            )}
            
            {movie.rated && (
              <div className="movie-card-rated">
                {movie.rated}
              </div>
            )}
          </div>
          
          {movie.release_date && (
            <div className="movie-card-year">
              {new Date(movie.release_date).getFullYear()}
            </div>
          )}

          {movie.overview && (
            <p className="movie-card-description">
              {movie.overview.length > 120 
                ? movie.overview.substring(0, 120) + '...'
                : movie.overview
              }
            </p>
          )}

          <button className="movie-card-play">
            {showProgress && progressPercentage > 0 ? '▶ Continue' : '▶ Play'}
          </button>
        </div>
      </div>
    </Link>
  );
}

export default MovieCard;
