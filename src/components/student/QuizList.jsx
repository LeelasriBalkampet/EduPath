import { useState, useEffect } from "react";
import { BookOpen, Clock, ChevronRight, ArrowLeft, Loader2, AlertCircle, Sparkles } from "lucide-react";
import QuizAttempt from "./QuizAttempt";
import api from "../../utils/api";
import { TOPICS } from "../../data/topics";

export default function QuizList({initialTopic=""}) {
  const [session, setSession] = useState(null);
  const [quizzes, setQuizzes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [topic, setTopic] = useState(initialTopic||"");
  const [difficulty, setDifficulty] = useState("medium");
  const [count, setCount] = useState(5);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.quizzes.getAll().then(data => setQuizzes(data.quizzes || []))
      .catch(err => setError(err.message || "Could not load the question bank."))
      .finally(() => setLoading(false));
  }, []);

  async function startQuiz(quizId) {
    setBusy(true);
    setError("");
    try {
      const data = quizId ? await api.quizzes.start(quizId) : await api.quizzes.generate(topic, difficulty, count);
      if(!data.session?.requiresWritten)throw new Error("The running backend has an older assessment API. Restart the updated backend before testing.");
      setSession(data.session);
    } catch (err) { setError(err.message || "Could not start quiz."); }
    finally { setBusy(false); }
  }

  if (session) return (
    <div className="animate-fade-in">
      <button onClick={() => { if (window.confirm("Leave this assessment? Unfinished answers will not be saved.")) setSession(null); }}
        className="flex items-center gap-2 text-sm text-muted-foreground mb-4 hover:text-foreground"><ArrowLeft className="w-4 h-4" /> Back to Quizzes</button>
      <QuizAttempt key={session.id} session={session} onComplete={() => setSession(null)} />
    </div>
  );

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="course-page-header"><div><h2>Assessment studio</h2><p>Show what you understand, not just which option you chose.</p></div></div>
      <section className="assessment-create">
        <h3 className="font-semibold text-lg flex items-center gap-2"><Sparkles className="w-5 h-5" /> Generate your assessment</h3>
        <div className="assessment-flow"><div><b>1</b><strong>Concept check</strong><span>Choices + confidence</span></div><div><b>2</b><strong>Apply knowledge</strong><span>New scenarios</span></div><div><b>3</b><strong>Explain your answer</strong><span>Written reasoning + rubric</span></div></div>
        <div className="grid gap-3 md:grid-cols-3">
          <label className="text-sm font-medium">Topic
            <input list="edupath-topics" maxLength={100} value={topic} onChange={e => setTopic(e.target.value)} className="mt-1 w-full border rounded-lg px-3 py-2 bg-background" placeholder="e.g. Database joins" />
            <datalist id="edupath-topics">{TOPICS.map(t => <option key={t} value={t} />)}</datalist>
          </label>
          <label className="text-sm font-medium">Difficulty
            <select value={difficulty} onChange={e => setDifficulty(e.target.value)} className="mt-1 w-full border rounded-lg px-3 py-2 bg-background">
              <option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option>
            </select>
          </label>
          <label className="text-sm font-medium">Initial questions
            <select value={count} onChange={e => setCount(Number(e.target.value))} className="mt-1 w-full border rounded-lg px-3 py-2 bg-background">
              <option value={5}>5</option><option value={8}>8</option><option value={10}>10</option>
            </select>
          </label>
        </div>
        <button disabled={busy || !topic.trim()} onClick={() => startQuiz()} className="studio-primary">
          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />} {busy ? "Preparing assessment…" : "Generate & start"}
        </button>
      </section>
      {error && <div role="alert" className="p-4 border border-destructive/30 bg-destructive/5 rounded-xl flex items-center gap-3"><AlertCircle className="w-5 h-5 text-destructive shrink-0" /><p className="text-sm">{error}</p></div>}
      <h3 className="font-semibold text-lg">Teacher-reviewed assessments</h3>
      {loading ? <p className="text-muted-foreground flex gap-2"><Loader2 className="w-4 h-4 animate-spin" /> Loading quizzes…</p> :
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {quizzes.map(quiz => (
            <button key={quiz._id} disabled={busy} onClick={() => startQuiz(quiz._id)} className="text-left rounded-xl border hover:border-primary/50 transition disabled:opacity-50">
              <div className="p-4 border-b"><div className="flex items-start justify-between"><div className="w-12 h-12 rounded-xl gradient-primary flex items-center justify-center"><BookOpen className="w-6 h-6 text-primary-foreground" /></div><span className="text-xs px-2 py-1 rounded border capitalize">{quiz.difficulty}</span></div><h3 className="text-lg font-semibold mt-3">{quiz.title}</h3></div>
              <div className="p-4 space-y-3"><span className="inline-block px-2 py-1 rounded-md bg-muted text-sm">{quiz.topic}</span><div className="flex items-center justify-between text-sm text-muted-foreground"><span className="flex items-center gap-1"><Clock className="w-4 h-4" />{quiz.questions.length} + 3 MCQs + 2 written</span><ChevronRight className="w-5 h-5" /></div></div>
            </button>
          ))}
        </div>}
      {!loading && !quizzes.length && <p className="text-muted-foreground text-sm">No shared quizzes yet. You can generate an AI assessment above.</p>}
    </div>
  );
}
