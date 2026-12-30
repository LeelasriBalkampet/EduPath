import { ArrowRight, BookOpen, ClipboardCheck, MessageCircle, CalendarDays, Target, Globe2 } from "lucide-react";

const steps=[
 {title:"Choose what you want to learn",detail:"Create a structured course by choosing a topic, level and language. EduPath builds the curriculum around your choices.",icon:BookOpen,action:"Explore courses",tab:"courses",mode:"explore"},
 {title:"Learn, then test your understanding",detail:"Read lesson explanations and linked resources. Practice with concept checks, new scenarios and written reasoning rather than relying on multiple-choice accuracy alone.",icon:ClipboardCheck,action:"Take an assessment",tab:"quizzes"},
 {title:"Get help in your language",detail:"Discuss a difficult concept with the AI tutor in English, Hindi or Telugu. Request an example or a simpler explanation.",icon:MessageCircle,action:"Ask the tutor",tab:"chat"},
 {title:"Make learning a routine",detail:"Set a date for each lesson and view upcoming study sessions alongside your recorded activity and progress.",icon:CalendarDays,action:"Plan a lesson",tab:"courses",mode:"mine"}
];

export default function LearningGuide({onNavigate,onStart,landing=false}){
 return <section className={"learning-guide "+(landing?"landing-guide":"dashboard-guide")} aria-labelledby={landing?"landing-guide-title":"dashboard-guide-title"}>
  <div className="guide-intro"><div><h2 id={landing?"landing-guide-title":"dashboard-guide-title"}>Why EduPath?</h2><p>One place to choose what to study, find relevant learning materials, practice your understanding and build a consistent learning habit.</p></div><div className="guide-principle"><Target size={23}/><span><strong>Understanding over guessing</strong><small>Apply ideas to new situations and explain your reasoning.</small></span></div></div>
  <div className="guide-steps">{steps.map(({icon:Icon,title,detail,action,tab,mode},i)=><article className={"guide-step guide-step-"+i} key={tab+title}><Icon size={22}/><h3>{title}</h3><p>{detail}</p>{!landing&&<button onClick={()=>onNavigate(tab,mode)}>{action}<ArrowRight size={15}/></button>}</article>)}</div>
  <div className="guide-bottom"><Globe2 size={20}/><p><strong>Your pace, your language.</strong> AI-generated material can contain errors; review explanations and use the linked sources to check important concepts.</p>{landing&&<button className="premium-cta" onClick={onStart}>Get started <ArrowRight size={16}/></button>}</div>
 </section>;
}
