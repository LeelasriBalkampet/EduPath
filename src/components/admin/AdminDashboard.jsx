import { useState, useEffect } from "react";
import { useAuth } from "../../context/AuthContext";
import {
  Users,
  BookOpen,
  BarChart3,
  Plus,
  HelpCircle,
  Layers,
  Loader2,
  Calendar,
} from "lucide-react";

import AcademicShell from "../ui/AcademicShell";
import CourseLibrary from "../courses/CourseLibrary";
import QuestionManager from "./QuestionManager";
import StudentList from "./StudentList";
import AdminAnalytics from "./AdminAnalytics";
import QuizBrowser from "./QuizBrowser";
import AdminLearningPlanManager from "./AdminLearningPlanManager";
import api from "../../utils/api";

export default function AdminDashboard() {
  const { user, logout } = useAuth();
  const [activeTab, setActiveTab] = useState("overview");

  // Stats state
  const [stats, setStats] = useState({
    totalStudents: 0,
    totalQuizzes: 0,
    totalQuestions: 0,
    totalTopics: 0,
  });
  const [recentStudents, setRecentStudents] = useState([]);
  const [loadingStats, setLoadingStats] = useState(true);

  /* ===============================
     LOAD REAL STATS FROM API
  ================================ */
  useEffect(() => {
    const fetchStats = async () => {
      setLoadingStats(true);
      try {
        const [studentsRes, quizzesRes] = await Promise.all([
          api.students.getAll(),
          api.quizzes.getAll(),
        ]);

        const students = studentsRes.students || [];
        const quizzes = quizzesRes.quizzes || [];
        const totalQuestions = quizzes.reduce(
          (sum, q) => sum + (q.questions?.length || 0),
          0
        );
        const topics = new Set(quizzes.map((q) => q.topic)).size;

        setStats({
          totalStudents: students.length,
          totalQuizzes: quizzes.length,
          totalQuestions,
          totalTopics: topics,
        });

        // Show 5 most recent students
        setRecentStudents(students.slice(0, 5));
      } catch (err) {
        console.error("Failed to load admin stats:", err);
      } finally {
        setLoadingStats(false);
      }
    };

    if (activeTab === "overview") fetchStats();
  }, [activeTab]);

  const statCards = [
    {
      icon: Users,
      label: "Total Students",
      value: stats.totalStudents,
      bg: "gradient-primary",
      tab: "students",
    },
    {
      icon: BookOpen,
      label: "Total Quizzes",
      value: stats.totalQuizzes,
      bg: "gradient-accent",
      tab: "quizBrowser",
    },
    {
      icon: HelpCircle,
      label: "Total Questions",
      value: stats.totalQuestions,
      bg: "gradient-success",
      tab: "questions",
    },
    {
      icon: Layers,
      label: "Topics",
      value: stats.totalTopics,
      bg: "gradient-primary",
      tab: "questions",
    },
  ];

  const renderContent = () => {
    switch (activeTab) {
      case "courses":
        return <CourseLibrary admin userId={user?.id || user?._id} />;
      case "questions":
        return <QuestionManager />;
      case "quizBrowser":
        return <QuizBrowser onBack={() => setActiveTab("overview")} />;
      case "students":
        return <StudentList />;
      case "learningPlans":
        return <AdminLearningPlanManager />;
      case "analytics":
        return <AdminAnalytics />;
      default:
        return (
          <div className="space-y-6 animate-fade-in">
            {/* Stats */}
            <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
              {statCards.map((item, i) => (
                <button
                  key={i}
                  onClick={() => setActiveTab(item.tab)}
                  className="metric-card text-left rounded-xl border p-5 bg-card cursor-pointer hover:border-primary/40"
                >
                  <div className="flex items-center gap-4">
                    <div
                      className={`w-12 h-12 rounded-xl ${item.bg} flex items-center justify-center flex-shrink-0`}
                    >
                      <item.icon className="w-6 h-6 text-white" />
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">
                        {item.label}
                      </p>
                      {loadingStats ? (
                        <Loader2 className="w-5 h-5 animate-spin mt-1 text-muted-foreground" />
                      ) : (
                        <p className="text-2xl font-bold">{item.value}</p>
                      )}
                    </div>
                  </div>
                </button>
              ))}
            </div>

            {/* Quick Actions */}
            <div className="grid md:grid-cols-2 gap-6">
              <div className="rounded-xl border p-6">
                <h3 className="flex items-center gap-2 font-semibold mb-2">
                  <BookOpen className="w-5 h-5 text-primary" />
                  Question Management
                </h3>
                <p className="text-muted-foreground mb-4">
                  Review AI-generated questions and manage shared quizzes across different
                  topics and difficulty levels.
                </p>
                <button
                  className="px-4 py-2 rounded-lg bg-primary text-primary-foreground flex items-center gap-2"
                  onClick={() => setActiveTab("questions")}
                >
                  <Plus className="w-4 h-4" />
                  Manage Questions
                </button>
              </div>

              <div className="rounded-xl border p-6">
                <h3 className="flex items-center gap-2 font-semibold mb-2">
                  <Users className="w-5 h-5 text-primary" />
                  Student Management
                </h3>
                <p className="text-muted-foreground mb-4">
                  View all registered students, their quiz history, and
                  performance analytics.
                </p>
                <button
                  className="px-4 py-2 rounded-lg bg-accent text-accent-foreground"
                  onClick={() => setActiveTab("students")}
                >
                  View Students
                </button>
              </div>
            </div>

            {/* Recent Students */}
            <div className="rounded-xl border p-6">
              <h3 className="font-semibold mb-4">Recent Students</h3>
              {loadingStats ? (
                <div className="flex items-center justify-center py-8 gap-2 text-muted-foreground">
                  <Loader2 className="w-5 h-5 animate-spin" />
                  Loading…
                </div>
              ) : recentStudents.length === 0 ? (
                <p className="text-center text-muted-foreground py-8">
                  No students registered yet
                </p>
              ) : (
                <div className="space-y-4">
                  {recentStudents.map((student) => (
                    <div
                      key={student._id}
                      className="flex items-center justify-between p-4 rounded-xl bg-muted/30 hover:bg-muted/50"
                    >
                      <div className="flex items-center gap-4">
                        <div className="w-10 h-10 rounded-full gradient-primary flex items-center justify-center text-primary-foreground font-semibold">
                          {student.name.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <p className="font-medium">{student.name}</p>
                          <p className="text-sm text-muted-foreground">
                            {student.email}
                          </p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-medium">
                          {student.topicScores?.length || 0} topics
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {student.topicScores?.filter((t) => t.strength === "weak").length || 0}{" "}
                          weak
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        );
    }
  };

  return <AcademicShell user={user} role="admin" tabs={[
    { id: "overview", label: "Overview", icon: BarChart3 },
    { id: "courses", label: "Courses", icon: Layers },
    { id: "questions", label: "Questions", icon: BookOpen },
    { id: "quizBrowser", label: "Quiz library", icon: Layers },
    { id: "students", label: "Students", icon: Users },
    { id: "learningPlans", label: "Learning plans", icon: Calendar },
    { id: "analytics", label: "Analytics", icon: BarChart3 },
  ]} activeTab={activeTab} onTab={setActiveTab} logout={logout}>{renderContent()}</AcademicShell>;
}
