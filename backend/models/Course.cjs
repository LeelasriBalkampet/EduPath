const mongoose = require('mongoose');
const resource = new mongoose.Schema({
  title: { type: String, required: true, maxlength: 200 },
  url: { type: String, required: true, maxlength: 2048 },
  type: { type: String, enum: ['article','video','practice','pdf'], default: 'article' },
  sourceType: { type: String, enum: ['checked','search','manual','curated'], required: true },
  description: { type: String, default: '', maxlength: 500 },
  language: { type: String, enum: ['en','hi','te','unknown'] }
});
const lesson = new mongoose.Schema({
  title: { type: String, required: true, maxlength: 120 },
  objective: { type: String, required: true, maxlength: 300 },
  explanation: { type: String, required: true, maxlength: 1800 },
  resources: [resource]
});
const schema = new mongoose.Schema({
  title: { type: String, required: true, maxlength: 120 },
  topic: { type: String, required: true, maxlength: 100 },
  level: { type: String, enum: ['beginner','intermediate','advanced'], required: true },
  language: { type: String, enum: ['en','hi','te'], default: 'en' },
  category: { type: String, enum: ['Computing','Mathematics','Science','Business','Languages','Other'], default: 'Other' },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  published: { type: Boolean, default: false, index: true },
  lessons: { type: [lesson], validate: v => v.length >= 3 && v.length <= 10 }
}, { timestamps: true, optimisticConcurrency: true });
module.exports = mongoose.model('Course', schema);
