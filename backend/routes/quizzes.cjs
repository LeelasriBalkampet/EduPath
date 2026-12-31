const express = require('express');
const mongoose = require('mongoose');
const Quiz = require('../models/Quiz.cjs');
const QuizAttempt = require('../models/QuizAttempt.cjs');
const AssessmentSession = require('../models/AssessmentSession.cjs');
const User = require('../models/User.cjs');
const Course = require('../models/Course.cjs');
const CourseProgress = require('../models/CourseProgress.cjs');
const { authenticate, requireRole } = require('../middleware/auth.cjs');
const { validationRules, validate } = require('../middleware/validation.cjs');
const { generateContent, generateQuizQuestions, getLearningPlan } = require('../services/aiService.cjs');
const { DIFFICULTIES, randomizeQuestions, publicQuestions, grade, assessmentResult } = require('../services/assessment.cjs');

const written = require('../services/writtenAssessment.cjs');
const router = express.Router();
const student = [authenticate, requireRole('student')];
const admin = [authenticate, requireRole('admin')];
const {METHOD,SUMMARY_FIELDS,projectAttempt,summarizeTopic,weightedScore}=require('../services/learningScore.cjs');
const validId = id => mongoose.isValidObjectId(id);
const pendingAI = new Set();
const lastAI = new Map();
async function aiGuard(userId, fn) {
    const key = String(userId);
    const now = Date.now();
    for (const [id, time] of lastAI) if (now - time > 60000) lastAI.delete(id);
    if (pendingAI.has(key) || now - (lastAI.get(key) || 0) < 3000) {
        const error = new Error('Please wait a few seconds before requesting another AI assessment.'); error.status = 429; throw error;
    }
    pendingAI.add(key); lastAI.set(key, now);
    try { return await fn(); } finally { pendingAI.delete(key); }
}
function studentQuiz(quiz) {
    return { _id: quiz._id, title: quiz.title, topic: quiz.topic, difficulty: quiz.difficulty,
        source: quiz.source || 'admin', questions: publicQuestions(quiz.questions) };
}
function sessionView(s) {
    return { id: s._id, quizId: s.quizId, courseId: s.courseId, lessonId: s.lessonId, title: s.title, topic: s.topic, stage: s.stage,
        questions: publicQuestions(s.stage === 'initial' ? s.initialQuestions : s.followupQuestions), requiresWritten: !!s.requiresWritten, writtenPrompts: s.stage === 'verification' ? (s.writtenPrompts || []).map(q=>({_id:q._id,kind:q.kind,text:q.text})) : [] };
}
async function startSession(quiz, userId) {
    return AssessmentSession.create({ studentId: userId, quizId: quiz._id, title: quiz.title, topic: quiz.topic,
        difficulty: quiz.difficulty, requiresWritten: true, courseId: quiz.courseId, lessonId: quiz.lessonId, initialQuestions: randomizeQuestions(quiz.questions),
        expiresAt: new Date(Date.now() + 24 * 3600000) });
}
async function ownedSession(req, res) {
    if (!validId(req.params.id)) { res.status(400).json({ error: 'Invalid assessment ID' }); return null; }
    const s = await AssessmentSession.findOne({ _id: req.params.id, studentId: req.user._id, expiresAt: { $gt: new Date() } });
    if (!s) res.status(404).json({ error: 'Assessment not found or expired. Start a new quiz.' });
    return s;
}
function reportError(res, err, message) {
    console.error(message, err.message);
    res.status(err.status || 500).json({ error: err.status ? err.message : message });
}

// No pre-submission answer keys or explanations are returned to students.
router.get('/', authenticate, async (req, res) => {
    try {
        const filter = {};
        if (typeof req.query.topic === 'string') filter.topic = req.query.topic;
        if (DIFFICULTIES.includes(req.query.difficulty)) filter.difficulty = req.query.difficulty;
        if (req.user.role !== 'admin') { filter.source = { $ne: 'ai' }; filter.retired = { $ne: true }; }
        const quizzes = await Quiz.find(filter).populate('createdBy', 'name').sort({ createdAt: -1 });
        res.json({ count: quizzes.length, quizzes: req.user.role === 'admin' ? quizzes : quizzes.map(studentQuiz) });
    } catch (err) { reportError(res, err, 'Failed to fetch quizzes'); }
});

router.post('/course/:courseId/:lessonId', ...student, async (req,res) => {
    try {
        const {courseId, lessonId}=req.params;
        if (!validId(courseId)||!validId(lessonId)) return res.status(400).json({error:'Invalid course or lesson'});
        const c=await Course.findOne({_id:courseId,$or:[{published:true},{createdBy:req.user._id}]});
        const l=c?.lessons.id(lessonId);
        if(!l) return res.status(404).json({error:'Lesson not available'});
        if(!await CourseProgress.exists({studentId:req.user._id,courseId})) return res.status(409).json({error:'Enroll before practicing'});
        const difficulty={beginner:'easy',intermediate:'medium',advanced:'hard'}[c.level]||'medium';
        const topic=(c.topic+' — '+l.title).slice(0,180);
        const questions=await aiGuard(req.user._id,()=>generateQuizQuestions(topic,difficulty,5,[{lesson:l.objective,material:l.explanation,language:c.language}]));
        const quiz=await Quiz.create({title:l.title+' — lesson practice',topic,difficulty,questions,source:'ai',createdBy:req.user._id,courseId:c._id,lessonId:l._id});
        const session=await startSession(quiz,req.user._id);
        res.status(201).json({session:sessionView(session)});
    } catch(err){reportError(res,err,'Lesson assessment generation failed. Please retry.');}
});

router.post('/generate', ...student, async (req, res) => {
    const topic = typeof req.body.topic === 'string' ? req.body.topic.trim() : '';
    const difficulty = req.body.difficulty || 'medium';
    const count = {easy:5,medium:8,hard:10}[difficulty];
    if (!topic || topic.length > 100 || !DIFFICULTIES.includes(difficulty)) {
        return res.status(400).json({ error: 'Choose a valid topic and difficulty.' });
    }
    try {
        const questions = await aiGuard(req.user._id, async () => {
            try { return await generateQuizQuestions(topic, difficulty, count); }
            catch (err) { console.warn('Quiz generation did not return a complete validated set:', err.name); const e = new Error('Could not generate a complete assessment. Check AI provider availability or quota, then retry. No incomplete quiz was saved.'); e.status = 503; throw e; }
        });
        const quiz = await Quiz.create({ title: topic + ' — AI assessment', topic, difficulty, questions, source: 'ai', createdBy: req.user._id });
        const session = await startSession(quiz, req.user._id);
        res.status(201).json({ session: sessionView(session) });
    } catch (err) { reportError(res, err, 'Failed to generate quiz'); }
});

// Admin may generate/edit a shared question bank from a reviewable AI draft.
router.post('/draft', ...admin, async (req, res) => {
    const topic = typeof req.body.topic === 'string' ? req.body.topic.trim() : '';
    const difficulty = req.body.difficulty || 'medium';
    if (!topic || topic.length > 100 || !DIFFICULTIES.includes(difficulty)) return res.status(400).json({ error: 'Choose a valid topic and difficulty.' });
    try {
        const questions = await aiGuard(req.user._id, () => generateQuizQuestions(topic, difficulty, 5));
        res.json({ questions });
    } catch (err) { reportError(res, err, 'AI draft unavailable. Try again or add questions manually.'); }
});

router.get('/attempts/:studentId', authenticate, async (req, res) => {
    try {
        if (!validId(req.params.studentId)) return res.status(400).json({ error: 'Invalid student ID' });
        if (String(req.user._id) !== req.params.studentId && req.user.role !== 'admin') return res.status(403).json({ error: 'Access denied' });
        const attempts = await QuizAttempt.find({ studentId: req.params.studentId }).populate('quizId', 'title topic difficulty source').sort({ completedAt: -1 });
        res.json({ count: attempts.length, attempts: attempts.map(a=>projectAttempt(typeof a.toObject==='function'?a.toObject():a)) });
    } catch (err) { reportError(res, err, 'Failed to fetch quiz attempts'); }
});

router.get('/:id', authenticate, validationRules.objectId, validate, async (req, res) => {
    try {
        const quiz = await Quiz.findById(req.params.id);
        if (!quiz || (req.user.role !== 'admin' && (quiz.retired || (quiz.source === 'ai' && String(quiz.createdBy) !== String(req.user._id))))) return res.status(404).json({ error: 'Quiz not found' });
        res.json({ quiz: req.user.role === 'admin' ? quiz : studentQuiz(quiz) });
    } catch (err) { reportError(res, err, 'Failed to fetch quiz'); }
});

router.post('/', ...admin, validationRules.createQuiz, validate, async (req, res) => {
    try {
        const { title, topic, difficulty, questions } = req.body;
        const quiz = await Quiz.create({ title, topic, difficulty, questions, createdBy: req.user._id, source: 'admin' });
        res.status(201).json({ message: 'Quiz created', quiz });
    } catch (err) { reportError(res, err, 'Failed to create quiz'); }
});
router.put('/:id', ...admin, validationRules.objectId, validate, async (req, res) => {
    try {
        const quiz = await Quiz.findById(req.params.id);
        if (!quiz) return res.status(404).json({ error: 'Quiz not found' });
        if (quiz.source === 'ai') return res.status(409).json({ error: 'Generated assessments are historical records. Retire instead of editing.' });
        for (const field of ['title','topic','difficulty','questions']) if (req.body[field] !== undefined) quiz[field] = req.body[field];
        await quiz.save();
        res.json({ message: 'Quiz updated', quiz });
    } catch (err) { reportError(res, err, 'Failed to update quiz'); }
});
router.delete('/:id', ...admin, validationRules.objectId, validate, async (req, res) => {
    try {
        // Retire rather than destroy attempts/learning plans that reference this quiz.
        const quiz = await Quiz.findByIdAndUpdate(req.params.id, { retired: true }, { new: true });
        if (!quiz) return res.status(404).json({ error: 'Quiz not found' });
        res.json({ message: 'Quiz retired; historical results preserved' });
    } catch (err) { reportError(res, err, 'Failed to retire quiz'); }
});
router.post('/:id/start', ...student, validationRules.objectId, validate, async (req, res) => {
    try {
        const quiz = await Quiz.findById(req.params.id);
        if (!quiz || quiz.retired || quiz.source === 'ai') return res.status(404).json({ error: 'Quiz not available' });
        const session = await startSession(quiz, req.user._id);
        res.status(201).json({ session: sessionView(session) });
    } catch (err) { reportError(res, err, 'Failed to start quiz'); }
});

// Stage one: grade server-side, generate follow-up without releasing answers.
router.post('/session/:id/initial', ...student, async (req, res) => {
    try {
        const s = await ownedSession(req, res);
        if (!s) return;
        if (s.stage === 'verification') return res.json({ session: sessionView(s) });
        if (s.stage !== 'initial') return res.status(409).json({ error: 'Assessment already completed' });
        let initial;
        try { initial = grade(s.initialQuestions, req.body.answers); if(s.requiresWritten)written.validConfidence(req.body.answers); } catch (err) { return res.status(400).json({ error: err.message }); }
        const prior = initial.review.slice(0, 10).map(q => ({ question: q.text, correct: q.isCorrect }));
        const next = await aiGuard(req.user._id, async () => {
            try {
                const generated = await generateQuizQuestions(s.topic, s.difficulty, 3, prior);
                const old = new Set(s.initialQuestions.map(q => q.text.trim().toLowerCase()));
                if (generated.some(q => old.has(q.text.trim().toLowerCase()))) throw new Error('Repeated question');
                const prompts = s.requiresWritten ? await written.generateWrittenPrompts(s.topic,initial.review,generateContent) : [];
                return {questions:generated,prompts};
            } catch { const e = new Error('AI follow-up unavailable. Retry; no mastery score has been recorded.'); e.status = 503; throw e; }
        });
        const updated = await AssessmentSession.findOneAndUpdate({ _id: s._id, stage: 'initial' }, {
            $set: { stage: 'verification', initialAnswers: req.body.answers, followupQuestions: randomizeQuestions(next.questions).map(q => ({ ...q, _id: new mongoose.Types.ObjectId() })), writtenPrompts: next.prompts.map(q=>({...q,_id:new mongoose.Types.ObjectId()})) }
        }, { new: true });
        if (!updated) return res.status(409).json({ error: 'Assessment changed. Retry submission.' });
        res.json({ session: sessionView(updated) });
    } catch (err) { reportError(res, err, 'Failed to generate follow-up'); }
});

// Unverified practice is available when AI is offline, but is not counted as mastery.
router.post('/session/:id/practice', ...student, async (req, res) => {
    try {
        const s = await ownedSession(req, res); if (!s) return;
        if (s.stage !== 'initial') return res.status(409).json({ error: 'Follow-up already started' });
        let initial; try { initial = grade(s.initialQuestions, req.body.answers); } catch (err) { return res.status(400).json({ error: err.message }); }
        const removed = await AssessmentSession.findOneAndDelete({ _id: s._id, stage: 'initial' });
        if (!removed) return res.status(409).json({ error: 'Assessment changed' });
        res.json({ result: { ...initial, initialScore: initial.score, practiceOnly: true, initialReview: initial.review } });
    } catch (err) { reportError(res, err, 'Failed to complete practice'); }
});

async function syncTopic(studentId, topic) {
    // Rebuild the topic from persisted attempts; no double increment on resubmission.
    const attempts = await QuizAttempt.find({ studentId }).select(SUMMARY_FIELDS).sort({ completedAt: -1 }).lean();
    const topicScore = summarizeTopic(topic, attempts.filter(a=>String(a.topic).trim().toLowerCase()===topic.trim().toLowerCase()));
    const student = await User.findById(studentId);
    if (!student) throw new Error('Student profile not found');
    const old = student.topicScores.find(t => t.topic.trim().toLowerCase() === topic.trim().toLowerCase());
    if (old) Object.assign(old, topicScore); else student.topicScores.push(topicScore);
    // The assessment-derived topic score must be saved even if a resource
    // provider is temporarily unavailable. Resource suggestions are optional.
    await student.save();
    if (topicScore.strength !== 'strong') {
        try {
            const resources = await getLearningPlan([topic]);
            let added = false;
            for (const resource of resources) {
                if (!student.suggestedResources.some(r => r.topic === topic && r.url === resource.url)) {
                    student.suggestedResources.push(resource);
                    added = true;
                }
            }
            if (added) await student.save();
        } catch (error) {
            console.warn('Topic resource recommendation unavailable:', error.name);
        }
    }
    return topicScore;
}
router.post('/session/:id/finish', ...student, async (req, res) => {
    try {
        let s = await ownedSession(req, res); if (!s) return;
        if (s.stage === 'initial') return res.status(409).json({ error: 'Complete the first stage before verification.' });
        let verification;
        if (s.stage === 'verification') {
            try { verification = grade(s.followupQuestions, req.body.answers); } catch (err) { return res.status(400).json({ error: err.message }); }
            let writtenResult;
            if(s.requiresWritten){
                let responses;try{responses=written.validateWritten(s.writtenPrompts,req.body.writtenAnswers);}catch(err){return res.status(400).json({error:err.message});}
                const key=String(s._id);
                if(pendingAI.has('written:'+key))return res.status(409).json({error:'Written grading is already in progress. Retry shortly.'});
                pendingAI.add('written:'+key);
                try{writtenResult=await written.gradeWritten(responses,generateContent);}
                catch{return res.status(503).json({error:'Written assessment grading unavailable. Your answers have not been finalized; retry.'});}
                finally{pendingAI.delete('written:'+key);}
            }
            // Lock the submitted answers before saving the attempt. Repeated calls use the original locked answers.
            const updated = await AssessmentSession.findOneAndUpdate({ _id: s._id, stage: 'verification' }, {
                $set: { stage: 'completed', verificationAnswers: req.body.answers, ...(writtenResult?{writtenResult}:{}) }
            }, { new: true });
            s = updated || await AssessmentSession.findById(s._id);
        }
        const initial = grade(s.initialQuestions, s.initialAnswers);
        verification = grade(s.followupQuestions, s.verificationAnswers);
        const result = assessmentResult(initial, verification);
        if(s.requiresWritten){
            if(!s.writtenResult)throw Error('Written result missing');
            result.writtenScore=s.writtenResult.score;
            result.writtenReview=s.writtenResult.review;
            result.score=weightedScore(result.initialScore,result.verificationScore,result.writtenScore);
            result.scoreMethod=METHOD;
            result.needsReview=result.score<70||result.verificationScore<50||result.writtenScore<50;
            result.confidenceProfile=written.confidenceProfile(initial.review,s.initialAnswers);
            result.evidenceMethod='mcq-confidence-written-rubric';
        }else result.evidenceMethod='two-stage-mcq';

        const toAnswers = list => list.map(({ questionId, selectedAnswer, isCorrect }) => ({ questionId, selectedAnswer, isCorrect, confidence: s.initialAnswers.find(a=>String(a.questionId)===String(questionId))?.confidence }));
        const saved = await QuizAttempt.findOneAndUpdate({ assessmentSessionId: s._id }, { $setOnInsert: {
            assessmentSessionId: s._id, studentId: req.user._id, quizId: s.quizId, courseId: s.courseId, lessonId: s.lessonId, topic: s.topic,
            ...result, verificationStatus: 'verified', answers: toAnswers(initial.review), verificationAnswers: toAnswers(verification.review), initialReview: initial.review, verificationReview: verification.review, completedAt: new Date()
        } }, { upsert: true, new: true, setDefaultsOnInsert: true, runValidators: true });
        const projected=projectAttempt(typeof saved.toObject==='function'?saved.toObject():saved);
        const topicScore = await syncTopic(req.user._id, s.topic);
        if(s.courseId && s.lessonId){
            const key='evidence.'+String(s.lessonId);
            await CourseProgress.updateOne({studentId:req.user._id,courseId:s.courseId,$or:[{[key+'.recordedAt']:{$lte:saved.completedAt}},{[key]:{$exists:false}}]},{$set:{[key]:{score:saved.score,initialScore:saved.initialScore,verificationScore:saved.verificationScore,writtenScore:saved.writtenScore,scoreMethod:saved.scoreMethod,attemptId:saved._id,recordedAt:saved.completedAt}}});
        }
        res.json({ result: { ...result, score:projected.score, scoreMethod:saved.scoreMethod, recordedScore:projected.recordedScore, learningScoreMethod:projected.learningScoreMethod, strength:projected.strength, needsReview:projected.needsReview, topicScore, attemptId: saved._id, quizId: s.quizId, initialReview: initial.review, verificationReview: verification.review } });
    } catch (err) { reportError(res, err, 'Could not save assessment. Retry to recover your result.'); }
});
router.post('/:id/attempt', ...student, (req, res) => res.status(409).json({ error: 'Use the two-stage assessment flow. Update your EduPath frontend.' }));
module.exports = router;
