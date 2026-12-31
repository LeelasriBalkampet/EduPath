// Keep the original EduPath topic thresholds aligned with the backend.
export function topicStrength(score) {
  return score < 50 ? "weak" : score < 70 ? "average" : "strong";
}
export const STRENGTH_LABELS = {weak:"Weak",average:"Needs practice",strong:"Strong"};
const validScore = value => typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 100;

// Use the persistent profile summary wherever it is available. The activity
// feed can fill gaps for older/imported records without modifying the database
// or double-counting the same assessment. Never treat unassessed topics as weak.
export function topicInsights(profile = [], events = []) {
  const byTopic = new Map();
  for (const row of profile || []) {
    if (typeof row.topic !== "string" || !row.topic.trim() || !validScore(row.averageScore) || !(row.totalAttempts > 0)) continue;
    byTopic.set(row.topic, {...row, strength: ["weak","average","strong"].includes(row.strength)?row.strength:topicStrength(row.averageScore), source:"profile"});
  }
  const missing = new Map();
  for (const event of events || []) {
    if (event.type !== "assessment" || typeof event.topic !== "string" || !event.topic.trim() || !validScore(event.score) || byTopic.has(event.topic)) continue;
    const summary = missing.get(event.topic) || {sum:0,totalAttempts:0,lastAttempt:event.at,latestFull:null};
    summary.sum += event.score;
    summary.totalAttempts++;
    if (Date.parse(event.at) > Date.parse(summary.lastAttempt)) summary.lastAttempt=event.at;
    if(event.learningScoreMethod==="weighted-30-30-40-v1"&&(!summary.latestFull||Date.parse(event.at)>Date.parse(summary.latestFull.at)))summary.latestFull=event;
    missing.set(event.topic,summary);
  }
  for (const [topic,row] of missing) {
    const averageScore=Math.round(row.sum/row.totalAttempts);
    const latest=row.latestFull;
    const gated=averageScore>=70&&(!latest||latest.verificationScore<50||latest.writtenScore<50);
    byTopic.set(topic,{topic,averageScore,totalAttempts:row.totalAttempts,lastAttempt:row.lastAttempt,strength:gated?"average":topicStrength(averageScore),source:"history",latestApplicationScore:latest?.verificationScore,latestWrittenScore:latest?.writtenScore,evidenceNote:!latest?"Complete a three-stage assessment to establish strong understanding.":gated?"Application and written reasoning must both reach 50%.":null});
  }
  return [...byTopic.values()].sort((a,b)=>a.averageScore-b.averageScore || a.topic.localeCompare(b.topic));
}
