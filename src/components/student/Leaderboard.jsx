import { useEffect, useState } from "react";
import { Trophy, Users, ArrowLeft, ArrowRight, ChevronRight, RefreshCw } from "lucide-react";
import api from "../../utils/api";
export default function Leaderboard({compact=false,onOpen}){
 const [page,setPage]=useState(1),[data,setData]=useState(null),[error,setError]=useState(""),[loading,setLoading]=useState(true),[reload,setReload]=useState(0);
 useEffect(()=>{let live=true;setLoading(true);setError("");api.courses.community(page,compact?5:20).then(d=>{if(live)setData(d)}).catch(()=>{if(live)setError("Couldn't load the leaderboard. Try again.");}).finally(()=>{if(live)setLoading(false)});return()=>{live=false};},[page,compact,reload]);
 const rows=data?.entries||[];
 return <section className={compact?"community-panel":"leaderboard-page"}>
  <div className="studio-section-head"><div><h2>{compact?"Community ranking":"Student leaderboard"}</h2><p>Average verified assessment score</p></div><Trophy size={21}/></div>
  {!compact&&<div className="leaderboard-summary"><div><span>Registered students</span><strong>{data?.total??"—"}</strong></div><div><span>Ranked students</span><strong>{data?.ranked??"—"}</strong></div><div><span>Your position</span><strong>{data?.ownRank?"#"+data.ownRank:"Unranked"}</strong></div><div><span>Your average</span><strong>{data?.own?.score!=null?data.own.score+"%":"—"}</strong></div></div>}
  {loading&&!data?<p role="status">Loading scores…</p>:error?<p role="alert">{error} <button onClick={()=>setReload(v=>v+1)}>Retry</button></p>:!rows.length?<p>No registered students yet.</p>:
   compact?<ol>{rows.map(row=><li key={row.alias} className={row.self?"self":""}><b>{row.rank??"—"}</b><span>{row.self?"You":row.alias}</span><strong>{row.score!=null?row.score+"%":"Unranked"}</strong></li>)}</ol>:
   <div className="leaderboard-table-wrap"><table className="leaderboard-table"><thead><tr><th>Rank</th><th>Student</th><th>Assessments</th><th>Average score</th></tr></thead><tbody>{rows.map(row=><tr key={row.alias} className={row.self?"leaderboard-self":""}><td>{row.rank?"#"+row.rank:"—"}</td><td>{row.self?"You":row.alias}</td><td>{row.attempts}</td><td>{row.score!=null?row.score+"%":"Not yet ranked"}</td></tr>)}</tbody></table></div>}
  {compact&&<><p>{data?.ownRank?"Your rank: #"+data.ownRank:"Complete a verified assessment to receive a rank."}</p><button className="premium-outline" onClick={onOpen}>View all {data?.total??""} students <ChevronRight size={15}/></button></>}
  {!compact&&<><div className="leaderboard-pagination"><button className="premium-outline" disabled={loading||page===1} onClick={()=>setPage(p=>p-1)}><ArrowLeft size={16}/> Previous</button><span>Page {data?.page??page} of {data?.pages??1}</span><button className="premium-outline" disabled={loading||page>=(data?.pages??1)} onClick={()=>setPage(p=>p+1)}>Next <ArrowRight size={16}/></button><button className="premium-outline" disabled={loading} onClick={()=>setReload(v=>v+1)} aria-label="Refresh scores"><RefreshCw size={16}/></button></div><p className="leaderboard-note">All registered student accounts are included. Learners without a completed three-stage assessment are unranked. Rankings use stored verified scores, not study time. Equal averages share a rank. Peer identities are anonymous; scores across different topics and difficulty levels are not standardized.</p></>}
 </section>;
}
