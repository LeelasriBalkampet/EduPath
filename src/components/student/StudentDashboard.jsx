import { useEffect, useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { MessageCircle, ClipboardCheck, LibraryBig, LayoutDashboard, Trophy, Target } from "lucide-react";
import AcademicShell from "../ui/AcademicShell";
import CourseLibrary from "../courses/CourseLibrary";
import StudentChat from "./StudentChat";
import QuizList from "./QuizList";
import LearningPathView from "./LearningPathView";
import DashboardOverview from "./DashboardOverview";
import Leaderboard from "./Leaderboard";
import TopicInsights from "./TopicInsights";
import api from "../../utils/api";

const TABS=[
 {id:"dashboard",label:"Dashboard",icon:LayoutDashboard},
 {id:"courses",label:"Courses",icon:LibraryBig},
 {id:"quizzes",label:"Assessments",icon:ClipboardCheck},
 {id:"topics",label:"Weak topics",icon:Target},
 {id:"chat",label:"AI Tutor",icon:MessageCircle},
 {id:"community",label:"Community",icon:Trophy},
];
export default function StudentDashboard(){
 const {user,logout,updateLanguage,currentStudent,refreshUser}=useAuth();
 const student=currentStudent||{};
 const [activeTab,setActiveTab]=useState("dashboard");
 const [courseMode,setCourseMode]=useState("explore");
 const [topicFilter,setTopicFilter]=useState("all"),[revisionTopic,setRevisionTopic]=useState("");
 const [courseId,setCourseId]=useState(null),[lessonId,setLessonId]=useState(null),[quizTopic,setQuizTopic]=useState("");
 const [courses,setCourses]=useState([]),[events,setEvents]=useState([]),[studyDays,setStudyDays]=useState([]),[coursesUnavailable,setCoursesUnavailable]=useState(false),[unavailable,setUnavailable]=useState(false);
 useEffect(()=>{
  if(!["dashboard","topics"].includes(activeTab))return;
  let cancel=false;
  api.courses.list(true).then(d=>{if(!cancel){setCourses((d.courses||[]).filter(c=>c.enrolled));setCoursesUnavailable(false);}}).catch(()=>{if(!cancel)setCoursesUnavailable(true);});
  refreshUser();
  api.courses.activity().then(d=>{if(!cancel){setEvents(d.events||[]);setStudyDays(d.studyDays||[]);setUnavailable(false);}}).catch(()=>{if(!cancel)setUnavailable(true);});
  return()=>{cancel=true};
 },[activeTab]);

 // Count only visible, recently active time in learning areas; background tabs
 // and external sites are excluded. The server rate-limits concurrent pulses.
 useEffect(()=>{
  if(!["courses","chat","quizzes","revision","topics"].includes(activeTab))return;
  let last=Date.now(),visibleSince=Date.now();
  const interact=()=>{last=Date.now();};
  const visibility=()=>{visibleSince=Date.now();last=Date.now();};
  const tick=()=>{const now=Date.now();if(document.visibilityState==="visible"&&document.hasFocus()&&now-last<180000&&now-visibleSince>=28000)api.courses.pulse().catch(()=>{});};
  const events=["pointerdown","keydown","scroll","touchstart"];
  events.forEach(e=>window.addEventListener(e,interact,{passive:true}));
  document.addEventListener("visibilitychange",visibility);
  window.addEventListener("focus",visibility);
  const timer=setInterval(tick,30000);
  return()=>{clearInterval(timer);events.forEach(e=>window.removeEventListener(e,interact));document.removeEventListener("visibilitychange",visibility);window.removeEventListener("focus",visibility);};
 },[activeTab]);
 function navigate(tab,value){
  if(tab==="courses"){setCourseMode(value||"explore");setCourseId(null);setLessonId(null);}
  if(tab==="quizzes")setQuizTopic(value||"");
  if(tab==="topics")setTopicFilter(value||"all");
  if(tab==="revision")setRevisionTopic(value||"");
  setActiveTab(tab);
 }
 function courseUpdated(course){if(course.enrolled)setCourses(prev=>[course,...prev.filter(c=>c._id!==course._id)]);}
 function openCourse(id,lesson){setCourseMode("mine");setCourseId(id);setLessonId(lesson||null);setActiveTab("courses");}
 function practiceTopic(topic){
  for(const course of courses){
   const lesson=course.lessons?.find(l=>(course.topic+" — "+l.title).slice(0,180)===topic);
   if(lesson){openCourse(course._id,lesson._id);return;}
  }
  if(topic.length>100){navigate("revision",topic);return;}
  navigate("quizzes",topic);
 }
 return <AcademicShell user={user} role="student" tabs={TABS} activeTab={activeTab==="revision"?"topics":activeTab} onTab={navigate} logout={logout} language={student.preferredLanguage} onLanguage={updateLanguage}>
 {activeTab==="dashboard"?<DashboardOverview student={student} user={user} courses={courses} events={events} studyDays={studyDays} unavailable={unavailable} coursesUnavailable={coursesUnavailable} onNavigate={navigate} onCourse={openCourse} onPractice={practiceTopic}/>
 :activeTab==="courses"?<CourseLibrary key={courseId||courseMode} language={student.preferredLanguage||"en"} initialMode={courseMode} initialCourseId={courseId} initialLessonId={lessonId} onCourseUpdated={courseUpdated} onRevision={()=>navigate("revision")}/>
 :activeTab==="quizzes"?<QuizList initialTopic={quizTopic}/>
 :activeTab==="topics"?<TopicInsights key={topicFilter} student={student} events={events} initialFilter={topicFilter} unavailable={unavailable} onPractice={practiceTopic} onRevision={topic=>navigate("revision",topic)}/>
 :activeTab==="community"?<Leaderboard/>
 :activeTab==="revision"?<div className="space-y-4"><button className="app-button secondary" onClick={()=>navigate("topics")}>Back to weak topics</button><LearningPathView initialTopic={revisionTopic}/></div>
 :<StudentChat/>}
 </AcademicShell>;
}
