const {test}=require('node:test');
const assert=require('node:assert/strict');
const {parseCurriculum,buildCourse,manualResource,courseSummary}=require('../services/course.cjs');
const {validConfidence,confidenceProfile,parseWrittenPrompts,validateWritten,parseWrittenGrades}=require('../services/writtenAssessment.cjs');
test('Curriculum rejects repeats and ignores invented resources',async()=>{
 const a=Array.from({length:3},(_,i)=>({title:'Lesson '+i,objective:'Learn '+i,explanation:'A worked example',resources:[{url:'https://invented.invalid'}]}));
 assert.throws(()=>parseCurriculum(JSON.stringify([a[0],a[0],a[0]]),3));
 const lessons=await buildCourse({topic:'SQL',level:'beginner',language:'en',count:3},async()=>JSON.stringify(a),async()=>[]);
 assert.equal(lessons.length,3);assert.ok(lessons.every(l=>l.resources.every(r=>['curated','search','checked'].includes(r.sourceType)&&!r.url.includes('invented.invalid'))));
});
test('Manual resource URLs are HTTPS only and marked admin-added',()=>{
 assert.throws(()=>manualResource({title:'bad',url:'javascript:alert(1)',type:'article'}));
 assert.throws(()=>manualResource({title:'bad',url:'https://user:pass@example.org',type:'article'}));
 assert.equal(manualResource({title:'SQL docs',url:'https://example.org/sql',type:'article'}).sourceType,'manual');
});
test('Completion and assessment evidence are independent',()=>{
 const c={lessons:[{_id:'a'},{_id:'b'},{_id:'c'}]};
 const p={completedLessonIds:['a','b'],evidence:{a:{score:50}}};
 const s=courseSummary(c,p);assert.equal(s.progressPercent,67);assert.equal(s.evidencePercent,50);assert.equal(s.assessedLessons,1);
 assert.equal(courseSummary(c,null).evidencePercent,null);
});
test('Confidence gives separate counts without affecting correctness',()=>{
 const answers=[{questionId:'one',confidence:'guess'},{questionId:'two',confidence:'sure'}];
 assert.doesNotThrow(()=>validConfidence(answers));assert.throws(()=>validConfidence([{confidence:100}]));
 const profile=confidenceProfile([{questionId:'one',isCorrect:true},{questionId:'two',isCorrect:false}],answers);
 assert.equal(profile.correctUncertain,1);assert.equal(profile.incorrectConfident,1);assert.equal(profile.guessed,1);
});
test('Written rubric rejects malformed grades and requires both genuine prompt IDs',()=>{
 const prompts=parseWrittenPrompts(JSON.stringify([{text:'Explain',criteria:['A','B']},{text:'Apply',criteria:['C','D']}])).map((q,i)=>({...q,_id:String(i)}));
 assert.throws(()=>validateWritten(prompts,[{questionId:'0',text:'answer'}]));
 assert.throws(()=>validateWritten(prompts,[{questionId:'0',text:'answer'},{questionId:'0',text:'answer'}]));
 const answers=validateWritten(prompts,[{questionId:'0',text:'One explanation'},{questionId:'1',text:'One application'}]);
 assert.throws(()=>parseWrittenGrades(JSON.stringify([{met:[1,1],feedback:'wrong type'},{met:[true,true],feedback:'valid'}]),answers));
 const grade=parseWrittenGrades(JSON.stringify([{met:[true,false],feedback:'one criterion met'},{met:[true,false],feedback:'one criterion met'}]),answers);
 assert.equal(grade.score,50);
});

test('Course batches retry malformed responses and produce schema-valid resources for long regional topics',async()=>{
 const Course=require('../models/Course.cjs');const mongoose=require('mongoose');
 const topic='తెలుగు '.repeat(14).trim().slice(0,100);let n=0;
 const generated=await buildCourse({topic,level:'beginner',language:'te',count:8},async prompt=>{
  n++;if(n===1)return 'not json';
  const data=JSON.parse(prompt.slice(prompt.indexOf('{'),prompt.indexOf('}. Return')+1));
  return JSON.stringify(Array.from({length:data.batch},(_,i)=>({title:'పాఠం '+(i+data.startAt)+' '+('వివరణ '.repeat(14)),objective:'Learn the example',explanation:'Useful detailed example.'})));
 },async()=>{throw Error('Network unavailable')});
 assert.equal(generated.length,8);assert.equal(n,4);
 const course=new Course({title:topic,topic,language:'te',level:'beginner',category:'Other',createdBy:new mongoose.Types.ObjectId(),lessons:generated});
 await course.validate();
 assert.ok(generated.every(l=>l.resources.every(r=>r.title.length<=200&&r.url.length<=2048)));
});
