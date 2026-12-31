const test=require('node:test');
const assert=require('node:assert/strict');
const mongoose=require('mongoose');
const express=require('express');
const id=()=>new mongoose.Types.ObjectId();
const admin=id(),student=id(),other=id(),courseId=id(),privateId=id(),lessonId=id(),resourceId=id();
function mock(path,exports){const key=require.resolve(path);require.cache[key]={id:key,filename:key,loaded:true,exports};}
const courseModel=require('../models/Course.cjs');
const make=(cid,createdBy,published)=>new courseModel({_id:cid,title:'SQL',topic:'SQL',level:'beginner',category:'Computing',createdBy,published,lessons:[{_id:lessonId,title:'Joins',objective:'Explain joins',explanation:'Join rows',resources:[{_id:resourceId,title:'Docs',url:'https://example.org/docs',sourceType:'checked',type:'article'}]},{title:'Filters',objective:'Filter records',explanation:'WHERE'},{title:'Grouping',objective:'Aggregate',explanation:'GROUP BY'}]});
const docs=[make(courseId,admin,true),make(privateId,other,false)];
for(const doc of docs)doc.save=async()=>doc;
function match(c,f){return (!f._id||(f._id.$in?f._id.$in.some(i=>String(i)===String(c._id)):String(f._id)===String(c._id)))&&(!f.$or||f.$or.some(x=>x.published===true&&c.published===true||x.createdBy&&String(x.createdBy)===String(c.createdBy)));}
const storedProgress=[];
function progressMatch(p,f){return String(p.studentId)===String(f.studentId)&&(!f.courseId||(f.courseId.$in?f.courseId.$in.some(i=>String(i)===String(p.courseId)):String(f.courseId)===String(p.courseId)))&&(!f.completedLessonIds?.$ne||!p.completedLessonIds.map(String).includes(String(f.completedLessonIds.$ne)));}
mock('../models/Course.cjs',{find:f=>query(docs.filter(c=>match(c,f))),findOne:async f=>docs.find(c=>match(c,f)),create:async data=>{const c=new courseModel(data);await c.validate();docs.push(c);return c;}});
function query(value){return {select(){return this},sort(){return this},limit(){return this},lean(){return Promise.resolve(value)},then(resolve,reject){return Promise.resolve(value).then(resolve,reject)}}}
mock('../models/CourseProgress.cjs',{find:f=>query(storedProgress.filter(p=>progressMatch(p,f))),findOne:async f=>storedProgress.find(p=>progressMatch(p,f)),create:async data=>{const p={...data,completedLessonIds:[],lessonHistory:[],evidence:{}};storedProgress.push(p);return p;},findOneAndUpdate:async(f,update,opts)=>{
 let p=storedProgress.find(p=>progressMatch(p,f));
 if(!p&&opts.upsert){p={studentId:f.studentId,courseId:f.courseId,completedLessonIds:[],lessonHistory:[],evidence:{}};storedProgress.push(p);}
 if(p&&update.$addToSet&&!p.completedLessonIds.map(String).includes(String(update.$addToSet.completedLessonIds)))p.completedLessonIds.push(update.$addToSet.completedLessonIds);
 if(p&&update.$push?.lessonHistory)p.lessonHistory.push(...update.$push.lessonHistory.$each);
 if(p&&update.$pull)p.completedLessonIds=p.completedLessonIds.filter(x=>String(x)!==String(update.$pull.completedLessonIds));
 if(p&&update.$set)for(const [k,v] of Object.entries(update.$set)){if(k.startsWith("schedule.")){p.schedule||={};p.schedule[k.slice(9)]=v;}}if(p&&update.$unset)for(const k of Object.keys(update.$unset))if(k.startsWith("schedule.")&&p.schedule)delete p.schedule[k.slice(9)];return p;
}});
mock('../models/QuizAttempt.cjs',{find:()=>query([]),aggregate:async pipeline=>{assert.ok(!('verificationStatus' in pipeline[0].$match));return [{_id:{studentId:student,topic:'sql'},average:80,count:2,verified:1}];}});
mock('../models/User.cjs',{find:f=>{assert.equal(f.role,'student');return query([{_id:student,name:'Student One'},{_id:other,name:'Student Two'}]);}});
mock('../models/ChatHistory.cjs',{findOne:()=>query(null)});
const study=[];
mock('../models/StudyDay.cjs',{find:f=>query(study.filter(d=>String(d.studentId)===String(f.studentId))),updateOne:async(f,u)=>{const d=study.find(d=>String(d.studentId)===String(f.studentId)&&d.day===f.day);if(d)throw Object.assign(Error('duplicate'),{code:11000});study.push({...u.$setOnInsert,seconds:u.$inc.seconds,lastPulseAt:u.$set.lastPulseAt});}});
mock('../services/aiService.cjs',{generateContent:async prompt=>{if(prompt.startsWith("Plan the scope"))return JSON.stringify({count:6});const data=JSON.parse(prompt.slice(prompt.indexOf('{'),prompt.indexOf('}. Return')+1));return JSON.stringify(Array.from({length:data.batch},(_,i)=>({title:'Lesson '+(data.startAt+i)+' '+('Study '.repeat(16)).trim(),objective:'Explore this idea',explanation:'A concise worked example of this idea.'})));}});
mock('../middleware/auth.cjs',{authenticate:(req,res,next)=>{const who=req.headers.authorization; if(!who)return res.sendStatus(401);req.user={_id:who==='admin'?admin:who==='other'?other:student,role:who==='admin'?'admin':'student'};next();},requireRole:(...roles)=>(req,res,next)=>roles.includes(req.user.role)?next():res.sendStatus(403)});
const app=express();app.use(express.json());app.use('/courses',require('../routes/courses.cjs'));
test('Course HTTP: private access, enrolment, completion, admin-only resource editing',async t=>{
 const server=app.listen(0,'127.0.0.1');await new Promise(r=>server.on('listening',r));t.after(()=>server.close());
 const base='http://127.0.0.1:'+server.address().port+'/courses';
 async function call(path,method='GET',who='student',body){const r=await fetch(base+path,{method,headers:{Authorization:who,'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)});return {status:r.status,data:await r.json().catch(()=>null)};}
 const list=await call('');assert.equal(list.data.courses.length,1);
 assert.equal((await call('/'+privateId+'/enroll','POST','student',{})).status,404);
 assert.equal((await call('/'+courseId+'/lessons/'+lessonId+'/completion','PUT','student',{completed:true})).status,409);
 assert.equal((await call('/'+courseId+'/enroll','POST','student',{})).data.course.enrolled,true);
 const completed=await call('/'+courseId+'/lessons/'+lessonId+'/completion','PUT','student',{completed:true});assert.equal(completed.data.course.progressPercent,33);assert.equal(completed.data.course.evidencePercent,null);
 const repeated=await call('/'+courseId+'/lessons/'+lessonId+'/completion','PUT','student',{completed:true});assert.equal(repeated.status,200);
 const planned=await call('/'+courseId+'/lessons/'+lessonId+'/schedule','PUT','student',{date:'2027-01-10'});assert.equal(planned.data.course.schedule[String(lessonId)],'2027-01-10');
 assert.equal((await call('/activity/pulse','POST','student',{})).status,200);assert.equal((await call('/activity/pulse','POST','student',{})).status,200);assert.equal((await call('/activity/pulse','POST','admin',{})).status,403);
 const saved=await call('?enrolled=true');assert.equal(saved.data.courses.length,1);assert.equal(saved.data.courses[0].schedule[String(lessonId)],'2027-01-10');
 const board=await call('/community?limit=1');assert.equal(board.data.total,2);assert.equal(board.data.entries[0].score,80);assert.equal(board.data.ownRank,1);assert.equal(board.data.entries[0].name,'Student One');assert.equal(board.data.entries[0].legacyAttempts,1);assert.equal(board.data.entries[0].verifiedAttempts,1);assert.equal((await call('/community?limit=1&page=2')).data.entries[0].rank,null);assert.equal((await call('/community','GET','admin')).status,403);
 const activity=await call('/activity');assert.equal(activity.data.totalSeconds,30);assert.equal(activity.status,200);assert.equal(activity.data.events.filter(e=>e.type==='lesson').length,1);
 assert.equal((await call('/activity','GET','other')).data.events.length,0);
 assert.equal((await call('/activity','GET','admin')).status,403);
 const generated=await call('/generate','POST','student',{topic:'Learning '+('a'.repeat(90)),category:'Other',language:'en',level:'beginner',count:999});
 assert.equal(generated.status,201,JSON.stringify(generated.data));assert.equal(generated.data.course.lessons.length,6);assert.equal(generated.data.course.enrolled,true);
 const url='/'+courseId+'/lessons/'+lessonId+'/resources';
 assert.equal((await call(url,'POST','student',{title:'X',url:'https://example.org',type:'article'})).status,403);
 assert.equal((await call(url,'POST','admin',{title:'X',url:'javascript:alert(1)',type:'article'})).status,400);
 const added=await call(url,'POST','admin',{title:'Useful resource',url:'https://example.org/lesson',type:'article'});assert.equal(added.status,201);
 const newId=added.data.course.lessons[0].resources.at(-1)._id;
 assert.equal(added.data.course.lessons[0].resources.at(-1).sourceType,'manual');
 const edited=await call(url+'/'+newId,'PUT','admin',{title:'Updated',url:'https://example.org/new',type:'pdf'});assert.equal(edited.status,200);
 assert.equal(edited.data.course.lessons[0].resources.at(-1).title,'Updated');
 assert.equal((await call(url+'/'+newId,'DELETE','admin')).status,200);
 assert.equal((await call('/'+privateId+'/publish','PUT','admin',{published:true})).status,403);
});
