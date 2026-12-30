const mongoose = require('mongoose');
const q = new mongoose.Schema({
    text: { type: String, required: true },
    options: [String],
    correctAnswer: Number,
    explanation: String,
    difficulty: String
});
const schema = new mongoose.Schema({
    studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    quizId: { type: mongoose.Schema.Types.ObjectId, ref: 'Quiz', required: true },
    courseId: { type: mongoose.Schema.Types.ObjectId, ref: 'Course' },
    lessonId: mongoose.Schema.Types.ObjectId,
    topic: String,
    title: String,
    difficulty: String,
    stage: { type: String, enum: ['initial', 'verification', 'completed'], default: 'initial' },
    requiresWritten: { type: Boolean, default: false },
    writtenPrompts: [{ kind: String, text: String, criteria: [String] }],
    writtenResult: mongoose.Schema.Types.Mixed,
    initialQuestions: [q],
    followupQuestions: [q],
    initialAnswers: { type: mongoose.Schema.Types.Mixed, default: null },
    verificationAnswers: { type: mongoose.Schema.Types.Mixed, default: null },
    expiresAt: { type: Date, required: true }
}, { timestamps: true });
schema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
module.exports = mongoose.model('AssessmentSession', schema);
