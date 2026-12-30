import { useState } from "react";
import { AuthProvider, useAuth } from "@/context/AuthContext";
import LoginForm from "@/components/LoginForm";
import RegisterForm from "@/components/RegisterForm";
import StudentDashboard from "@/components/student/StudentDashboard";
import AdminDashboard from "@/components/admin/AdminDashboard";
import LandingPage from "@/components/LandingPage";


function AppContent() {
  const { isAuthenticated, user } = useAuth();
  const [view, setView] = useState("landing"); // landing, role-selector, login, register

  if (isAuthenticated && user) {
    if (user.role === "admin") {
      return <AdminDashboard />;
    }
    return <StudentDashboard />;
  }

  // Navigation Logic
  const handleGetStarted = () => {
    setView("register");
  };

  const handleLogin = () => {
    setView("login");
  };

  const handleBackToLanding = () => {
    setView("landing");
  };

  // Render according to view state
  switch (view) {
    case "landing":
      return <LandingPage onGetStarted={handleGetStarted} onLogin={handleLogin} />;

    case "register":
      return (
        <RegisterForm
          onBack={handleBackToLanding}
          onLoginClick={() => setView("login")}
          onSuccess={() => { }}
        />
      );

    case "login":
      return (
        <LoginForm
          onBack={handleBackToLanding}
          onSuccess={() => { }}
          onRegister={() => setView("register")}
        />
      );

    default:
      return <LandingPage onGetStarted={handleGetStarted} onLogin={handleLogin} />;
  }
}

export default function Index() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}
