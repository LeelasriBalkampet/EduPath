const test=require('node:test'),assert=require('node:assert/strict');
const {METHOD,THREE_STAGE,weightedScore,projectAttempt,summarizeTopic,summarizeTopics}=require('../services/learningScore.cjs');
const full=(i,a,w,completedAt='2026-12-31')=>({topic:'SQL',score:Math.min(i,a,w),initialScore:i,verificationScore:a,writtenScore:w,evidenceMethod:THREE_STAGE,completedAt});
test('weights reflect all evidence; original historical records stay unchanged',()=>{
 const old=full(80,60,0),copy={...old};
 const projected=projectAttempt(old);
 assert.equal(weightedScore(80,60,0),42);
 assert.equal(projected.score,42);assert.equal(projected.recordedScore,0);assert.equal(projected.learningScoreMethod,METHOD);
 assert.deepEqual(old,copy);
 assert.equal(weightedScore(80,70,50),65);
 assert.equal(projectAttempt(full(0,0,0)).score,0);
});
test('strong score requires separate application and reasoning evidence',()=>{
 assert.equal(projectAttempt(full(100,100,25)).score,70);
 assert.equal(projectAttempt(full(100,100,25)).strength,'average');
 assert.equal(projectAttempt(full(100,25,100)).strength,'average');
 assert.equal(projectAttempt(full(100,70,50)).strength,'strong');
 assert.equal(projectAttempt(full(100,100,0)).score,60);
 assert.equal(projectAttempt({score:100}).strength,'average');
 assert.equal(projectAttempt({...full(100,100,0),writtenScore:null}).learningScoreMethod,'earlier-quiz');
});
test('topic average uses saved evidence, latest skill gap blocks strong; older profile fallback is preserved',()=>{
 const attempts=[full(100,100,100,'2026-12-30'),full(100,100,25)];
 const t=summarizeTopic('SQL',attempts);
 assert.equal(t.averageScore,85);assert.equal(t.strength,'average');assert.equal(t.latestWrittenScore,25);
 const summaries=summarizeTopics([{topic:'sql',averageScore:1,totalAttempts:2},{topic:'Physics',averageScore:90,totalAttempts:2}],attempts);
 assert.equal(summaries.length,2);assert.equal(summaries[0].averageScore,85);assert.equal(summaries[1].averageScore,90);assert.equal(summaries[1].strength,'average');
});
