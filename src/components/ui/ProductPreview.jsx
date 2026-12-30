import { useEffect,useState } from "react";
import { ArrowLeft, ArrowRight, Maximize2 } from "lucide-react";
const slides=[
 {file:"dashboard.webp",title:"Learning dashboard",description:"Progress, assessment results and your study calendar."},
 {file:"courses.webp",title:"Course library",description:"Explore subjects and continue your active courses."},
 {file:"assessment.webp",title:"Assessment studio",description:"Concept checks, application questions and written explanations."},
 {file:"community.webp",title:"Student leaderboard",description:"Compare recorded quiz and assessment scores."},
 {file:"tutor.webp",title:"AI tutor",description:"Ask questions and study in your preferred language."}
];
export default function ProductPreview(){
 const [index,setIndex]=useState(0),[paused,setPaused]=useState(false),[hovered,setHovered]=useState(false),[focused,setFocused]=useState(false);
 const slide=slides[index],src=import.meta.env.BASE_URL+"previews/"+slide.file;
 const move=step=>setIndex(i=>(i+step+slides.length)%slides.length);
 useEffect(()=>{
  if(paused||hovered||focused||window.matchMedia("(prefers-reduced-motion: reduce)").matches)return;
  const timer=setInterval(()=>setIndex(i=>(i+1)%slides.length),6000);
  return()=>clearInterval(timer);
 },[paused,hovered,focused]);
 return <section className="product-carousel" aria-label="EduPath website screenshots" aria-roledescription="carousel" onMouseEnter={()=>setHovered(true)} onMouseLeave={()=>setHovered(false)} onFocus={()=>setFocused(true)} onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))setFocused(false)}}>
 <div className="preview-browser"><div className="preview-browser-bar"><span className="browser-dots"><i/><i/><i/></span><span>EduPath · {slide.title}</span><a href={src} target="_blank" rel="noopener noreferrer" aria-label="Open full-size screenshot"><Maximize2 size={14}/></a></div><div className="preview-screenshot"><img key={slide.file} src={src} alt={"Actual EduPath "+slide.title+" screen with demo account data"} width="1440" height="900"/></div></div>
 <div className="preview-controls"><div aria-live="polite"><strong>{slide.title}</strong><p>{slide.description}</p></div><div className="preview-arrows"><button type="button" onClick={()=>move(-1)} aria-label="Previous screenshot"><ArrowLeft size={17}/></button><button type="button" onClick={()=>move(1)} aria-label="Next screenshot"><ArrowRight size={17}/></button></div></div>
 <div className="preview-footer"><div className="preview-indicators">{slides.map((s,i)=><button key={s.file} type="button" className={index===i?"active":""} aria-label={"Show "+s.title} aria-pressed={index===i} onClick={()=>setIndex(i)}/>)}</div><small>Actual application screens · demo data</small><button type="button" className="preview-play" onClick={()=>setPaused(p=>!p)}>{paused?"Play":"Pause"}</button></div></section>;
}
