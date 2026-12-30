import { useEffect, useState } from "react";
import { useAuth } from "../../context/AuthContext";
import {
  MessageCircle,
  BookOpen,
  LibraryBig,
  TrendingUp,
  Target,
  GraduationCap,
  ChevronRight,
} from "lucide-react";

import AcademicShell from "../ui/AcademicShell";
import CourseLibrary from "../courses/CourseLibrary";
import StudentChat from "./StudentChat";
import QuizList from "./QuizList";
import LearningPathView from "./LearningPathView";
import ProgressCharts from "./ProgressCharts";
import api from "../../utils/api";

const TABS = [
  { id: "dashboard", label: "Overview", icon: TrendingUp },
  { id: "courses", label: "Courses", icon: LibraryBig },
  { id: "chat", label: "AI Tutor", icon: MessageCircle },
  { id: "quizzes", label: "Assessments", icon: BookOpen },
  { id: "learning-path", label: "Learning plan", icon: Target }
];

export default function StudentDashboard() {
  const { user, logout, updateLanguage, currentStudent } = useAuth();
  const [activeTab, setActiveTab] = useState("dashboard");
  const [courses,setCourses]=useState([]);
  const [coursesUnavailable,setCoursesUnavailable]=useState(false);
  useEffect(()=>{
    if(activeTab!=="dashboard")return;
    let cancelled=false;
    api.courses.list().then(d=>{if(!cancelled){setCourses((d.courses||[]).filter(c=>c.enrolled));setCoursesUnavailable(false);}}).catch(()=>{if(!cancelled)setCoursesUnavailable(true);});
    return()=>{cancelled=true;};
  },[activeTab]);

  const student = currentStudent || {};

  const weakTopics =
    student.topicScores?.filter((t) => t.strength === "weak") || [];
  const strongTopics =
    student.topicScores?.filter((t) => t.strength === "strong") || [];
  const totalQuizzes =
    student.topicScores?.reduce((sum, t) => sum + t.totalAttempts, 0) || 0;

  const renderContent = () => {
    switch (activeTab) {
      case "courses":
        return <CourseLibrary language={student.preferredLanguage || "en"} />;
      case "chat":
        return <StudentChat />;
      case "quizzes":
        return <QuizList />;
      case "learning-path":
        return <LearningPathView />;
      default:
        return (
          <div className="space-y-6 animate-fade-in">
            <section className="dashboard-intro">
              <div><h2>Welcome back, {user?.name?.split(" ")[0] || "student"}.</h2><p>Review your progress and decide what to learn next.</p></div>
              <button className="app-button" onClick={() => setActiveTab("courses")}>Explore courses <ChevronRight size={17}/></button>
            </section>
            {/* Stats */}
            <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
              <StatCard
                icon={BookOpen}
                label="Total Quizzes"
                value={totalQuizzes}
                color="gradient-primary"
              />
              <StatCard
                icon={TrendingUp}
                label="Strong Topics"
                value={strongTopics.length}
                color="gradient-success"
              />
              <StatCard
                icon={Target}
                label="Weak Topics"
                value={weakTopics.length}
                color="gradient-destructive"
              />
              <StatCard
                icon={GraduationCap}
                label="Topics Covered"
                value={student.topicScores?.length || 0}
                color="gradient-accent"
              />
            </div>



            <section className="dashboard-course-strip">
              <div><h3 className="font-semibold">My courses</h3><p className="text-sm text-muted-foreground">{coursesUnavailable?"Course progress could not load.":courses.length?courses.length+" enrolled · continue learning at your pace":"Create a course and track what you learn."}</p></div>
              {courses.slice(0,2).map((c,i)=><button key={c._id} onClick={()=>setActiveTab("courses")} className={`dashboard-mini-course course-${i===0?"lavender":"yellow"}`}><strong>{c.title}</strong><span>{c.completed}/{c.lessons.length} lessons · {c.assessedLessons} assessed</span><div className="course-progress-track"><div style={{width:c.progressPercent+"%"}}/></div></button>)}
              <button className="app-button secondary" onClick={()=>setActiveTab("courses")}>View courses <ChevronRight size={15}/></button>
            </section>
            <h3 className="section-heading">Continue learning</h3>
            {/* Quick Actions */}
            <div className="grid lg:grid-cols-3 gap-4">
              <ActionCard
                icon={MessageCircle}
                title="AI Tutor Chat"
                subtitle="Ask questions in your language"
                onClick={() => setActiveTab("chat")}
              />
              <ActionCard
                icon={BookOpen}
                title="Take Quiz"
                subtitle="Test your knowledge"
                onClick={() => setActiveTab("quizzes")}
              />
              <ActionCard
                icon={Target}
                title="Learning Path"
                subtitle="Your personalized journey"
                onClick={() => setActiveTab("learning-path")}
              />

            </div>

            <h3 className="section-heading">Performance overview</h3>
            <ProgressCharts topicScores={student.topicScores || []} />
            {/* Weak Topics */}
            {weakTopics.length > 0 && (
              <div className="border rounded-xl p-6 bg-destructive/5 border-destructive/30">
                <h3 className="flex items-center gap-2 font-semibold text-lg">
                  <Target className="w-5 h-5 text-destructive" />
                  Topics Needing Attention
                </h3>
                <div className="flex flex-wrap gap-2 mt-4">
                  {weakTopics.map((t) => (
                    <span
                      key={t.topic}
                      className="px-4 py-2 rounded-full bg-destructive/10 text-destructive text-sm"
                    >
                      {t.topic} ({t.averageScore}%)
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        );
    }
  };

  return <AcademicShell user={user} role="student" tabs={TABS} activeTab={activeTab} onTab={setActiveTab} logout={logout} language={student.preferredLanguage} onLanguage={updateLanguage}>{renderContent()}</AcademicShell>;
}

/* ---------- Small Components ---------- */

function StatCard({ icon: Icon, label, value, color, iconColor = "text-white" }) {
  return (
    <div className="metric-card border rounded-xl p-5 bg-card">
      <div className="flex flex-col items-start gap-3">
        <div
          className={`w-10 h-10 rounded-lg flex items-center justify-center ${color}`}
        >
          <Icon className={`w-6 h-6 ${iconColor}`} />
        </div>
        <div>
          <p className="text-sm text-muted-foreground">{label}</p>
          <p className="text-2xl font-bold">{value}</p>
        </div>
      </div>
    </div>
  );
}

function ActionCard({ icon: Icon, title, subtitle, onClick }) {
  return (
    <button
      onClick={onClick}
      className="dashboard-action border rounded-xl p-5 text-left group bg-card"
    >
      <div className="flex justify-between items-center">
        <div className="flex gap-4 items-center">
          <div className="w-10 h-10 rounded-lg gradient-primary flex items-center justify-center">
            <Icon className="w-6 h-6 text-primary-foreground" />
          </div>
          <div>
            <h3 className="font-semibold">{title}</h3>
            <p className="text-sm text-muted-foreground">{subtitle}</p>
          </div>
        </div>
        <ChevronRight className="w-5 h-5 text-muted-foreground group-hover:translate-x-1 transition" />
      </div>
    </button>
  );
}
