const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const express = require('express');
const id = () => new mongoose.Types.ObjectId();
const studentId = id(), otherId = id(), adminId = id(), quizId = id();
const question = i => ({ _id:id(), text:'Applied scenario '+i, options:['A','B','C','D'], correctAnswer:1, explanation:'B is correct', difficulty:'medium' });
const quiz = { _id:quizId, title:'SQL quiz', topic:'SQL', source:'admin', difficulty:'medium', questions:Array.from({length:5},(_,i)=>question(i)), createdBy:adminId };
const weakQuiz={...quiz,_id:id(),title:"Operating Systems quiz",topic:"Operating Systems"};
const sessions=new Map(), attempts=new Map(), topicScores=[];
function query(items) { return { populate(){return this}, sort(){return this}, select(){return this}, lean(){return Promise.resolve(items)}, then(resolve){return Promise.resolve(items).then(resolve)} }; }
function mock(path,exports){const key=require.resolve(path);require.cache[key]={id:key,filename:key,loaded:true,exports};}
mock('../models/Quiz.cjs',{ find:()=>query([quiz]),findById:async qid=>String(qid)===String(weakQuiz._id)?weakQuiz:quiz,create:async data=>({...data,_id:id(),questions:data.questions.map(q=>({...q,_id:id()}))}) });
mock('../models/AssessmentSession.cjs',{
    create:async data=>{const s={stage:'initial',...data,_id:id()};sessions.set(String(s._id),s);return s;},
    findOne:async filter=>{const s=sessions.get(String(filter._id));return s && String(s.studentId)===String(filter.studentId)?s:null;},
    findOneAndUpdate:async (filter,update)=>{const s=sessions.get(String(filter._id));if(!s||s.stage!==filter.stage)return null;Object.assign(s,update.$set);return s;},
    findById:async key=>sessions.get(String(key)),
    findOneAndDelete:async filter=>{const s=sessions.get(String(filter._id));if(s?.stage!==filter.stage)return null;sessions.delete(String(filter._id));return s;}
});
mock('../models/QuizAttempt.cjs',{
    findOneAndUpdate:async(filter,update)=>{const k=String(filter.assessmentSessionId);if(!attempts.has(k))attempts.set(k,{...update.$setOnInsert,_id:id()});return attempts.get(k);},
    find:filter=>query([...attempts.values()].filter(a=>(!filter.studentId||String(a.studentId)===String(filter.studentId))&&(!filter.topic||a.topic===filter.topic)))
});
mock('../models/User.cjs',{findById:async()=>({topicScores,suggestedResources:[],save:async()=>{}})});
mock('../services/aiService.cjs',{generateQuizQuestions:async(topic,difficulty,count)=>Array.from({length:count},(_,i)=>question(i+100)),getLearningPlan:async topics=>{if(topics.includes("Operating Systems"))throw Error("Simulated resource provider failure");return [];},generateContent:async prompt=>prompt.startsWith('Write two')?JSON.stringify([{text:'Explain your selected SQL concept.',criteria:['Defines concept','Explains purpose']},{text:'Apply SQL to a new example.',criteria:['Correct method','Clear result']} ]):JSON.stringify([{met:[true,true],feedback:'Good reasoning'},{met:[true,true],feedback:'Good application'}])});
mock('../middleware/auth.cjs',{
 authenticate:(req,res,next)=>{if(!req.headers.authorization)return res.sendStatus(401);const who=req.headers.authorization;req.user={_id:who==='other'?otherId:who==='admin'?adminId:studentId,role:who==='admin'?'admin':'student'};next();},
 requireRole:(...roles)=>(req,res,next)=>roles.includes(req.user.role)?next():res.sendStatus(403)
});
const app=express();app.use(express.json());app.use('/api/quizzes',require('../routes/quizzes.cjs'));
const answersFor = questions => questions.map(q=>({questionId:String(q._id),selectedAnswer:q.options.indexOf('B'),confidence:'sure'}));
test('Mocked HTTP assessment: ownership, hidden keys, two stages, validation, idempotent completion',async t=>{
    const server=app.listen(0,'127.0.0.1');await new Promise(resolve=>server.on('listening',resolve));t.after(()=>server.close());
    const base='http://127.0.0.1:'+server.address().port+'/api/quizzes';
    async function call(path,body,who='student') {
        const r=await fetch(base+path,{method:body===undefined?'GET':'POST',headers:{'Content-Type':'application/json',Authorization:who},body:body===undefined?undefined:JSON.stringify(body)});
        return { status:r.status, data:await r.json().catch(()=>({})) };
    }
    const list=await call('');assert.equal(list.status,200);assert.equal(list.data.quizzes[0].questions[0].correctAnswer,undefined);
    const admin=await call('',undefined,'admin');assert.equal(admin.data.quizzes[0].questions[0].correctAnswer,1);
    const generated=await call('/generate',{topic:'SQL',difficulty:'invalid',count:4});assert.equal(generated.status,400);
    const start=await call('/'+quizId+'/start',{});
    assert.equal(start.status,201);const s=start.data.session;
    assert.equal(s.questions.length,5);assert.equal(s.questions[0].correctAnswer,undefined);
    const bad=await call('/session/'+s.id+'/initial',{answers:[]});assert.equal(bad.status,400);
    const denied=await call('/session/'+s.id+'/initial',{answers:answersFor(s.questions)},'other');assert.equal(denied.status,404);
    const premature=await call('/session/'+s.id+'/finish',{answers:[]});assert.equal(premature.status,409);
    const initial=await call('/session/'+s.id+'/initial',{answers:answersFor(s.questions)});assert.equal(initial.status,200);assert.equal(attempts.size,0);
    const f=initial.data.session;assert.equal(f.stage,'verification');assert.equal(f.questions.length,3);assert.equal(f.questions[0].correctAnswer,undefined);assert.equal(f.writtenPrompts.length,2);assert.equal(f.writtenPrompts[0].criteria,undefined);
    const missing=await call('/session/'+s.id+'/finish',{answers:answersFor(f.questions)});assert.equal(missing.status,400);
    const finished=await call('/session/'+s.id+'/finish',{answers:answersFor(f.questions),writtenAnswers:f.writtenPrompts.map(q=>({questionId:String(q._id),text:'Concept explanation and application'}))});assert.equal(finished.status,200);assert.equal(finished.data.result.score,100);assert.equal(finished.data.result.writtenScore,100);assert.equal(finished.data.result.topicScore.strength,"strong");assert.equal(finished.data.result.confidenceProfile.correctConfident,5);assert.equal(attempts.size,1);
    assert.equal(finished.data.result.initialReview.length,5);assert.equal(finished.data.result.verificationReview.length,3);
    const retry=await call('/session/'+s.id+'/finish',{answers:[]});assert.equal(retry.status,200);assert.equal(retry.data.result.score,100);assert.equal(attempts.size,1);assert.equal(topicScores[0].totalAttempts,1);
    const old=await call('/'+quizId+'/attempt',{answers:[]});assert.equal(old.status,409);
    // A low fully-completed assessment must be marked weak even if optional
    // resource recommendations fail. A second student avoids AI rate limiting.
    const weakStart=await call('/'+weakQuiz._id+'/start',{},'other');assert.equal(weakStart.status,201);
    const weakSession=weakStart.data.session;
    const wrong=questions=>answersFor(questions).map(a=>({...a,selectedAnswer:(a.selectedAnswer+1)%4,confidence:"unsure"}));
    const weakInitial=await call('/session/'+weakSession.id+'/initial',{answers:wrong(weakSession.questions)},'other');
    assert.equal(weakInitial.status,200);
    const wf=weakInitial.data.session;
    const weakFinish=await call('/session/'+weakSession.id+'/finish',{answers:wrong(wf.questions),writtenAnswers:wf.writtenPrompts.map(q=>({questionId:String(q._id),text:'I tried to explain my reasoning'}))},'other');
    assert.equal(weakFinish.status,200);
    assert.equal(weakFinish.data.result.topicScore.strength,"weak");
    assert.equal(weakFinish.data.result.topicScore.averageScore,40);
    assert.equal(weakFinish.data.result.learningScoreMethod,"weighted-30-30-40-v1");
    assert.equal(weakFinish.data.result.writtenScore,100);
    assert.equal(topicScores.find(t=>t.topic==="Operating Systems").strength,"weak");
});
