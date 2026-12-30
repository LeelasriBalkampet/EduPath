const {createHmac}=require('node:crypto');
// Everyone is represented, but peer identities remain pseudonymous. No names,
// emails, raw user IDs or answer details are sent to other students.
function rankStudents(users,scores,viewerId){
 const byId=new Map(scores.map(s=>[String(s._id),s]));
 const alias=id=>'Learner '+createHmac('sha256',process.env.JWT_SECRET||'local-edupath-ranking').update(id).digest('hex').slice(0,8).toUpperCase();
 const entries=users.map(u=>{
  const id=String(u._id),s=byId.get(id),scored=s&&Number.isFinite(s.average)&&s.count>0;
  return {alias:alias(id),self:id===String(viewerId),score:scored?Math.round(s.average*10)/10:null,attempts:scored?s.count:0,rank:null};
 }).sort((a,b)=>(b.score??-1)-(a.score??-1)||a.alias.localeCompare(b.alias));
 let previous=null,rank=null;
 entries.forEach((r,i)=>{if(r.score===null)return;if(r.score!==previous){rank=i+1;previous=r.score;}r.rank=rank;});
 return entries;
}
module.exports={rankStudents};
