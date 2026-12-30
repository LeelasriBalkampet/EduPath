import { useMemo, useState, useEffect } from "react";
import { ArrowUpRight, ArrowRight, ArrowLeft, CalendarDays, BookOpen, ClipboardCheck, Flame, Sparkles, Target, ChevronRight, Clock, MessageCircle, Users, Check, Trophy } from "lucide-react";
import { Area, AreaChart, CartesianGrid, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";
import hero from "../../assets/learning-hero.webp";
import CourseArt from "../ui/CourseArt";
import api from "../../utils/api";
import { calendarDays, dayKey, groupActivity, currentStreak, nextLesson } from "../../utils/activity";

const courseColors=["lavender","yellow","blue","mint","pink"];
function Progress({value=0}){return <div className="studio-track"><div style={{width:Math.max(0,Math.min(100,value))+"%"}}/></div>}
function Calendar({events,studyDays,unavailable}){
  const now=new Date();
  const [month,setMonth]=useState(()=>new Date(now.getFullYear(),now.getMonth(),1));
  const [selected,setSelected]=useState(dayKey(now));
  const earliest=new Date(now.getFullYear(),now.getMonth()-11,1);
  const days=useMemo(()=>mergeDays(events,studyDays),[events,studyDays]);
  const monthPrefix=dayKey(month).slice(0,7);
  const activeDays=Object.keys(days).filter(d=>d.startsWith(monthPrefix)).length;
  const selectedDay=days[selected];
  function move(offset){const d=new Date(month.getFullYear(),month.getMonth()+offset,1);setMonth(d);setSelected(dayKey(d));}
  return <section className="activity-panel"><div className="activity-head"><h3><CalendarDays size={18}/> Learning activity</h3><span className="activity-month-count">{unavailable?"—":activeDays} active day{activeDays===1?"":"s"}</span></div>
    <div className="calendar-navigation"><button disabled={month<=earliest} aria-label="Previous month" onClick={()=>move(-1)}><ArrowLeft size={16}/></button><strong>{month.toLocaleDateString(undefined,{month:"long",year:"numeric"})}</strong><button disabled={month.getFullYear()===now.getFullYear()&&month.getMonth()===now.getMonth()} aria-label="Next month" onClick={()=>move(1)}><ArrowRight size={16}/></button></div>
    <div className="activity-calendar" aria-label="Learning activity calendar">{["S","M","T","W","T","F","S"].map((d,i)=><span className="calendar-weekday" key={i}>{d}</span>)}{calendarDays(month).map((d,i)=>{
      if(!d)return <span key={"empty-"+i}/>;
      const key=dayKey(d),e=days[key],future=key>dayKey(now),active=!unavailable&&e?.total;
      return <button key={key} disabled={future||unavailable} onClick={()=>setSelected(key)} aria-pressed={selected===key} aria-label={d.toLocaleDateString()+", "+(unavailable?"activity unavailable":future?"future day":active?e.total+" recorded activities":"no recorded activity")} className={`calendar-day ${active?"day-active":""} ${future?"day-future":""} ${key===dayKey(now)?"day-today":""} ${selected===key?"day-selected":""}`}>{d.getDate()}{active?<i/>:null}</button>
    })}</div>
    <div className="calendar-legend"><span><i className="active-key"/>Activity recorded</span><span><i/>No record</span></div>
    <div className="activity-day-detail"><strong>{selected?new Date(selected+"T12:00").toLocaleDateString(undefined,{month:"short",day:"numeric"}):"Selected day"}</strong>{unavailable?<p>Activity couldn't load. Try refreshing.</p>:selectedDay?<div className="activity-counts"><span>{selectedDay.lesson} lesson{selectedDay.lesson===1?"":"s"}</span><span>{selectedDay.assessment} assessment{selectedDay.assessment===1?"":"s"}</span><span>{selectedDay.tutor} tutor question{selectedDay.tutor===1?"":"s"}</span>{selectedDay.seconds>0&&<span>{formatTime(selectedDay.seconds)} study</span>}</div>:<p>No learning activity recorded.</p>}</div>
    <p className="activity-note">Recorded lessons, assessments, tutor questions and foreground study sessions (UTC study-day records).</p>
  </section>;
}
function mergeDays(events,studyDays=[]){
 const days=groupActivity(events);
 for(const d of studyDays){if(!d.seconds)continue;days[d.day] ||= {lesson:0,assessment:0,tutor:0,total:0};days[d.day].seconds=d.seconds;days[d.day].total++;}
 return days;
}
function formatTime(seconds=0){const mins=Math.floor(seconds/60);return mins>=60?Math.floor(mins/60)+"h "+mins%60+"m":mins+"m";}
function CourseCard({course,index,onClick}){
 const next=nextLesson(course);
 return <button className={`studio-course course-${courseColors[index%courseColors.length]}`} onClick={onClick}><CourseArt category={course.category}/><div className="studio-course-top"><span className="course-tag">{course.category}</span><small>{course.level}</small></div><h4>{course.title}</h4><span className="studio-course-caption">{course.completed}/{course.lessons.length} lessons</span><div className="studio-course-progress"><Progress value={course.progressPercent}/><strong>{course.progressPercent}%</strong></div><div className="studio-course-footer"><span>{next?"Continue learning":"Review course"}</span><ArrowUpRight size={17}/></div></button>
}
function Community(){
 const [data,setData]=useState(null),[error,setError]=useState(""),[busy,setBusy]=useState(false);
 useEffect(()=>{let live=true;api.courses.community().then(d=>{if(live)setData(d)}).catch(()=>{if(live)setError("Community data unavailable.")});return()=>{live=false}},[]);
 async function toggle(){setBusy(true);setError("");try{await api.courses.shareCommunity(!data.sharing);setData(await api.courses.community());}catch{setError("Couldn't update sharing. Try again.");}finally{setBusy(false)}}
 return <section className="community-panel"><div className="studio-section-head"><h2>Community</h2><Users size={19}/></div><p>Weekly study minutes · anonymous</p>{error&&<p role="alert">{error}</p>}{!data&&!error?<p>Loading rankings…</p>:data?.entries?.length?<ol>{data.entries.map(r=><li key={r.rank} className={r.self?"self":""}><b>{r.rank}</b><span>{r.self?"You":`Learner ${r.rank}`}</span><strong>{formatTime(r.seconds)}</strong></li>)}</ol>:data&&<p>No shared activity yet.</p>}{data?.ownRank&&<p>Your rank: {data.ownRank}</p>}{data&&<button className="premium-outline" disabled={busy} onClick={toggle}>{data.sharing?"Leave leaderboard":"Join leaderboard"}</button>}</section>
}
export default function DashboardOverview({student,user,courses,events,studyDays=[],unavailable,coursesUnavailable,onNavigate,onCourse}) {
 const group=useMemo(()=>mergeDays(events,studyDays),[events,studyDays]);
 const attempts=useMemo(()=>events.filter(e=>e.type==="assessment"&&Number.isFinite(e.score)).sort((a,b)=>new Date(a.at)-new Date(b.at)),[events]);
 const chart=attempts.slice(-10).map((e,i)=>({date:new Date(e.at).toLocaleDateString(undefined,{month:"short",day:"numeric"}),score:e.score,topic:e.topic,index:i}));
 const avg=attempts.length?Math.round(attempts.reduce((s,a)=>s+a.score,0)/attempts.length):null;
 const totalLessons=courses.reduce((s,c)=>s+c.lessons.length,0),completed=courses.reduce((s,c)=>s+c.completed,0);
 const completion=totalLessons?Math.round(completed*100/totalLessons):0;
 const weak=student.topicScores?.filter(t=>t.strength==="weak")||[];
 const scheduled=courses.flatMap(c=>c.lessons.filter(l=>c.schedule?.[l._id]&&!c.completedLessonIds?.includes(String(l._id))).map(l=>({course:c,lesson:l,date:c.schedule[l._id]}))).sort((a,b)=>a.date.localeCompare(b.date));
 const next=courses.map(c=>({course:c,lesson:nextLesson(c)})).filter(x=>x.lesson&&!scheduled.some(s=>String(s.lesson._id)===String(x.lesson._id)));
 const upcoming=[...scheduled,...next].slice(0,5);
 const totalSeconds=studyDays.reduce((s,d)=>s+d.seconds,0);
 const streak=currentStreak(group);
 const badgeList=[["First lesson",completed>0,BookOpen],["First assessment",attempts.length>0,ClipboardCheck],["3-day streak",streak>=3,Flame]];
 const today=new Date();
 const week=Array.from({length:7},(_,i)=>{const d=new Date(today);d.setDate(d.getDate()-((today.getDay()+6)%7)+i);return d;});
 return <div className="studio-dashboard premium-dashboard"><div className="studio-main">
 <header className="editorial-welcome"><div><p className="welcome-date">{today.toLocaleDateString(undefined,{weekday:"long",month:"long",day:"numeric"})}</p><h1>Hey, {user?.name?.split(" ")[0]||"learner"}<span className="welcome-dot">.</span></h1><p>Ready for your next discovery?</p><button className="premium-cta" onClick={()=>onNavigate("courses","explore")}>Explore courses <ArrowUpRight size={18}/></button></div><img src={hero} alt="Student at a desk with books and study objects"/></header>
 <section className="premium-metrics"><div className="metric-feature"><span><Clock size={18}/> Learning time</span><strong>{unavailable?"—":formatTime(totalSeconds)}</strong><small>Estimated in-app time · last 12 months</small></div><div className="metric-feature"><span><BookOpen size={18}/> Lessons</span><strong>{coursesUnavailable?"—":completed}<small> / {totalLessons}</small></strong><small>Completed</small></div><div className="metric-feature"><span><ClipboardCheck size={18}/> Assessments</span><strong>{unavailable?"—":attempts.length}</strong><small>Submitted</small></div></section>
 <div className="analytics-grid"><section className="studio-section performance-panel"><div className="studio-section-head"><div><h2>Learning performance</h2><p>Last 10 recorded assessment results</p></div><span className="score-chip">{avg===null?"—":avg+"%"}</span></div>{unavailable?<div className="studio-chart-empty">Assessment history unavailable.</div>:chart.length?<div className="studio-chart"><ResponsiveContainer width="100%" height="100%"><AreaChart data={chart} margin={{top:12,right:12,left:-22,bottom:0}}><CartesianGrid vertical={false} stroke="#e5dfd6" strokeDasharray="4 4"/><XAxis dataKey="date" tickLine={false} axisLine={false} tick={{fill:"#6e6860",fontSize:10}}/><YAxis domain={[0,100]} ticks={[0,25,50,75,100]} tickFormatter={v=>v+"%"} tickLine={false} axisLine={false} tick={{fill:"#6e6860",fontSize:10}}/><Tooltip formatter={v=>[v+"%","Evidence score"]} labelFormatter={(v,p)=>p?.[0]?.payload?.topic||v}/><Area type="monotone" animationDuration={650} dataKey="score" stroke="#9e5b4c" strokeWidth={3} fill="#f5c2a9" dot={{r:4,fill:"#9e5b4c"}}/></AreaChart></ResponsiveContainer></div>:<div className="studio-chart-empty"><Target size={30}/><span>Take your first assessment to see your learning performance.</span></div>}<div className="performance-footer"><span>Average recorded score</span><button onClick={()=>onNavigate("quizzes")}>Practice <ArrowUpRight size={15}/></button></div></section>
 <section className="completion-panel"><h2>Task completion</h2><div className="completion-ring" style={{"--completion":completion+"%"}}><div><strong>{coursesUnavailable?"—":completion+"%"}</strong><small>Finished</small></div></div><p><b>{completed}</b> completed <span>·</span> <b>{Math.max(0,totalLessons-completed)}</b> remaining</p><button onClick={()=>onNavigate("courses","mine")}>View my courses <ArrowRight size={15}/></button></section></div>
 <section className="studio-section"><div className="studio-section-head"><h2>Keep learning</h2><button onClick={()=>onNavigate("courses","mine")}>My courses <ChevronRight size={16}/></button></div>{courses.length?<div className={"studio-course-grid count-"+Math.min(courses.length,3)}>{courses.slice(0,3).map((c,i)=><CourseCard key={c._id} course={c} index={i} onClick={()=>onCourse(c._id)}/>)}</div>:<div className="premium-empty"><CourseArt category="Other"/><div><h3>{coursesUnavailable?"Courses couldn't load":"Your next chapter starts here."}</h3><p>{coursesUnavailable?"Refresh when the server is available.":"Create a course around any subject and track your progress."}</p><button className="premium-cta" onClick={()=>onNavigate("courses","explore")}>Discover courses <ArrowRight size={16}/></button></div></div>}</section>
 <section className="studio-section next-panel"><div className="studio-section-head"><h2>Upcoming study</h2><span>{upcoming.length} next lessons</span></div>{upcoming.length?upcoming.map(({course,lesson,date},i)=><button className="next-lesson" key={course._id+lesson._id} onClick={()=>onCourse(course._id,lesson._id)}><span className={`next-lesson-icon course-${courseColors[i%courseColors.length]}`}><BookOpen size={19}/></span><div><strong>{lesson.title}</strong><p>{course.title}</p></div><span className="next-text">{date?new Date(date+"T12:00").toLocaleDateString(undefined,{month:"short",day:"numeric"}):"Not scheduled"}</span><ChevronRight size={18}/></button>):<p className="text-sm text-muted-foreground py-3">Enrol in a course to plan your study dates.</p>}</section>
 </div><aside className="studio-right"><section className="week-panel"><div className="studio-section-head"><h2>My week</h2><span>{today.toLocaleDateString(undefined,{month:"short"})}</span></div><div className="week-days">{week.map(d=><div key={dayKey(d)} className={group[dayKey(d)]?"week-active":""}><small>{d.toLocaleDateString(undefined,{weekday:"short"}).slice(0,2)}</small><strong>{d.getDate()}</strong><i/></div>)}</div><div className="weekly-streak"><span><Flame size={22}/></span><div><strong>{unavailable?"—":streak} day{streak===1?"":"s"}</strong><p>Current streak</p></div></div></section>
 <Calendar events={events} studyDays={studyDays} unavailable={unavailable}/>
 <section className="milestone-panel"><div className="studio-section-head"><h2>Milestones</h2><Trophy size={20}/></div><div className="milestone-list">{badgeList.map(([label,earned,Icon])=><div key={label} className={earned?"earned":""}><span><Icon size={21}/>{earned&&<Check size={12}/>}</span><small>{label}</small></div>)}</div></section>
 <Community/>
 <section className="studio-revision"><div className="revision-head"><Sparkles size={18}/><h3>Personalized revision</h3></div>{weak.length?<>{weak.slice(0,3).map(t=><button key={t.topic} onClick={()=>onNavigate("quizzes",t.topic)}><span>{t.topic}</span><strong>{t.averageScore}%</strong><ChevronRight size={15}/></button>)}</>:<p>Complete assessments to get targeted revision recommendations.</p>}<button className="revision-link" onClick={()=>onNavigate("quizzes")}>Practice a topic <ArrowRight size={15}/></button></section>
 <button className="studio-tutor" onClick={()=>onNavigate("chat")}><MessageCircle size={21}/><div><strong>Stuck on something?</strong><span>Ask your AI tutor</span></div><ArrowUpRight size={18}/></button></aside></div>
}
