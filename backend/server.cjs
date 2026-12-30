// backend/server.cjs

const express = require('express');
const cors = require('cors');
require('dotenv').config();
const connectDB = require('./config/database.cjs');

// Import routes
const authRoutes = require('./routes/auth.cjs');
const studentRoutes = require('./routes/students.cjs');
const quizRoutes = require('./routes/quizzes.cjs');
const chatRoutes = require('./routes/chat.cjs');
const aiRoutes = require('./routes/ai.cjs');
const courseRoutes = require('./routes/courses.cjs');

const app = express();

// Require a private signing key before accepting requests.
if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 24) {
  throw new Error('Configure JWT_SECRET with at least 24 characters in backend/.env');
}
connectDB();

// Middleware
app.use(cors());
app.use(express.json());

// Request logging middleware
app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} - ${req.method} ${req.path}`);
  next();
});

// Health check route
app.get('/', (req, res) => {
  res.json({
    message: 'EduPath Backend is running successfully',
    version: '2.1.0',
    features: ['course-tracker','learning-activity','written-assessment','speech-status'],
    database: 'MongoDB'
  });
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/students', studentRoutes);
app.use('/api/quizzes', quizRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/courses', courseRoutes);

// Fallback chat endpoint (kept for backwards compatibility)
app.post('/api/chat-fallback', (req, res) => {
  // Redirect to new chat fallback route
  req.url = '/api/chat/fallback';
  chatRoutes(req, res);
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

// Global error handler
app.use((err, req, res, next) => {
  console.error('Global error handler:', err);

  res.status(err.status || 500).json({
    error: err.message || 'Internal server error',
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack })
  });
});

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`🚀 Backend running on http://localhost:${PORT}`);
  console.log(`📝 Environment: ${process.env.NODE_ENV || 'development'}`);
});
