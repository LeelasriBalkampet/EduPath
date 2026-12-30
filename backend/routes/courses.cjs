const express=require('express');
const mongoose=require('mongoose');
const Course=require('../models/Course.cjs');
const Progress=require('../models/CourseProgress.cjs');
const QuizAttempt=require('../models/QuizAttempt.cjs');
const ChatHistory=require('../models/ChatHistory.cjs');
const StudyDay=require('../models/StudyDay.cjs');
const User=require('../models/User.cjs');
const {recommendResources}=require('../services/discovery.cjs');
const {authenticate,requireRole}=require('../middleware/auth.cjs');
const {buildCourse,manualResource,courseSummary,levels,languages,categories}=require('../services/course.cjs');
const {generateContent}=require('../services/aiService.cjs');
const router=express.Router();
const pending=new Set(), last=new Map();
const student=[authenticate,requireRole('student')], admin=[authenticate,requireRole('admin')];
const valid=id=>mongoose.isValidObjectId(id);
function filter(user){return user.role==='admin'?{}:{$or:[{published:true},{createdBy:user._id}]};}
function guard(handler){return async(req,res)=>{try{await handler(req,res);}catch(e){if(e.code===11000)return res.status(409).json({error:'This action was already submitted. Refresh and retry.'});if(e.name==='VersionError')return res.status(409).json({error:'Course changed. Refresh before editing.'});console.warn('Course request failed:', e.name, e.code || '', e.name==='ValidationError'?Object.keys(e.errors||{}).join(', '):'');res.status(e.status||500).json({error:e.status?e.message:e.name==='ValidationError'?'The generated curriculum exceeded a storage limit. Try a shorter course.':'Course could not be saved. Check that MongoDB is connected and retry.'});}}}
async function load(req,res){if(!valid(req.params.id)){res.status(400).json({error:'Invalid course ID'});return null;}const c=await Course.findOne({_id:req.params.id,...filter(req.user)});if(!c)res.status(404).json({error:'Course not found'});return c;}
function lesson(c,req,res){const l=valid(req.params.lessonId)?c.lessons.id(req.params.lessonId):null;if(!l)res.status(404).json({error:'Lesson not found'});return l;}
router.get('/',authenticate,guard(async(req,res)=>{
 const courses=await Course.find(filter(req.user)).sort({updatedAt:-1}).limit(200);
 const progress=req.user.role==='student'?await Progress.find({studentId:req.user._id,courseId:{$in:courses.map(c=>c._id)}}):[];
 const byId=new Map(progress.map(p=>[String(p.courseId),p]));
 res.json({courses:courses.map(c=>courseSummary(c,byId.get(String(c._id))))});
}));
// Record only observed in-app activity, never fabricated study hours or completion dates.
router.get('/activity',...student,guard(async(req,res)=>{
 const since=new Date();since.setFullYear(since.getFullYear()-1);
 const [progress,attempts,chat,studyDays]=await Promise.all([
  Progress.find({studentId:req.user._id}).select('courseId lessonHistory').lean(),
  QuizAttempt.find({studentId:req.user._id,completedAt:{$gte:since}}).select('completedAt score topic courseId').sort({completedAt:-1}).limit(1500).lean(),
  ChatHistory.findOne({userId:req.user._id}).select('messages.role messages.timestamp').lean(),
  StudyDay.find({studentId:req.user._id,day:{$gte:since.toISOString().slice(0,10)}}).select('day seconds -_id').sort({day:1}).lean()
 ]);
 const events=[];
 for(const p of progress)for(const h of p.lessonHistory||[])if(h.at&&new Date(h.at)>=since)events.push({at:h.at,type:'lesson',courseId:p.courseId});
 for(const a of attempts)events.push({at:a.completedAt,type:'assessment',score:a.score,topic:a.topic,courseId:a.courseId});
 for(const m of chat?.messages||[])if(m.role==='user'&&m.timestamp&&new Date(m.timestamp)>=since)events.push({at:m.timestamp,type:'tutor'});
 res.json({events,studyDays,totalSeconds:studyDays.reduce((sum,d)=>sum+d.seconds,0)});
}));
// Estimate active foreground learning in 30-second pulses, without recording input content.
router.post('/activity/pulse',...student,guard(async(req,res)=>{
 const now=new Date(),day=now.toISOString().slice(0,10),owner={studentId:req.user._id,day};
 try{await StudyDay.updateOne({...owner,lastPulseAt:{$lte:new Date(now-28000)},seconds:{$lte:86370}},{$set:{lastPulseAt:now},$inc:{seconds:30},$setOnInsert:owner},{upsert:true});}
 catch(e){if(e.code!==11000)throw e;} // repeated / multi-tab pulses are ignored
 res.json({ok:true});
}));
router.get('/community',...student,guard(async(req,res)=>{
 const now=new Date(),start=new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),now.getUTCDate()-((now.getUTCDay()+6)%7)));
 const ids=await User.find({role:'student',shareLeaderboard:true}).select('_id').lean();
 const sharing=ids.some(x=>String(x._id)===String(req.user._id));
 const rows=await StudyDay.aggregate([{$match:{studentId:{$in:ids.map(x=>x._id)},day:{$gte:start.toISOString().slice(0,10)}}},{$group:{_id:'$studentId',seconds:{$sum:'$seconds'}}},{$sort:{seconds:-1,_id:1}}]);
 const own=rows.findIndex(x=>String(x._id)===String(req.user._id));
 res.json({sharing,entries:rows.slice(0,5).map((r,i)=>({rank:i+1,seconds:r.seconds,self:String(r._id)===String(req.user._id)})),ownRank:own<0?null:own+1});
}));
router.put('/community',...student,guard(async(req,res)=>{
 if(typeof req.body.sharing!=='boolean')return res.status(400).json({error:'Choose whether to share activity.'});
 await User.updateOne({_id:req.user._id},{$set:{shareLeaderboard:req.body.sharing}});
 res.json({sharing:req.body.sharing});
}));
const resourceRequests=new Map();
router.get('/:id/lessons/:lessonId/recommendations',authenticate,guard(async(req,res)=>{
 const c=await load(req,res);if(!c)return;const l=lesson(c,req,res);if(!l)return;
 const now=Date.now(),key=String(req.user._id);
 for(const [k,t] of resourceRequests)if(now-t>60000)resourceRequests.delete(k);
 if(now-(resourceRequests.get(key)||0)<12000)return res.status(429).json({error:'Wait a moment before searching again.'});
 resourceRequests.set(key,now);
 const resources=await recommendResources(c.topic,l.title,c.language);
 res.json({resources});
}));
router.put('/:id/lessons/:lessonId/schedule',...student,guard(async(req,res)=>{
 const c=await load(req,res);if(!c)return;const l=lesson(c,req,res);if(!l)return;
 const {date}=req.body;const key='schedule.'+String(l._id);
 if(date!==null&&(typeof date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date))return res.status(400).json({error:'Choose a valid study date.'});
 const p=await Progress.findOneAndUpdate({studentId:req.user._id,courseId:c._id},date?{$set:{[key]:date}}:{$unset:{[key]:1}},{new:true});
 if(!p)return res.status(409).json({error:'Enroll in this course first.'});
 res.json({course:courseSummary(c,p)});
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
  let lessons;try{lessons=await buildCourse({topic,level,language,count},generateContent);}catch(e){return res.status(503).json({error:e.status?e.message:'AI curriculum generation unavailable. Check Groq or Gemini access and retry.'});}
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
 const owner={studentId:req.user._id,courseId:c._id};
 let p;
 if(req.body.completed){
  p=await Progress.findOneAndUpdate({...owner,completedLessonIds:{$ne:l._id}},{$addToSet:{completedLessonIds:l._id},$push:{lessonHistory:{ $each:[{lessonId:l._id,at:new Date()}],$slice:-1000 }}},{new:true});
  if(!p)p=await Progress.findOne(owner);
 }else p=await Progress.findOneAndUpdate(owner,{$pull:{completedLessonIds:l._id}},{new:true});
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
