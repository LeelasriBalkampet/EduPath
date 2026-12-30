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
function match(c,f){return (!f._id||String(f._id)===String(c._id))&&(!f.$or||f.$or.some(x=>x.published===true&&c.published===true||x.createdBy&&String(x.createdBy)===String(c.createdBy)));}
const storedProgress=[];
function progressMatch(p,f){return String(p.studentId)===String(f.studentId)&&(f.courseId.$in?f.courseId.$in.some(i=>String(i)===String(p.courseId)):String(f.courseId)===String(p.courseId));}
mock('../models/Course.cjs',{find:f=>({sort(){return this},limit(){return Promise.resolve(docs.filter(c=>match(c,f)))}}),findOne:async f=>docs.find(c=>match(c,f))});
mock('../models/CourseProgress.cjs',{find:async f=>storedProgress.filter(p=>progressMatch(p,f)),findOneAndUpdate:async(f,update,opts)=>{
 let p=storedProgress.find(p=>progressMatch(p,f));
 if(!p&&opts.upsert){p={studentId:f.studentId,courseId:f.courseId,completedLessonIds:[],evidence:{}};storedProgress.push(p);}
 if(p&&update.$addToSet&&!p.completedLessonIds.map(String).includes(String(update.$addToSet.completedLessonIds)))p.completedLessonIds.push(update.$addToSet.completedLessonIds);
 if(p&&update.$pull)p.completedLessonIds=p.completedLessonIds.filter(x=>String(x)!==String(update.$pull.completedLessonIds));return p;
}});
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
