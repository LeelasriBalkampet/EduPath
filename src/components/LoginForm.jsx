import { useState } from "react";
import {
  GraduationCap,
  ShieldCheck,
  ArrowLeft,
  Loader2,
  Server,
  AlertCircle
} from "lucide-react";
import { useAuth } from "../context/AuthContext";

export default function LoginForm({ role, onBack, onSuccess, onRegister }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [serverWaking, setServerWaking] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const { login } = useAuth();

  const isAdmin = role === "admin";
  const Icon = isAdmin ? ShieldCheck : GraduationCap;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage("");

    if (!email.trim() || !password.trim()) {
      setErrorMessage("Please enter both email and password.");
      return;
    }

    setIsLoading(true);
    setServerWaking(false);

    // If server takes longer than 2.5s, it is waking up from Render free-tier sleep
    const wakeTimer = setTimeout(() => {
      setServerWaking(true);
    }, 2500);

    try {
      const result = await login(email, password, role);
      clearTimeout(wakeTimer);

      if (result && (result === true || result.success)) {
        onSuccess();
      } else {
        const errorText = result?.error || "Invalid credentials";
        if (errorText.toLowerCase().includes("failed to fetch") || errorText.toLowerCase().includes("networkerror")) {
          setErrorMessage("The cloud server is still waking up. Please wait 10 seconds and click Login again!");
        } else {
          setErrorMessage(
            isAdmin
              ? "Invalid credentials. Please check your administrator credentials"
              : "Invalid credentials. Try: rahul@student.com / student123"
          );
        }
      }
    } catch (err) {
      clearTimeout(wakeTimer);
      setErrorMessage(err.message || "An unexpected error occurred. Please check your connection.");
    } finally {
      setIsLoading(false);
      setServerWaking(false);
    }
  };

  return (
    <div className="min-h-screen auth-background flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-card border rounded-2xl p-8 shadow-sm animate-scale-in relative shadow-xl">
        {/* Back */}
        <button
          onClick={onBack}
          className="absolute top-4 left-4 p-2 rounded-lg hover:bg-accent/10 transition"
        >
          <ArrowLeft className="w-5 h-5 text-muted-foreground" />
        </button>

        {/* Header */}
        <div className="text-center">
          <div
            className={`w-16 h-16 mx-auto mb-4 rounded-2xl flex items-center justify-center ${isAdmin ? "gradient-accent" : "gradient-primary"
              }`}
          >
            <Icon className="w-8 h-8 text-primary-foreground" />
          </div>

          <h2 className="text-2xl font-bold">
            {isAdmin ? "Admin Login" : "Student Login"}
          </h2>
          <p className="text-sm text-muted-foreground mt-1">
            {isAdmin
              ? "Access the admin dashboard"
              : "Sign in to your student workspace"}
          </p>
        </div>

        {/* Server Waking Notification */}
        {serverWaking && (
          <div className="mt-4 p-3.5 bg-amber-500/10 border border-amber-500/25 rounded-xl text-xs text-amber-700 dark:text-amber-300 flex items-start gap-2.5 animate-fade-in">
            <Server className="w-4 h-4 text-amber-600 dark:text-amber-400 mt-0.5 flex-shrink-0 animate-pulse" />
            <div>
              <p className="font-semibold">Waking up cloud backend...</p>
              <p className="mt-0.5 text-amber-600/90 dark:text-amber-400/90 leading-relaxed">
                Free-tier cloud servers (Render) sleep after 15 minutes of inactivity. First request takes ~30–50s to start. Subsequent logins will be instant!
              </p>
            </div>
          </div>
        )}

        {/* Error Notification */}
        {errorMessage && (
          <div className="mt-4 p-3 bg-destructive/10 border border-destructive/20 rounded-xl text-xs text-destructive flex items-center gap-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4 mt-6">
          <div className="space-y-1">
            <label className="text-sm font-medium">
              {isAdmin ? "Admin Email" : "Student Email"}
            </label>
            <input
              type="email"
              placeholder={
                isAdmin
                  ? "admin@edupath.com"
                  : "rahul@student.com"
              }
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full h-12 px-4 border rounded-lg bg-background focus:ring-2 focus:ring-primary/40 outline-none transition"
            />
          </div>

          <div className="space-y-1">
            <label className="text-sm font-medium">Password</label>
            <input
              type="password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full h-12 px-4 border rounded-lg bg-background focus:ring-2 focus:ring-primary/40 outline-none transition"
            />
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className={`w-full h-12 rounded-lg flex items-center justify-center gap-2 text-white font-medium shadow-md transition ${isAdmin ? "bg-accent hover:opacity-95" : "bg-primary hover:opacity-95"
              } ${isLoading ? "opacity-80 cursor-not-allowed" : ""}`}
          >
            {isLoading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                {serverWaking ? "Connecting to server..." : "Logging in..."}
              </>
            ) : (
              "Login"
            )}
          </button>
        </form>

        {/* Registration Link - Only for Students */}
        {!isAdmin && onRegister && (
          <div className="mt-6 text-center">
            <p className="text-sm text-muted-foreground">
              Don't have an account?{" "}
              <button
                onClick={onRegister}
                className="text-primary font-medium hover:underline"
              >
                Register
              </button>
            </p>
          </div>
        )}

      </div>
    </div>
  );
}
