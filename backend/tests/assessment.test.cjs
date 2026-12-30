const test = require('node:test');
const assert = require('node:assert/strict');
const { parseQuestions, publicQuestions, randomizeQuestions, grade, assessmentResult } = require('../services/assessment.cjs');
const { resourcesFor, checkCatalogue, search, presentLegacyResource, safeHttps } = require('../services/resources.cjs');
const q = { _id:'1', text:'What is 3 + 5?', options:['5','8','10','11'], correctAnswer:1, explanation:'3 + 5 = 8' };
const q2 = { ...q, _id:'2', text:'What is 1 + 2?', options:['2','3','4','5'] };
test('Valid AI output accepted and duplicates rejected', () => {
    assert.equal(parseQuestions(JSON.stringify([q]), 1).length,1);
    assert.throws(() => parseQuestions(JSON.stringify([q,q]),2), /duplicate/);
    assert.throws(() => parseQuestions(JSON.stringify([{...q, correctAnswer: 4}]),1), /Invalid/);
    assert.throws(() => parseQuestions(JSON.stringify([{...q, options:['a','a','b','c']}]),1), /Invalid/);
    assert.throws(() => parseQuestions('invalid',1));
});
test('Student payload does not contain correctAnswer or explanations', () => {
    const [safe] = publicQuestions([q]);
    assert.equal(safe.correctAnswer,undefined); assert.equal(safe.explanation,undefined);
});
test('Randomization preserves correct answer and all question IDs', () => {
    for (let i=0;i<20;i++) {
        const randomized = randomizeQuestions([q,q2]);
        assert.equal(randomized.length,2);
        for (const item of randomized) assert.equal(item.options[item.correctAnswer], item._id === '1'?'8':'3');
    }
});
test('Reject incomplete, duplicate, foreign, negative, and out-of-range answers', () => {
    const correct = { questionId:'1', selectedAnswer:1 };
    const other = { questionId:'2', selectedAnswer:1 };
    for (const answers of [[correct],[correct,correct],[correct,{...other,questionId:'x'}],[correct,{...other,selectedAnswer:-1}],[correct,{...other,selectedAnswer:4}],[correct,{...other,selectedAnswer:'1'}]]) {
        assert.throws(() => grade([q,q2],answers));
    }
    assert.equal(grade([q,q2],[correct,other]).score,100);
});
test('Lower follow-up score reduces mastery without declaring cheating', () => {
    const initial = grade([q,q2],[{questionId:'1',selectedAnswer:1},{questionId:'2',selectedAnswer:1}]);
    const verification = grade([q,q2],[{questionId:'1',selectedAnswer:0},{questionId:'2',selectedAnswer:1}]);
    assert.deepEqual(assessmentResult(initial,verification), {score:50,initialScore:100,verificationScore:50,needsReview:true,correctAnswers:3,totalQuestions:4});
});
test('Only fixed catalogue URLs are checked; no arbitrary network request', async () => {
    let called=0;
    assert.equal(await checkCatalogue('http://127.0.0.1:5000',async()=>{called++;}),false);
    assert.equal(called,0);
});
test('Relevant checked resource and explicitly labelled search fallback', async () => {
    const fake = async (url, options) => { assert.equal(url,'https://www.postgresql.org/docs/current/tutorial.html'); assert.equal(options.redirect,'manual'); return new Response('<html></html>',{status:200,headers:{'content-type':'text/html'}}); };
    const resources = await resourcesFor('SQL joins','practice INNER JOIN',fake);
    assert.equal(resources[0].sourceType,'checked');
    assert.match(resources[0].url,/postgresql/);
    assert.equal(resources[1].sourceType,'search');
    assert.match(decodeURIComponent(resources[1].url),/SQL joins practice INNER JOIN/);
});
test('404, redirect or timeout uses topical search instead of invented URL', async () => {
    for (const fake of [async()=>new Response('',{status:404}),async()=>new Response('',{status:302}),async()=>{throw new Error('timeout');}]) {
        const resources = await resourcesFor('SQL joins','practice',fake);
        assert.equal(resources.length,2); assert.ok(resources.every(r=>r.sourceType==='search'));
        assert.ok(resources.every(r=>decodeURIComponent(r.url).includes('SQL joins')));
    }
});
test('Legacy broken URLs replaced with labelled search; trusted manual link preserved', () => {
    const old=presentLegacyResource({title:'wrong',url:'javascript:alert(1)',type:'video',completed:true},'Java');
    assert.equal(old.sourceType,'search'); assert.equal(old.completed,true); assert.match(old.url,/youtube.com\/results/);
    const manual={title:'Admin link',url:'https://example.com/lesson',sourceType:'manual'};
    assert.deepEqual(presentLegacyResource(manual,'Java'),manual);
    assert.equal(safeHttps('https://user:pass@example.com/'),false);
    assert.equal(safeHttps('javascript:alert(1)'),false);
    assert.match(search('a & b','video').url,/a%20%26%20b/);
});
test('Mongoose schemas preserve distinct snapshot IDs and answer keys', async () => {
    const mongoose = require('mongoose');
    const Session = require('../models/AssessmentSession.cjs');
    const id = new mongoose.Types.ObjectId();
    const session = new Session({ studentId:id, quizId:id, expiresAt:new Date(Date.now()+10000), initialQuestions:[{ ...q, _id: undefined }] });
    await session.validate();
    assert.ok(session.initialQuestions[0]._id);
    assert.equal(session.initialQuestions[0].correctAnswer,1);
});
