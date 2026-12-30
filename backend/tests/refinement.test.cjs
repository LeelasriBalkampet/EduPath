const test=require('node:test');
const assert=require('node:assert/strict');
const {chooseLessonCount}=require('../services/course.cjs');
const {curatedResources,isRelevantResource}=require('../services/discovery.cjs');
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
test('Leaderboard includes unassessed students, handles ties and exposes no peer identity',()=>{
 const users=[{_id:'a',name:'Private'},{_id:'b'},{_id:'c'},{_id:'d'}];
 const rows=rankStudents(users,[{_id:'a',average:80,count:3},{_id:'b',average:80,count:4},{_id:'c',average:45,count:1}],'b');
 assert.deepEqual(rows.map(r=>r.rank),[1,1,3,null]);assert.equal(rows.find(r=>r.self).score,80);
 assert.ok(rows.every(r=>!('name'in r)&&!('_id'in r)));assert.equal(rows.at(-1).attempts,0);
});
