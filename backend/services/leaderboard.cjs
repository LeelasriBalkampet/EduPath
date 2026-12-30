const {createHmac}=require('node:crypto');
const topicKey=topic=>String(topic||'').trim().toLowerCase();
const validScore=n=>typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=100;
const validCount=n=>Number.isSafeInteger(n)&&n>0;
// Raw attempts are authoritative. A retained profile summary is used only for
// topics with no attempt history, so old data is included without double-counting.
function rankStudents(users,scores,viewerId){
 const groups=new Map();
 for(const s of scores){
  const id=String(s._id?.studentId??s._id), topic=topicKey(s._id?.topic??s.topic);
  if(!validScore(s.average)||!validCount(s.count))continue;
  const g=groups.get(id)||{sum:0,count:0,verified:0,legacy:0,profile:0,topics:new Set(),allTopics:false};
  const verified=Math.max(0,Math.min(s.count,Number.isSafeInteger(s.verified)?s.verified:0));
  g.sum+=s.average*s.count;g.count+=s.count;g.verified+=verified;g.legacy+=s.count-verified;
  if(topic)g.topics.add(topic);else g.allTopics=true;
  groups.set(id,g);
 }
 const alias=id=>'Learner '+createHmac('sha256',process.env.JWT_SECRET||'local-edupath-ranking').update(id).digest('hex').slice(0,8).toUpperCase();
 const entries=users.map(u=>{
  const id=String(u._id),g=groups.get(id)||{sum:0,count:0,verified:0,legacy:0,profile:0,topics:new Set(),allTopics:false};
  const counted=new Set(g.topics);
  if(!g.allTopics)for(const t of u.topicScores||[]){
   const topic=topicKey(t.topic);
   if(!topic||counted.has(topic)||!validScore(t.averageScore)||!validCount(t.totalAttempts))continue;
   counted.add(topic);g.sum+=t.averageScore*t.totalAttempts;g.count+=t.totalAttempts;g.profile+=t.totalAttempts;
  }
  const name=typeof u.name==='string'?u.name.trim().slice(0,100):'';
  return {alias:alias(id),name:name||alias(id),self:id===String(viewerId),score:g.count?Math.round(g.sum/g.count*10)/10:null,attempts:g.count,verifiedAttempts:g.verified,legacyAttempts:g.legacy,profileAttempts:g.profile,rank:null};
 }).sort((a,b)=>(b.score??-1)-(a.score??-1)||a.name.localeCompare(b.name)||a.alias.localeCompare(b.alias));
 let previous=null,rank=null;
 entries.forEach((r,i)=>{if(r.score===null)return;if(r.score!==previous){rank=i+1;previous=r.score;}r.rank=rank;});
 return entries;
}
module.exports={rankStudents};
