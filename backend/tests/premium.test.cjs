const test=require('node:test'),assert=require('node:assert/strict'),express=require('express');
const {curatedResources,candidateUrl,validateCandidate}=require('../services/discovery.cjs');
test('Direct resource selection prefers relevant lesson and never uses a generic search URL',()=>{
 const direct=curatedResources('SQL','Joins');
 assert.ok(direct[0].url.includes('tutorial-join'));
 assert.ok(direct.some(r=>r.url==='https://www.youtube.com/watch?v=HXV3zeQKqGY'));
 assert.equal(candidateUrl('https://www.youtube.com/results?search_query=sql'),null);
 assert.equal(candidateUrl('https://127.0.0.1/'),null);
 assert.equal(candidateUrl('https://docs.python.org.attacker.example/3/tutorial'),null);
 assert.equal(candidateUrl('https://www.youtube.com/watch?v=HXV3zeQKqGY&feature=share'),'https://www.youtube.com/watch?v=HXV3zeQKqGY');
});
test('Live links require a reachable page with relevant title or video metadata',async()=>{
 const mock=(title)=>async()=>new Response('<html><title>'+title+'</title></html>',{headers:{'content-type':'text/html'}});
 assert.equal(await validateCandidate('https://docs.python.org/3/tutorial/','Python','Loops',mock('Page Not Found')),null);
 assert.ok(await validateCandidate('https://docs.python.org/3/tutorial/','Python','Loops',mock('Python Tutorial')));
 assert.equal(await validateCandidate('https://docs.python.org/3/tutorial/','Python','Loops',async()=>new Response('',{status:302})),null);
 const video=await validateCandidate('https://www.youtube.com/watch?v=HXV3zeQKqGY','SQL','Joins',async()=>Response.json({title:'SQL course',author_name:'freeCodeCamp'}));
 assert.equal(video.type,'video');
});
test('Unified login selects stored role, never accepts a client-supplied role',async t=>{
 process.env.JWT_SECRET='test-secret-not-for-production-12345';
 const key=require.resolve('../models/User.cjs');
 const user={_id:'abc',email:'admin@example.com',role:'admin',name:'Test',comparePassword:async p=>p==='password',suggestedResources:[],topicScores:[]};
 require.cache[key]={id:key,filename:key,loaded:true,exports:{findOne:async filter=>{assert.deepEqual(filter,{email:'admin@example.com'});return user;}}};
 const authKey=require.resolve('../middleware/auth.cjs');require.cache[authKey]={id:authKey,filename:authKey,loaded:true,exports:{authenticate:(req,res,next)=>next()}};
 const app=express();app.use(express.json());app.use('/auth',require('../routes/auth.cjs'));
 const server=app.listen(0,'127.0.0.1');await new Promise(r=>server.on('listening',r));t.after(()=>server.close());
 const call=data=>fetch('http://127.0.0.1:'+server.address().port+'/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
 const login=await call({email:user.email,password:'password'});assert.equal(login.status,200);assert.equal((await login.json()).user.role,'admin');
 const role=await call({email:user.email,password:'password',role:'student'});assert.equal((await role.json()).user.role,'admin');
 const wrong=await call({email:user.email,password:'wrong'});assert.equal(wrong.status,401);
});
