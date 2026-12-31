const mongoose = require('mongoose');
const ChatHistory = require('../models/ChatHistory.cjs');
const { startChatRetention } = require('../services/chatRetention.cjs');

const connectDB = async () => {
  try {
    const mongoURI = process.env.MONGODB_URI || 'mongodb://localhost:27017/edupath';

    await mongoose.connect(mongoURI);
    startChatRetention(ChatHistory);

    console.log('MongoDB Connected Successfully');
    console.log(`Database: ${mongoose.connection.name}`);
  } catch (error) {
    console.error('MongoDB Connection Error:', error.message);
    // Retry connection after 5 seconds
    setTimeout(connectDB, 5000);
  }
};

// Handle connection events
mongoose.connection.on('disconnected', () => {
  console.log('MongoDB Disconnected. Attempting to reconnect...');
});

mongoose.connection.on('error', (err) => {
  console.error('MongoDB Error:', err);
});

module.exports = connectDB;
