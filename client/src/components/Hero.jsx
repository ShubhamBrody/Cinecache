import { useState, useEffect } from 'react';
import { movieService } from '../services/api';
import '../styles/Hero.css';

function Hero() {
  const [featured, setFeatured] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadFeatured();
  }, []);

  const loadFeatured = async () => {
    try {
      const response = await movieService.getFeaturedMovie();
      if (response.success) {
        setFeatured(response.movie);
      }
    } catch (error) {
      console.error('Error loading featured movie:', error);
    } finally {
      setLoading(false);
    }
  };

  const handlePlay = () => {
    if (featured) {
      window.location.href = `/movie/${featured.id}`;
    }
  };

  if (loading) {
    return <div className="hero hero-loading"></div>;
  }

  if (!featured) {
    return (
      <div className="hero hero-no-content">
        <div className="hero-overlay"></div>
        <div className="hero-content">
          <h1 className="hero-title">Welcome to CineCache</h1>
          <p className="hero-description">
            Your personal movie streaming library. Run a scan to add your movies.
          </p>
        </div>
      </div>
    );
  }

  const backdropUrl = movieService.getImageUrl(featured.backdrop_path, 'backdrop', 'original');
  const posterUrl = movieService.getImageUrl(featured.poster_path, 'poster', 'w500');

  return (
    <div 
      className={`hero ${!backdropUrl ? 'hero-no-backdrop' : ''}`}
      style={{
        backgroundImage: backdropUrl 
          ? `url(${backdropUrl})` 
          : posterUrl 
          ? `url(${posterUrl})` 
          : 'linear-gradient(to bottom, #0f0f0f, #000000)'
      }}
    >
      <div className="hero-overlay"></div>
      <div className="hero-content">
        <h1 className="hero-title">{featured.title || featured.extracted_name}</h1>
        
        <div className="hero-meta">
          {(featured.imdb_rating || featured.vote_average) && (
            <span className="hero-rating">
              ⭐ {featured.imdb_rating || featured.vote_average.toFixed(1)}
            </span>
          )}
          {featured.rated && (
            <span className="hero-rated">{featured.rated}</span>
          )}
          {featured.release_date && (
            <span className="hero-year">{new Date(featured.release_date).getFullYear()}</span>
          )}
          {featured.runtime && (
            <span className="hero-runtime">{featured.runtime} min</span>
          )}
        </div>

        {featured.overview && (
          <p className="hero-description">
            {featured.overview.length > 200 
              ? featured.overview.substring(0, 200) + '...'
              : featured.overview
            }
          </p>
        )}

        <div className="hero-buttons">
          <button className="hero-button play-button" onClick={handlePlay}>
            ▶ Play
          </button>
          <button className="hero-button info-button" onClick={handlePlay}>
            ℹ More Info
          </button>
        </div>

        {featured.genres && featured.genres.length > 0 && (
          <div className="hero-genres">
            {featured.genres.map((genre, index) => (
              <span key={index} className="genre-tag">{genre.name || genre}</span>
            ))}
          </div>
        )}
      </div>

      <div className="hero-fade-bottom"></div>
    </div>
  );
}

export default Hero;
