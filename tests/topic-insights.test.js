import test from "node:test";
import assert from "node:assert/strict";
import { topicStrength, topicInsights } from "../src/utils/topicInsights.js";

test("original weak, average and strong score boundaries are unchanged",()=>{
  assert.deepEqual([0,49,50,69,70,100].map(topicStrength),["weak","weak","average","average","strong","strong"]);
});

test("saved profile scores are used, recent assessment history fills missing topics only",()=>{
  const profile=[{topic:"SQL",averageScore:43,totalAttempts:3,strength:"weak"},{topic:"Arrays",averageScore:75,totalAttempts:2},{topic:"Not attempted",averageScore:0,totalAttempts:0}];
  const events=[{type:"assessment",topic:"SQL",score:100},{type:"assessment",topic:"Operating systems",score:0,at:"2026-12-30"},{type:"assessment",topic:"Operating systems",score:60,at:"2026-12-31"},{type:"lesson",topic:"Physics",score:0},{type:"assessment",topic:"Invalid",score:null}];
  const rows=topicInsights(profile,events);
  assert.deepEqual(rows.map(t=>[t.topic,t.averageScore,t.strength,t.totalAttempts,t.source]),[
    ["Operating systems",30,"weak",2,"history"],
    ["SQL",43,"weak",3,"profile"],
    ["Arrays",75,"strong",2,"profile"]
  ]);
  assert.equal(rows[0].lastAttempt,"2026-12-31");
});

test("unassessed topics do not appear as weaknesses and invalid scores never become zero",()=>{
  assert.deepEqual(topicInsights([{topic:"No exams",averageScore:0,totalAttempts:0}],[{type:"tutor",topic:"Data structures",score:0},{type:"assessment",topic:"Bad",score:-1}]),[]);
});

test("server evidence gate overrides a high topic average",()=>{
  const [row]=topicInsights([{topic:"SQL",averageScore:85,totalAttempts:2,strength:"average",latestWrittenScore:25,latestApplicationScore:100}],[]);
  assert.equal(row.strength,"average");
  const [history]=topicInsights([],[{type:"assessment",topic:"SQL",score:85,learningScoreMethod:"weighted-30-30-40-v1",writtenScore:25,verificationScore:100,at:"2026-12-31"}]);
  assert.equal(history.strength,"average");
});
