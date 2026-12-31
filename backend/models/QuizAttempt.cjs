const mongoose = require('mongoose');

const answerSchema = new mongoose.Schema({
    questionId: {
        type: mongoose.Schema.Types.ObjectId,
        required: true
    },
    selectedAnswer: {
        type: Number,
        required: true
    },
    confidence: { type: String, enum: ['guess','unsure','sure'] },
    isCorrect: {
        type: Boolean,
        required: true
    }
}, { _id: false });

const quizAttemptSchema = new mongoose.Schema({
    studentId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    quizId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Quiz',
        required: true
    },
    courseId: { type: mongoose.Schema.Types.ObjectId, ref: 'Course' },
    lessonId: mongoose.Schema.Types.ObjectId,
    topic: {
        type: String,
        required: true
    },
    score: {
        type: Number,
        required: true,
        min: 0,
        max: 100
    },
    totalQuestions: {
        type: Number,
        required: true
    },
    answers: [answerSchema],
    assessmentSessionId: { type: mongoose.Schema.Types.ObjectId, ref: 'AssessmentSession' },
    initialScore: Number,
    verificationScore: Number,
    writtenScore: Number,
    writtenReview: mongoose.Schema.Types.Mixed,
    confidenceProfile: mongoose.Schema.Types.Mixed,
    evidenceMethod: String,
    scoreMethod: String,
    verificationStatus: { type: String, enum: ['verified', 'legacy'] },
    needsReview: Boolean,
    verificationAnswers: [answerSchema],
    initialReview: mongoose.Schema.Types.Mixed,
    verificationReview: mongoose.Schema.Types.Mixed,
    completedAt: {
        type: Date,
        default: Date.now
    }
}, {
    timestamps: true
});

// Index for faster queries
quizAttemptSchema.index({ studentId: 1, completedAt: -1 });
quizAttemptSchema.index({ quizId: 1 });
quizAttemptSchema.index({ assessmentSessionId: 1 }, { unique: true, sparse: true });
quizAttemptSchema.index({ topic: 1 });

const QuizAttempt = mongoose.model('QuizAttempt', quizAttemptSchema);

module.exports = QuizAttempt;
