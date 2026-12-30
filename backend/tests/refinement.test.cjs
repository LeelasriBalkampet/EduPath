const test=require('node:test');
const assert=require('node:assert/strict');
const {chooseLessonCount}=require('../services/course.cjs');
const {curatedResources,isRelevantResource,recommendResources,searchResources,wikiResources}=require('../services/discovery.cjs');
const {rankStudents}=require('../services/leaderboard.cjs');
test('Topic scope drives course count and malformed AI output has a bounded level fallback',async()=>{
 const context={topic:'Introduction to SQL',level:'beginner',language:'hi',category:'Computing'};
 assert.equal(await chooseLessonCount(context,async()=> '{"count":3}'),3);
 assert.equal(await chooseLessonCount({...context,level:'advanced'},async()=> '{"count":20}'),8);
 assert.equal(await chooseLessonCount(context,async()=>{throw Error('no AI');}),4);
});
test('Localized direct resources exclude unrelated management links',()=>{
 const topic='Database Management Systems';
 for(const lang of ['hi','te']){const r=curatedResources(topic,'DBMS',lang);assert.ok(r.length);assert.ok(r.every(x=>x.language===lang&&x.url.startsWith('https://')));}
 assert.ok(curatedResources(topic,'DBMS','en').every(x=>!x.title.includes('Principles of Management')));
 assert.equal(isRelevantResource({title:'OpenStax — Principles of Management',url:'https://openstax.org/details/books/principles-management',sourceType:'curated'},topic,'DBMS'),false);
 assert.deepEqual(curatedResources('Unrecognized subject','Intro','te'),[]);
});
test('Leaderboard includes unassessed students, handles ties and exposes only display identity',()=>{
 const users=[{_id:'a',name:'Private'},{_id:'b'},{_id:'c'},{_id:'d'}];
 const rows=rankStudents(users,[{_id:'a',average:80,count:3},{_id:'b',average:80,count:4},{_id:'c',average:45,count:1}],'b');
 assert.deepEqual(rows.map(r=>r.rank),[1,1,3,null]);assert.equal(rows.find(r=>r.self).score,80);
 assert.ok(rows.every(r=>!('email'in r)&&!('_id'in r)&&!('password'in r)));assert.equal(rows.find(r=>r.name==='Private').score,80);assert.equal(rows.at(-1).attempts,0);
});

test('Existing quiz attempts and profile-only historic topic scores are included without double counting',()=>{
 const users=[{_id:'a',name:'Asha',email:'secret@example.com',topicScores:[{topic:'SQL',averageScore:99,totalAttempts:3},{topic:'Python',averageScore:70,totalAttempts:2}]},{_id:'b',name:'Binu',topicScores:[{topic:'DBMS',averageScore:90,totalAttempts:2}]},{_id:'c',name:'Chandra'},{_id:'d',name:'Divya'}];
 const scores=[{_id:{studentId:'a',topic:'sql'},average:60,count:3,verified:1},{_id:{studentId:'c',topic:'math'},average:0,count:1,verified:0}];
 const rows=rankStudents(users,scores,'a');
 assert.deepEqual(rows.map(r=>[r.name,r.score,r.rank]),[['Binu',90,1],['Asha',64,2],['Chandra',0,3],['Divya',null,null]]);
 assert.deepEqual([rows[1].attempts,rows[1].verifiedAttempts,rows[1].legacyAttempts,rows[1].profileAttempts],[5,1,2,2]);assert.equal(rows[1].email,undefined);
});
test('No-key resource lookup returns a real language-specific article from the public source API',async()=>{
 const requests=[];
 const mocked=async url=>{
  requests.push(url);
  assert.equal(new URL(url).hostname,'hi.wikipedia.org');
  return Response.json({query:{pages:[{ns:0,title:'जल चक्र',index:1,fullurl:'https://hi.wikipedia.org/wiki/जल_चक्र'},{ns:0,title:'जल चक्र',pageprops:{disambiguation:true},fullurl:'https://hi.wikipedia.org/wiki/Other'}]}});
 };
 const results=await recommendResources('जल चक्र','जल चक्र','hi',mocked,'');
 assert.equal(results.length,1);assert.equal(results[0].sourceType,'checked');assert.equal(results[0].language,'hi');assert.equal(requests.length,1);
});
test('Groq fallback uses second search model and checks direct video metadata',async()=>{
 const models=[];
 const mocked=async (url,opts)=>{
  if(url.includes('api.groq.com')){const body=JSON.parse(opts.body);models.push(body.model);assert.equal(body.tools[0].type,'browser_search');if(models.length===1)return new Response('',{status:429});return Response.json({choices:[{message:{content:'["https://www.youtube.com/watch?v=abcdefghijk"]'}}]});}
  if(url.includes('youtube.com/oembed'))return Response.json({title:'Photography basics in Telugu',author_name:'Study channel'});
  return Response.json({query:{pages:[]}});
 };
 const results=await recommendResources('Photography','Photography basics','te',mocked,'test-key');
 assert.deepEqual(models,['openai/gpt-oss-120b','openai/gpt-oss-20b']);assert.equal(results[0].language,'te');assert.equal(results[0].sourceType,'checked');
});
test('Unknown topic still receives usable, explicitly labelled search links in chosen language',async()=>{
 assert.deepEqual(await recommendResources('Unrecognized topic','Lesson','te',async()=>new Response('',{status:503}),''),[]);
 const links=searchResources('Unrecognized topic','Lesson','te');assert.equal(links.length,2);
 assert.ok(links.every(r=>r.sourceType==='search'&&r.language==='te'&&decodeURIComponent(r.url).includes('తెలుగు')));
});
