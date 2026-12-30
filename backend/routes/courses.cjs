const express=require('express');
const mongoose=require('mongoose');
const Course=require('../models/Course.cjs');
const Progress=require('../models/CourseProgress.cjs');
const {authenticate,requireRole}=require('../middleware/auth.cjs');
const {buildCourse,manualResource,courseSummary,levels,languages,categories}=require('../services/course.cjs');
const {generateContent}=require('../services/aiService.cjs');
const router=express.Router();
const pending=new Set(), last=new Map();
const student=[authenticate,requireRole('student')], admin=[authenticate,requireRole('admin')];
const valid=id=>mongoose.isValidObjectId(id);
function filter(user){return user.role==='admin'?{}:{$or:[{published:true},{createdBy:user._id}]};}
function guard(handler){return async(req,res)=>{try{await handler(req,res);}catch(e){if(e.code===11000)return res.status(409).json({error:'This action was already submitted. Refresh and retry.'});if(e.name==='VersionError')return res.status(409).json({error:'Course changed. Refresh before editing.'});res.status(e.status||500).json({error:e.status?e.message:'Course operation failed. Please retry.'});}}}
async function load(req,res){if(!valid(req.params.id)){res.status(400).json({error:'Invalid course ID'});return null;}const c=await Course.findOne({_id:req.params.id,...filter(req.user)});if(!c)res.status(404).json({error:'Course not found'});return c;}
function lesson(c,req,res){const l=valid(req.params.lessonId)?c.lessons.id(req.params.lessonId):null;if(!l)res.status(404).json({error:'Lesson not found'});return l;}
router.get('/',authenticate,guard(async(req,res)=>{
 const courses=await Course.find(filter(req.user)).sort({updatedAt:-1}).limit(200);
 const progress=req.user.role==='student'?await Progress.find({studentId:req.user._id,courseId:{$in:courses.map(c=>c._id)}}):[];
 const byId=new Map(progress.map(p=>[String(p.courseId),p]));
 res.json({courses:courses.map(c=>courseSummary(c,byId.get(String(c._id))))});
}));
router.post('/generate',authenticate,guard(async(req,res)=>{
 const topic=typeof req.body.topic==='string'?req.body.topic.trim():'';
 const {level='beginner',language='en',category='Other',count=5}=req.body;
 if(!topic||topic.length>100||!levels.includes(level)||!languages.includes(language)||!categories.includes(category)||![3,5,8].includes(count))return res.status(400).json({error:'Choose a topic, level, language and 3, 5 or 8 lessons.'});
 const id=String(req.user._id),now=Date.now();
 for(const [k,v] of last)if(now-v>60000)last.delete(k);
 if(pending.has(id)||now-(last.get(id)||0)<10000)return res.status(429).json({error:'Wait before generating another course.'});
 pending.add(id);last.set(id,now);
 try{
  let lessons;try{lessons=await buildCourse({topic,level,language,count},generateContent);}catch{ return res.status(503).json({error:'AI curriculum generation unavailable. Please try again.'});}
  const course=await Course.create({title:topic,topic,level,language,category,createdBy:req.user._id,published:req.user.role==='admin'&&req.body.published===true,lessons});
  const p=req.user.role==='student'?await Progress.create({studentId:req.user._id,courseId:course._id}):null;
  res.status(201).json({course:courseSummary(course,p)});
 }finally{pending.delete(id);}
}));
router.post('/:id/enroll',...student,guard(async(req,res)=>{
 const c=await load(req,res);if(!c)return;
 const p=await Progress.findOneAndUpdate({studentId:req.user._id,courseId:c._id},{$setOnInsert:{studentId:req.user._id,courseId:c._id}},{upsert:true,new:true,setDefaultsOnInsert:true});
 res.json({course:courseSummary(c,p)});
}));
router.put('/:id/lessons/:lessonId/completion',...student,guard(async(req,res)=>{
 const c=await load(req,res);if(!c)return;const l=lesson(c,req,res);if(!l)return;
 if(typeof req.body.completed!=='boolean')return res.status(400).json({error:'Completion must be a boolean.'});
 const p=await Progress.findOneAndUpdate({studentId:req.user._id,courseId:c._id},req.body.completed?{$addToSet:{completedLessonIds:l._id}}:{$pull:{completedLessonIds:l._id}},{new:true});
 if(!p)return res.status(409).json({error:'Enroll in this course first.'});
 res.json({course:courseSummary(c,p)});
}));
router.put('/:id/publish',...admin,guard(async(req,res)=>{
 const c=await load(req,res);if(!c)return;if(typeof req.body.published!=='boolean')return res.status(400).json({error:'Invalid publication status'});
 // Personal learner courses remain private; admin can curate their resources but cannot publish them.
 if(req.body.published&&String(c.createdBy)!==String(req.user._id))return res.status(403).json({error:'Only your own admin-created courses may be published.'});
 c.published=req.body.published;await c.save();res.json({course:courseSummary(c,null)});
}));
router.post('/:id/lessons/:lessonId/resources',...admin,guard(async(req,res)=>{
 const c=await load(req,res);if(!c)return;const l=lesson(c,req,res);if(!l)return;
 if(l.resources.length>=20)return res.status(400).json({error:'Maximum 20 resources per lesson.'});
 l.resources.push(manualResource(req.body));await c.save();res.status(201).json({course:courseSummary(c,null)});
}));
router.put('/:id/lessons/:lessonId/resources/:resourceId',...admin,guard(async(req,res)=>{
 const c=await load(req,res);if(!c)return;const l=lesson(c,req,res);if(!l)return;
 const r=l.resources.id(req.params.resourceId);if(!r)return res.status(404).json({error:'Resource not found'});
 Object.assign(r,manualResource(req.body));await c.save();res.json({course:courseSummary(c,null)});
}));
router.delete('/:id/lessons/:lessonId/resources/:resourceId',...admin,guard(async(req,res)=>{
 const c=await load(req,res);if(!c)return;const l=lesson(c,req,res);if(!l)return;
 const r=l.resources.id(req.params.resourceId);if(!r)return res.status(404).json({error:'Resource not found'});
 r.deleteOne();await c.save();res.json({course:courseSummary(c,null)});
}));
module.exports=router;
