import { useRef, useState, useEffect } from 'react';
import MovieCard from './MovieCard';
import '../styles/MovieRow.css';

function MovieRow({ title, movies, showProgress = false }) {
  const rowRef = useRef(null);
  const [showLeftArrow, setShowLeftArrow] = useState(false);
  const [showRightArrow, setShowRightArrow] = useState(true);

  const checkArrows = () => {
    if (rowRef.current) {
      const { scrollLeft, scrollWidth, clientWidth } = rowRef.current;
      setShowLeftArrow(scrollLeft > 0);
      setShowRightArrow(scrollLeft < scrollWidth - clientWidth - 10);
    }
  };

  useEffect(() => {
    checkArrows();
    window.addEventListener('resize', checkArrows);
    return () => window.removeEventListener('resize', checkArrows);
  }, [movies]);

  const scroll = (direction) => {
    if (rowRef.current) {
      const scrollAmount = rowRef.current.clientWidth * 0.8;
      const newScrollLeft = direction === 'left'
        ? rowRef.current.scrollLeft - scrollAmount
        : rowRef.current.scrollLeft + scrollAmount;

      rowRef.current.scrollTo({
        left: newScrollLeft,
        behavior: 'smooth'
      });

      setTimeout(checkArrows, 300);
    }
  };

  if (!movies || movies.length === 0) {
    return null;
  }

  return (
    <div className="movie-row">
      <h2 className="row-title">{title}</h2>
      
      <div className="row-container">
        {showLeftArrow && (
          <button 
            className="row-arrow row-arrow-left"
            onClick={() => scroll('left')}
          >
            ‹
          </button>
        )}

        <div 
          className="row-movies" 
          ref={rowRef}
          onScroll={checkArrows}
        >
          {movies.map((movie) => (
            <MovieCard key={movie.id} movie={movie} showProgress={showProgress} />
          ))}
        </div>

        {showRightArrow && (
          <button 
            className="row-arrow row-arrow-right"
            onClick={() => scroll('right')}
          >
            ›
          </button>
        )}
      </div>
    </div>
  );
}

export default MovieRow;
