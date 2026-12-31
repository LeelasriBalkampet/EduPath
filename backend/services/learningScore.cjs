// A versioned, reproducible learning indicator, not proof of mastery.
const METHOD = 'weighted-30-30-40-v1';
const THREE_STAGE = 'mcq-confidence-written-rubric';
const SUMMARY_FIELDS = 'studentId topic completedAt score initialScore verificationScore writtenScore evidenceMethod verificationStatus scoreMethod';
const valid = n => typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= 100;
const fullEvidence = a => a.evidenceMethod === THREE_STAGE && [a.initialScore,a.verificationScore,a.writtenScore].every(valid);
const weightedScore = (concept, application, written) => Math.round((3*concept+3*application+4*written)/10);
const baseStrength = score => score < 50 ? 'weak' : score < 70 ? 'average' : 'strong';
const sufficientSkills = a => fullEvidence(a) && a.verificationScore >= 50 && a.writtenScore >= 50;
const topicKey = topic => String(topic || '').trim().toLowerCase();
function projectAttempt(a) {
    const original = a.score;
    const full = fullEvidence(a);
    const score = full ? weightedScore(a.initialScore,a.verificationScore,a.writtenScore) : original;
    const strength = baseStrength(score) === 'strong' && !sufficientSkills(a) ? 'average' : baseStrength(score);
    return {...a, score, recordedScore:original, learningScoreMethod:full?METHOD:'earlier-quiz', strength,
        needsReview:strength !== 'strong'};
}
// A topic uses all valid recorded attempts. A strong label also requires recent
// three-stage evidence of both application and reasoning; a legacy MCQ alone
// never establishes strong understanding.
function summarizeTopic(topic, attempts) {
    const sorted = attempts.filter(a=>valid(a.score)).sort((a,b)=>new Date(b.completedAt)-new Date(a.completedAt));
    if (!sorted.length) return null;
    const projected = sorted.map(projectAttempt);
    const full = projected.filter(fullEvidence);
    const latest = full[0];
    const averageScore = Math.round(projected.reduce((sum,a)=>sum+a.score,0)/projected.length);
    const strength = baseStrength(averageScore)==='strong' && (!latest || !sufficientSkills(latest))?'average':baseStrength(averageScore);
    return {topic, averageScore,totalAttempts:projected.length,lastAttempt:sorted[0].completedAt,strength,
        fullAttempts:full.length, latestApplicationScore:latest?.verificationScore,latestWrittenScore:latest?.writtenScore,
        evidenceNote:!latest?'Earlier quiz only; complete three stages to establish strong understanding.':
            !sufficientSkills(latest)?'Latest three-stage attempt: application and written reasoning must both reach 50% for a strong topic.':null};
}
function summarizeTopics(profile=[],attempts=[]) {
    const groups=new Map();
    for(const a of attempts) {
        const key=topicKey(a.topic);
        if(!key||!valid(a.score))continue;
        const g=groups.get(key)||[];g.push(a);groups.set(key,g);
    }
    const result=[];
    for(const g of groups.values())result.push(summarizeTopic(g[0].topic,g));
    for(const t of profile||[])if(!groups.has(topicKey(t.topic))&&valid(t.averageScore)&&t.totalAttempts>0){
        const row=typeof t.toObject==='function'?t.toObject():t;
        result.push({...row,strength:baseStrength(t.averageScore)==='strong'?'average':baseStrength(t.averageScore),fullAttempts:0,evidenceNote:'Earlier topic summary; complete three stages to establish strong understanding.'});
    }
    return result;
}
// Equivalent MongoDB aggregation expression for community rankings: all users
// are ranked on the same read-time projection, without loading written answers.
const mongoFullEvidence = {$and:[{$eq:['$evidenceMethod',THREE_STAGE]},...['initialScore','verificationScore','writtenScore'].flatMap(k=>[{$isNumber:'$'+k},{$gte:['$'+k,0]},{$lte:['$'+k,100]}])]};
const mongoLearningScore = {$cond:[mongoFullEvidence,{$floor:{$add:[0.5,{$divide:[{$add:[{$multiply:['$initialScore',3]},{$multiply:['$verificationScore',3]},{$multiply:['$writtenScore',4]}]},10]}]}},'$score']};
module.exports={METHOD,THREE_STAGE,SUMMARY_FIELDS,fullEvidence,weightedScore,projectAttempt,summarizeTopic,summarizeTopics,mongoFullEvidence,mongoLearningScore};
