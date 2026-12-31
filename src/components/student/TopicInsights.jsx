import { useMemo, useState } from "react";
import { AlertTriangle, ArrowRight, BookOpen, CheckCircle2, Target, TrendingUp } from "lucide-react";
import { STRENGTH_LABELS, topicInsights } from "../../utils/topicInsights";

const GROUPS = [
  {key:"weak", label:"Weak topics", range:"Below 50%", Icon:AlertTriangle},
  {key:"average", label:"Needs practice", range:"50–69% or evidence gap", Icon:TrendingUp},
  {key:"strong", label:"Strong topics", range:"70%+ & skills ≥50%", Icon:CheckCircle2}
];
export default function TopicInsights({student,events=[],compact=false,initialFilter="all",unavailable=false,onOpen,onPractice,onRevision}) {
  const [filter,setFilter]=useState(initialFilter);
  const topics=useMemo(()=>topicInsights(student?.topicScores,events),[student?.topicScores,events]);
  const counts=Object.fromEntries(GROUPS.map(g=>[g.key,topics.filter(t=>t.strength===g.key).length]));
  const priority=topics.filter(t=>t.strength!=="strong");
  const visible=compact?priority.slice(0,3):topics.filter(t=>filter==="all"||t.strength===filter);
  return <section className={"topic-insights "+(compact?"topic-insights-compact":"topic-insights-full")} aria-label="Weak topic detection">
    <header className="topic-insights-heading">
      <div><div className="topic-insights-title"><span className="topic-title-icon"><Target size={21}/></span><h2>Weak topic detection</h2></div>
        <p>Find the topics that need attention, based on your learning scores and evidence of understanding.</p></div>
      {compact?<button className="topic-insights-link" onClick={()=>onOpen("all")}>View all topics <ArrowRight size={16}/></button>:<button className="premium-outline" onClick={()=>onRevision("")}>Revision plans <BookOpen size={16}/></button>}
    </header>
    <div className="topic-insights-summary">
      {GROUPS.map(({key,label,range,Icon})=><button key={key} className={"topic-stat topic-"+key} aria-pressed={!compact?filter===key:undefined} onClick={()=>compact?onOpen(key):setFilter(filter===key?"all":key)}>
        <span><Icon size={17}/>{label}</span><strong>{counts[key]}</strong><small>{range}</small>
      </button>)}
    </div>
    {!compact&&<div className="topic-filters" aria-label="Filter assessed topics">{[["all","All topics"],...GROUPS.map(g=>[g.key,g.label])].map(([key,label])=><button key={key} aria-pressed={filter===key} onClick={()=>setFilter(key)}>{label}</button>)}</div>}
    {visible.length>0?<div className="topic-insights-list">
      {!compact&&<div className="topic-list-label"><span>Topic & assessment history</span><span>Average learning score</span></div>}
      {visible.map(t=><article className={"topic-insight-row topic-"+t.strength} key={t.topic}>
        <div className="topic-row-main"><span className="topic-status-label">{STRENGTH_LABELS[t.strength]}</span><h3>{t.topic}</h3><small>{t.totalAttempts} recorded attempt{t.totalAttempts===1?"":"s"}{t.source==="history"?" · Recent history":""}</small>
          {t.latestWrittenScore!=null&&<small className="block">Latest application: {t.latestApplicationScore}% · Written reasoning: {t.latestWrittenScore}%</small>}{t.evidenceNote&&<small className="block">{t.evidenceNote}</small>}
          <div className="topic-score-track" role="progressbar" aria-label={t.topic+" average score"} aria-valuenow={t.averageScore} aria-valuemin={0} aria-valuemax={100}><span style={{width:t.averageScore+"%"}}/></div>
        </div>
        <strong className="topic-score">{t.averageScore}%</strong>
        <div className="topic-row-actions"><button className="topic-practice-button" onClick={()=>onPractice(t.topic)}> {t.strength==="strong"?"Practice again":"Practice / review"} <ArrowRight size={14}/></button>{!compact&&t.strength!=="strong"&&<button className="topic-plan-link" onClick={()=>onRevision(t.topic)}>Revision plan</button>}</div>
      </article>)}
    </div>:<div className="topic-insights-empty">
      {topics.length===0?<><Target size={24}/><div><strong>{unavailable?"Assessment history couldn’t be loaded.":"No assessed topics yet."}</strong><p>{unavailable?"Refresh your dashboard to try again.":"Complete all three stages of an assessment. EduPath will automatically classify the topic using your recorded score."}</p></div><button className="premium-outline" onClick={()=>onPractice("")}>Take assessment <ArrowRight size={15}/></button></>:compact?<><CheckCircle2 size={24}/><div><strong>No weak or practice-priority topics right now.</strong><p>Keep practicing to check your understanding across subjects.</p></div></>:<><CheckCircle2 size={24}/><div><strong>No topics in this category.</strong><p>Choose another filter to see your recorded topics.</p></div><button className="premium-outline" onClick={()=>setFilter("all")}>All topics</button></>}
    </div>}
    <p className="topic-insights-note">Topic averages use completed assessments. Three-stage scores combine concept 30%, application 30%, and written reasoning 40%; earlier quiz scores retain their original marks. Strong topics require an average of at least 70% and at least 50% in both application and reasoning on the latest three-stage attempt. These are learning indicators, not proof of mastery.</p>
  </section>;
}
