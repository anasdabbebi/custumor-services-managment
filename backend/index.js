const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
require('dotenv').config();
const connectDB = require('./config/database');

// Import routes
const clientsRoutes = require('./routes/clients');
const ticketsRoutes = require('./routes/tickets');
const invoicesRoutes = require('./routes/invoices');
const depositsRoutes = require('./routes/deposits');
const usersRoutes = require('./routes/users');
const catalogRoutes = require('./routes/catalog');

// Initialize Express app
const app = express();

// Connect to database
connectDB();

// CORS - autoriser Angular front
app.use(cors({
  origin: 'http://localhost:4200', // front Angular
  credentials: true
}));

// JSON body parser
app.use(bodyParser.json({ limit: '10mb', strict: true }));
app.use(bodyParser.urlencoded({ extended: true, limit: '10mb' }));

// Debug middleware to log incoming POST/PUT/PATCH requests
app.use((req, res, next) => {
  if (['POST', 'PUT', 'PATCH'].includes(req.method)) {
    console.log(`\n[${new Date().toISOString()}] ${req.method} ${req.path}`);
    console.log('Content-Type:', req.get('Content-Type'));
    const bodyPreview = req.body ? JSON.stringify(req.body).substring(0, 200) : '{}';
    console.log('Body Preview:', bodyPreview);
  }
  next();
});

// Error handler for JSON parsing errors
app.use((err, req, res, next) => {
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    console.error('JSON Parse Error:', err.message);
    return res.status(400).json({
      success: false,
      message: 'Invalid JSON in request body',
      error: err.message,
      errorType: 'JSONParseError'
    });
  }
  next(err);
});

// Routes
app.use('/api/clients', clientsRoutes);
app.use('/api/tickets', ticketsRoutes);
app.use('/api/invoices', invoicesRoutes);
app.use('/api/deposits', depositsRoutes);
app.use('/api/users', usersRoutes);
app.use('/api/catalog', catalogRoutes);

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({ status: 'OK', message: 'Server is running' });
});

// Root endpoint
app.get('/', (req, res) => {
  res.json({ 
    message: 'Customer Service Management API',
    version: '1.0.0',
    endpoints: {
      clients: '/api/clients',
      tickets: '/api/tickets',
      invoices: '/api/invoices',
      deposits: '/api/deposits',
      users: '/api/users',
      catalog: '/api/catalog/parts',
      health: '/api/health'
    }
  });
});

// Error handling middleware (500)
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ 
    message: 'Something went wrong!',
    error: process.env.NODE_ENV === 'development' ? err.message : {}
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({ message: 'Route not found' });
});

// Start server
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
  console.log(`API available at http://localhost:${PORT}/api`);
});

module.exports = app;

