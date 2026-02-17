const express = require('express');
const cors = require('cors');
const config = require('./config/config');

const app = express();

// Middleware
app.use(cors({
  origin: config.clientUrl,
  credentials: true
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Request logging
app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} - ${req.method} ${req.path}`);
  next();
});

// Routes
app.use('/api/movies', require('./routes/movies'));
app.use('/api/scan', require('./routes/scan'));
app.use('/api/stream', require('./routes/stream'));
app.use('/api/watch', require('./routes/watch'));

// Health check
app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    message: 'CineCache API is running',
    timestamp: new Date().toISOString()
  });
});

// Root endpoint
app.get('/', (req, res) => {
  res.json({
    name: 'CineCache API',
    version: '1.0.0',
    endpoints: {
      health: '/api/health',
      movies: '/api/movies',
      featured: '/api/movies/featured',
      search: '/api/movies/search?q=query',
      genre: '/api/movies/genre/:genre',
      scan: 'POST /api/scan/scan',
      stream: '/api/stream/:id'
    }
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    error: 'Endpoint not found'
  });
});

// Error handler
app.use((err, req, res, next) => {
  console.error('Server error:', err);
  res.status(500).json({
    success: false,
    error: err.message || 'Internal server error'
  });
});

// Start server
const PORT = config.port;
app.listen(PORT, () => {
  console.log(`
  ╔═══════════════════════════════════════╗
  ║         CineCache Server              ║
  ╠═══════════════════════════════════════╣
  ║  Port: ${PORT}                         ║
  ║  Environment: ${config.nodeEnv}          ║
  ║  Movies Path: ${config.moviesPath}
  ╚═══════════════════════════════════════╝
  `);
  console.log(`Server running at http://localhost:${PORT}`);
  console.log(`API documentation at http://localhost:${PORT}`);
});

module.exports = app;
