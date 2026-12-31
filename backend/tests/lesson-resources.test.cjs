const test=require('node:test'),assert=require('node:assert/strict');
const {buildCourse,courseSummary}=require('../services/course.cjs');
const {lessonResources,overviewResources,recommendResources,resourceKey,validateCandidate}=require('../services/discovery.cjs');
const osTopic='Operating Systems';
test('OS lessons have different direct chapter PDFs, while general textbook appears only once',async()=>{
 const titles=['Processes','CPU Scheduling','Memory Management','Deadlocks','File Systems'];
 const raw=titles.map(title=>({title,objective:'Understand '+title,explanation:'Study the specific topic.'}));
 let index=0;
 const lessons=await buildCourse({topic:osTopic,language:'en',level:'beginner',count:titles.length},async()=>JSON.stringify(raw.slice(index,index+=4)));
 const links=lessons.flatMap(l=>l.resources.map(r=>r.url));
 assert.ok(lessons.every(l=>l.resources.length));
 assert.equal(new Set(links.map(resourceKey)).size,links.length);
 assert.ok(lessons[1].resources.some(r=>r.url.endsWith('cpu-sched.pdf')));
 assert.ok(lessons[3].resources.some(r=>r.url.endsWith('threads-bugs.pdf')));
 assert.ok(overviewResources(osTopic,'en').some(r=>r.url.endsWith('/OSTEP/')));
 assert.ok(links.every(url=>!url.endsWith('/OSTEP/')));
});
test('Legacy repeated broad resources disappear from lesson lists without deleting manual records',()=>{
 const broad={title:'SQL full course',url:'https://www.youtube.com/watch?v=HXV3zeQKqGY',sourceType:'curated',language:'en'};
 const chapter={title:'PostgreSQL — joins between tables',url:'https://www.postgresql.org/docs/current/tutorial-join.html',sourceType:'curated',language:'en'};
 const manual={title:'Teacher link',url:'https://example.org/notes',sourceType:'manual'};
 const c={topic:'SQL',language:'en',lessons:[{_id:'a',title:'Joins',resources:[broad,chapter,manual]},{_id:'b',title:'Aggregate functions',resources:[broad,chapter]},{_id:'c',title:'Joins practice',resources:[broad,chapter]}]};
 const result=courseSummary(c,null);
 assert.ok(result.courseResources.some(r=>r.url===broad.url));
 assert.ok(result.lessons.every(l=>l.resources.filter(r=>r.url===broad.url).every(r=>r.topicMatch===false)));
 assert.equal(result.lessons[0].resources[2].topicMatch,true);
 assert.equal(result.lessons[1].resources[1].topicMatch,false);
 assert.equal(result.lessons[2].resources[1].topicMatch,false);
 const links=result.lessons.flatMap(l=>[...l.resources.filter(r=>r.topicMatch),...l.recommendedResources]).map(r=>resourceKey(r.url));
 assert.equal(new Set(links).size,links.length);
 assert.equal(new Set(result.lessons.flatMap(l=>l.searchResources.map(r=>r.url))).size,6);
});
test('Strict lookup rejects broad tutorial title for a specific lesson',async()=>{
 const mock=async()=>new Response('<html lang="en"><title>Python Tutorial</title></html>',{headers:{'content-type':'text/html'}});
 assert.equal(await validateCandidate('https://docs.python.org/3/tutorial/','Python','Loops',mock,'en',true),null);
 const refs=await recommendResources('Python','Loops','en',async()=>Response.json({query:{pages:[{ns:0,title:'Python',fullurl:'https://en.wikipedia.org/wiki/Python_(programming_language)'}]}}),'');
 assert.ok(refs.length);assert.ok(refs.every(r=>!r.url.includes('wikipedia.org')));
});
test('Regional full course is a separate reference; discovery is specific rather than repeating it',()=>{
 assert.equal(lessonResources('Operating Systems','CPU Scheduling','te').length,0);
 assert.ok(overviewResources('Operating Systems','te').some(r=>r.url.includes('WpdKyLXa9SU')));
});
