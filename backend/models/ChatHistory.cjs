const mongoose = require('mongoose');
const { CHAT_RETENTION_SECONDS, recentMessages } = require('../services/chatRetention.cjs');

const messageSchema = new mongoose.Schema({
    role: {
        type: String,
        enum: ['user', 'assistant'],
        required: true
    },
    content: {
        type: String,
        required: true
    },
    language: {
        type: String,
        enum: ['en', 'hi', 'te'],
        default: 'en'
    },
    timestamp: {
        type: Date,
        default: Date.now
    }
}, { _id: true });

const chatHistorySchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
        unique: true
    },
    messages: [messageSchema]
}, {
    timestamps: true
});

// MongoDB removes whole conversations after 24 hours of inactivity,
// even when the backend is asleep. Active histories are pruned per message.
chatHistorySchema.index({ updatedAt: 1 }, {
    name: 'chat_history_expire_after_24h',
    expireAfterSeconds: CHAT_RETENTION_SECONDS
});

chatHistorySchema.pre('save', function () {
    if (this.messages) this.messages = recentMessages(this.messages);
});

const ChatHistory = mongoose.model('ChatHistory', chatHistorySchema);

module.exports = ChatHistory;
