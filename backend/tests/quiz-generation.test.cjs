const test=require('node:test'),assert=require('node:assert/strict');
const {generateQuizQuestions}=require('../services/aiService.cjs');
const question=i=>({text:'Applied operating system question '+i,options:['A','B','C','D'],correctAnswer:2,explanation:'C applies.'});
test('Medium assessment batches into four questions, retries invalid JSON and preserves exact count',async()=>{
 let calls=0;
 const result=await generateQuizQuestions('Operating system','medium',8,[],async(prompt,validate)=>{
  calls++;
  if(calls===1)return '[{"text":"incomplete"';
  const offset=calls===2?0:4;
  assert.match(prompt,/exactly 4 NEW/);
  const raw=JSON.stringify(Array.from({length:4},(_,i)=>question(i+offset)));
  return validate(raw);
 });
 assert.equal(calls,3);assert.equal(result.length,8);assert.equal(new Set(result.map(q=>q.text)).size,8);
});
test('Repeated questions across batches are rejected rather than saved',async()=>{
 let calls=0;
 await assert.rejects(()=>generateQuizQuestions('OS','hard',8,[],async()=>{calls++;return JSON.stringify([0,1,2,3].map(question));}),/Repeated/);
 assert.equal(calls,3);
});
