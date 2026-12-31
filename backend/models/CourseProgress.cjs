const mongoose = require('mongoose');
const schema = new mongoose.Schema({
  studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  courseId: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true },
  completedLessonIds: [{ type: mongoose.Schema.Types.ObjectId }],
  lessonHistory: { type: [new mongoose.Schema({lessonId:mongoose.Schema.Types.ObjectId,at:Date},{_id:false})],default:[] },
  schedule: { type: Map, of: String, default: {} },
  // Latest persisted assessment evidence per lesson; keys are ObjectId strings.
  evidence: { type: Map, of: new mongoose.Schema({
    score: Number, initialScore: Number, verificationScore: Number, writtenScore: Number, scoreMethod: String,
    attemptId: mongoose.Schema.Types.ObjectId, recordedAt: Date
  }, { _id: false }), default: {} }
}, { timestamps: true });
schema.index({ studentId: 1, courseId: 1 }, { unique: true });
module.exports = mongoose.model('CourseProgress', schema);
