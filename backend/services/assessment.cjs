const crypto = require('node:crypto');

const DIFFICULTIES = ['easy', 'medium', 'hard'];
const normalize = s => String(s).trim().toLowerCase().replace(/\s+/g, ' ');
function parseQuestions(raw, count, difficulty = 'medium') {
    const match = String(raw).match(/\[[\s\S]*\]/);
    const parsed = JSON.parse(match ? match[0] : raw);
    if (!Array.isArray(parsed) || parsed.length !== count) throw new Error('AI returned an incorrect question count');
    const seen = new Set();
    return parsed.map(q => {
        if (!q || typeof q.text !== 'string' || !q.text.trim() || q.text.length > 1800 ||
            !Array.isArray(q.options) || q.options.length !== 4 ||
            q.options.some(o => typeof o !== 'string' || !o.trim() || o.length > 500) ||
            new Set(q.options.map(normalize)).size !== 4 ||
            !Number.isInteger(q.correctAnswer) || q.correctAnswer < 0 || q.correctAnswer > 3 ||
            typeof q.explanation !== 'string' || !q.explanation.trim() ||
            seen.has(normalize(q.text))) throw new Error('Invalid or duplicate AI question');
        seen.add(normalize(q.text));
        return { text: q.text.trim(), options: q.options.map(o => o.trim()), correctAnswer: q.correctAnswer,
            explanation: q.explanation.trim().slice(0, 1500), difficulty };
    });
}
function shuffled(list) {
    const result = [...list];
    for (let i = result.length - 1; i > 0; i--) {
        const j = crypto.randomInt(i + 1);
        [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
}
function randomizeQuestions(questions) {
    return shuffled(questions).map(q => {
        const order = shuffled(q.options.map((_, i) => i));
        return { _id: q._id, text: q.text, options: order.map(i => q.options[i]),
            correctAnswer: order.indexOf(q.correctAnswer), explanation: q.explanation || '', difficulty: q.difficulty || 'medium' };
    });
}
function publicQuestions(questions) {
    return questions.map(q => ({ _id: q._id, text: q.text, options: [...q.options], difficulty: q.difficulty }));
}
function grade(questions, answers) {
    if (!Array.isArray(answers) || answers.length !== questions.length || !questions.length) throw new Error('Answer each question exactly once');
    const byId = new Map();
    for (const a of answers) {
        if (!a || !Number.isInteger(a.selectedAnswer) || typeof a.questionId !== 'string' || byId.has(a.questionId)) throw new Error('Invalid or duplicate answer');
        byId.set(a.questionId, a.selectedAnswer);
    }
    const review = questions.map(q => {
        const selectedAnswer = byId.get(String(q._id));
        if (!Number.isInteger(selectedAnswer) || selectedAnswer < 0 || selectedAnswer >= q.options.length) throw new Error('Missing or invalid answer');
        return { questionId: q._id, text: q.text, options: [...q.options], correctAnswer: q.correctAnswer,
            selectedAnswer, isCorrect: q.correctAnswer === selectedAnswer, explanation: q.explanation || '' };
    });
    const correctAnswers = review.filter(q => q.isCorrect).length;
    return { correctAnswers, totalQuestions: questions.length, score: Math.round(100 * correctAnswers / questions.length), review };
}
function assessmentResult(initial, verification) {
    // Conservative prioritization: a score based on both stages, not a cheating prediction.
    const score = Math.min(initial.score, verification.score);
    const needsReview = verification.score < 70 || initial.score - verification.score >= 25;
    return { score, initialScore: initial.score, verificationScore: verification.score,
        needsReview, correctAnswers: initial.correctAnswers + verification.correctAnswers,
        totalQuestions: initial.totalQuestions + verification.totalQuestions };
}
module.exports = { DIFFICULTIES, parseQuestions, randomizeQuestions, publicQuestions, grade, assessmentResult };
