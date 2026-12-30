import { useEffect, useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { MessageCircle, ClipboardCheck, LibraryBig, LayoutDashboard } from "lucide-react";
import AcademicShell from "../ui/AcademicShell";
import CourseLibrary from "../courses/CourseLibrary";
import StudentChat from "./StudentChat";
import QuizList from "./QuizList";
import LearningPathView from "./LearningPathView";
import DashboardOverview from "./DashboardOverview";
import api from "../../utils/api";

const TABS=[
 {id:"dashboard",label:"Dashboard",icon:LayoutDashboard},
 {id:"courses",label:"Courses",icon:LibraryBig},
 {id:"quizzes",label:"Assessments",icon:ClipboardCheck},
 {id:"chat",label:"AI Tutor",icon:MessageCircle},
];
export default function StudentDashboard(){
 const {user,logout,updateLanguage,currentStudent}=useAuth();
 const student=currentStudent||{};
 const [activeTab,setActiveTab]=useState("dashboard");
 const [courseMode,setCourseMode]=useState("explore");
 const [courseId,setCourseId]=useState(null),[lessonId,setLessonId]=useState(null),[quizTopic,setQuizTopic]=useState("");
 const [courses,setCourses]=useState([]),[events,setEvents]=useState([]),[coursesUnavailable,setCoursesUnavailable]=useState(false),[unavailable,setUnavailable]=useState(false);
 useEffect(()=>{
  if(activeTab!=="dashboard")return;
  let cancel=false;
  api.courses.list().then(d=>{if(!cancel){setCourses((d.courses||[]).filter(c=>c.enrolled));setCoursesUnavailable(false);}}).catch(()=>{if(!cancel)setCoursesUnavailable(true);});
  api.courses.activity().then(d=>{if(!cancel){setEvents(d.events||[]);setUnavailable(false);}}).catch(()=>{if(!cancel)setUnavailable(true);});
  return()=>{cancel=true};
 },[activeTab]);
 function navigate(tab,value){
  if(tab==="courses"){setCourseMode(value||"explore");setCourseId(null);setLessonId(null);}
  if(tab==="quizzes")setQuizTopic(value||"");
  setActiveTab(tab);
 }
 function openCourse(id,lesson){setCourseMode("mine");setCourseId(id);setLessonId(lesson||null);setActiveTab("courses");}
 return <AcademicShell user={user} role="student" tabs={TABS} activeTab={activeTab} onTab={navigate} logout={logout} language={student.preferredLanguage} onLanguage={updateLanguage}>
 {activeTab==="dashboard"?<DashboardOverview student={student} user={user} courses={courses} events={events} unavailable={unavailable} coursesUnavailable={coursesUnavailable} onNavigate={navigate} onCourse={openCourse}/>
 :activeTab==="courses"?<CourseLibrary key={courseId||courseMode} language={student.preferredLanguage||"en"} initialMode={courseMode} initialCourseId={courseId} initialLessonId={lessonId} onRevision={()=>setActiveTab("revision")}/>
 :activeTab==="quizzes"?<QuizList initialTopic={quizTopic}/>
 :activeTab==="revision"?<div className="space-y-4"><button className="app-button secondary" onClick={()=>navigate("courses","mine")}>Back to courses</button><LearningPathView/></div>
 :<StudentChat/>}
 </AcademicShell>;
}
