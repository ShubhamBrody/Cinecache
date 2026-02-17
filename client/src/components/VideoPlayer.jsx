import { useRef, useState, useEffect } from 'react';
import { movieService, watchService } from '../services/api';
import '../styles/VideoPlayer.css';

function VideoPlayer({ movieId, onClose }) {
  const videoRef = useRef(null);
  const progressRef = useRef(null);
  const saveIntervalRef = useRef(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [isMuted, setIsMuted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showControls, setShowControls] = useState(true);
  const [buffered, setBuffered] = useState(0);
  const [progressLoaded, setProgressLoaded] = useState(false);

  let controlsTimeout;

  // Load saved progress on mount
  useEffect(() => {
    const loadProgress = async () => {
      try {
        const result = await watchService.getProgress(movieId);
        if (result.success && result.progress && videoRef.current) {
          const savedTime = result.progress.current_time;
          videoRef.current.currentTime = savedTime;
          setCurrentTime(savedTime);
        }
      } catch (error) {
        console.error('Error loading progress:', error);
      } finally {
        setProgressLoaded(true);
      }
    };

    loadProgress();
  }, [movieId]);

  // Save progress periodically and on unmount
  useEffect(() => {
    if (!progressLoaded) return;

    const saveProgress = async () => {
      try {
        if (videoRef.current && duration > 0) {
          await watchService.saveProgress(
            movieId,
            videoRef.current.currentTime,
            duration
          );
        }
      } catch (error) {
        console.error('Error saving progress:', error);
      }
    };

    // Save progress every 10 seconds
    saveIntervalRef.current = setInterval(saveProgress, 10000);

    // Save on unmount
    return () => {
      if (saveIntervalRef.current) {
        clearInterval(saveIntervalRef.current);
      }
      saveProgress();
    };
  }, [movieId, duration, progressLoaded]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const handleTimeUpdate = () => setCurrentTime(video.currentTime);
    const handleDurationChange = () => setDuration(video.duration);
    const handleProgress = () => {
      if (video.buffered.length > 0) {
        const bufferedEnd = video.buffered.end(video.buffered.length - 1);
        const percentage = (bufferedEnd / video.duration) * 100;
        setBuffered(percentage);
      }
    };

    video.addEventListener('timeupdate', handleTimeUpdate);
    video.addEventListener('durationchange', handleDurationChange);
    video.addEventListener('progress', handleProgress);

    return () => {
      video.removeEventListener('timeupdate', handleTimeUpdate);
      video.removeEventListener('durationchange', handleDurationChange);
      video.removeEventListener('progress', handleProgress);
    };
  }, []);

  const togglePlay = () => {
    const video = videoRef.current;
    if (video.paused) {
      video.play();
      setIsPlaying(true);
    } else {
      video.pause();
      setIsPlaying(false);
    }
  };

  const handleProgressClick = (e) => {
    const rect = progressRef.current.getBoundingClientRect();
    const percent = (e.clientX - rect.left) / rect.width;
    videoRef.current.currentTime = percent * duration;
  };

  const skip = (seconds) => {
    videoRef.current.currentTime += seconds;
  };

  const toggleMute = () => {
    const video = videoRef.current;
    video.muted = !video.muted;
    setIsMuted(video.muted);
  };

  const handleVolumeChange = (e) => {
    const newVolume = parseFloat(e.target.value);
    videoRef.current.volume = newVolume;
    setVolume(newVolume);
    setIsMuted(newVolume === 0);
  };

  const toggleFullscreen = () => {
    const player = videoRef.current.parentElement;
    if (!document.fullscreenElement) {
      player.requestFullscreen();
      setIsFullscreen(true);
    } else {
      document.exitFullscreen();
      setIsFullscreen(false);
    }
  };

  const formatTime = (seconds) => {
    if (isNaN(seconds)) return '0:00';
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const handleMouseMove = () => {
    setShowControls(true);
    clearTimeout(controlsTimeout);
    controlsTimeout = setTimeout(() => {
      if (isPlaying) {
        setShowControls(false);
      }
    }, 3000);
  };

  const handleKeyPress = (e) => {
    switch (e.key) {
      case ' ':
        e.preventDefault();
        togglePlay();
        break;
      case 'ArrowLeft':
        skip(-10);
        break;
      case 'ArrowRight':
        skip(10);
        break;
      case 'f':
        toggleFullscreen();
        break;
      case 'm':
        toggleMute();
        break;
      case 'Escape':
        if (onClose) onClose();
        break;
      default:
        break;
    }
  };

  useEffect(() => {
    window.addEventListener('keydown', handleKeyPress);
    return () => window.removeEventListener('keydown', handleKeyPress);
  }, [isPlaying]);

  const streamUrl = movieService.getStreamUrl(movieId);

  return (
    <div 
      className="video-player-container"
      onMouseMove={handleMouseMove}
      onMouseLeave={() => isPlaying && setShowControls(false)}
    >
      <video
        ref={videoRef}
        className="video-player"
        src={streamUrl}
        onClick={togglePlay}
      />

      <div className={`video-controls ${showControls ? 'visible' : ''}`}>
        {onClose && (
          <button className="close-button" onClick={onClose}>
            ✕
          </button>
        )}

        <div className="controls-top">
          <button className="back-button" onClick={onClose}>
            ← Back
          </button>
        </div>

        <div className="controls-bottom">
          <div 
            className="progress-bar-container" 
            ref={progressRef}
            onClick={handleProgressClick}
          >
            <div className="progress-bar-buffered" style={{ width: `${buffered}%` }}></div>
            <div 
              className="progress-bar-fill" 
              style={{ width: `${(currentTime / duration) * 100}%` }}
            ></div>
            <div 
              className="progress-bar-thumb"
              style={{ left: `${(currentTime / duration) * 100}%` }}
            ></div>
          </div>

          <div className="controls-buttons">
            <div className="controls-left">
              <button onClick={togglePlay} className="control-button">
                {isPlaying ? '⏸' : '▶'}
              </button>
              
              <button onClick={() => skip(-10)} className="control-button">
                ⏪ 10s
              </button>
              
              <button onClick={() => skip(10)} className="control-button">
                10s ⏩
              </button>

              <div className="volume-control">
                <button onClick={toggleMute} className="control-button">
                  {isMuted || volume === 0 ? '🔇' : volume < 0.5 ? '🔉' : '🔊'}
                </button>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.1"
                  value={isMuted ? 0 : volume}
                  onChange={handleVolumeChange}
                  className="volume-slider"
                />
              </div>

              <span className="time-display">
                {formatTime(currentTime)} / {formatTime(duration)}
              </span>
            </div>

            <div className="controls-right">
              <button onClick={toggleFullscreen} className="control-button">
                {isFullscreen ? '⛶' : '⛶'}
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="video-loading">
        <div className="spinner"></div>
      </div>
    </div>
  );
}

export default VideoPlayer;
