import { useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { CheckCircle, XCircle, Target, Loader2, ShieldCheck, AlertCircle } from "lucide-react";
import AILearningPlan from "./AILearningPlan";
import api from "../../utils/api";

function Review({ title, questions }) {
  return <section className="border rounded-xl p-5 space-y-3">
    <h3 className="font-semibold">{title}</h3>
    {questions.map(q => <div key={q.questionId} className={`rounded-lg border p-3 flex gap-3 ${q.isCorrect ? "border-success/30 bg-success/5" : "border-destructive/30 bg-destructive/5"}`}>
      {q.isCorrect ? <CheckCircle className="w-5 h-5 text-success shrink-0" /> : <XCircle className="w-5 h-5 text-destructive shrink-0" />}
      <div className="space-y-1 text-sm"><p className="font-medium whitespace-pre-wrap">{q.text}</p><p className="text-muted-foreground">Your answer: {q.options[q.selectedAnswer]}</p><p>Correct answer: {q.options[q.correctAnswer]}</p>{q.explanation && <p className="text-muted-foreground whitespace-pre-wrap">{q.explanation}</p>}</div>
    </div>)}
  </section>;
}

export default function QuizAttempt({ session, onComplete }) {
  const { refreshUser } = useAuth();
  const [currentSession, setCurrentSession] = useState(session);
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);
  const [practiceAllowed, setPracticeAllowed] = useState(false);
  const { questions, stage } = currentSession;
  const question = questions[index];
  const complete = questions.every(q => Number.isInteger(answers[q._id]));

  async function submit(practice = false) {
    setBusy(true); setError("");
    try {
      const data = questions.map(q => ({ questionId: q._id, selectedAnswer: answers[q._id] }));
      if (stage === "initial" && !practice) {
        const response = await api.quizzes.submitInitial(currentSession.id, data);
        setCurrentSession(response.session); setIndex(0); setAnswers({}); setPracticeAllowed(false);
      } else {
        const response = practice ? await api.quizzes.finishPractice(currentSession.id, data) : await api.quizzes.submitVerification(currentSession.id, data);
        setResult(response.result);
        if (!practice) {
          try { await refreshUser(); } catch { /* result was saved on server */ }
        }
      }
    } catch (err) {
      setError(err.message || "Could not submit. Try again.");
      if (stage === "initial" && !practice) setPracticeAllowed(true);
    } finally { setBusy(false); }
  }

  if (result) return <div className="max-w-2xl mx-auto space-y-6 animate-scale-in">
    <div className="rounded-xl border p-7 text-center space-y-4">
      <div className="w-16 h-16 rounded-full gradient-primary mx-auto flex items-center justify-center"><Target className="w-8 h-8 text-primary-foreground" /></div>
      <h2 className="text-2xl font-bold">{result.practiceOnly ? "Practice completed" : "Assessment completed"}</h2>
      <p className="text-muted-foreground">{currentSession.title}</p>
      <div className="grid grid-cols-2 gap-3 text-left">
        <div className="rounded-lg bg-muted p-3"><p className="text-sm text-muted-foreground">Initial quiz</p><p className="text-2xl font-bold">{result.initialScore}%</p></div>
        {!result.practiceOnly && <div className="rounded-lg bg-muted p-3"><p className="text-sm text-muted-foreground">Follow-up quiz</p><p className="text-2xl font-bold">{result.verificationScore}%</p></div>}
      </div>
      {!result.practiceOnly ? <>
        <div><p className="text-sm text-muted-foreground">Conservative learning score</p><p className="text-5xl font-bold">{result.score}%</p></div>
        <p className="text-sm text-muted-foreground">The lower of the two scores guides your learning path. This is a learning indicator, not a cheating detector.</p>
        <p className={`rounded-lg p-3 text-sm ${result.needsReview ? "bg-warning/10 text-warning" : "bg-success/10 text-success"}`}>{result.needsReview ? "Further review recommended. The results suggest that more concept practice may help." : "Both stages completed. Your study recommendations have been updated."}</p>
      </> : <p className="rounded-lg bg-muted p-3 text-sm text-muted-foreground">Follow-up was not completed. This practice score does not update your mastery dashboard or learning-path history.</p>}
    </div>
    {!result.practiceOnly && <AILearningPlan quizId={result.quizId || currentSession.quizId} />}
    <Review title="Initial quiz review" questions={result.initialReview} />
    {!result.practiceOnly && <Review title="Concept verification review" questions={result.verificationReview} />}
    <button onClick={onComplete} className="w-full py-3 rounded-xl bg-primary text-primary-foreground font-medium">Back to Quizzes</button>
  </div>;

  return <div className="max-w-2xl mx-auto rounded-xl border animate-fade-in">
    <div className="p-6 border-b space-y-3">
      <div className="flex justify-between gap-2 text-sm"><span className="font-medium flex items-center gap-2 text-primary">{stage === "verification" && <ShieldCheck className="w-4 h-4" />}{stage === "initial" ? "Stage 1 · Initial quiz" : "Stage 2 · Concept verification"}</span><span className="text-muted-foreground">{index + 1} / {questions.length}</span></div>
      <p className="text-sm text-muted-foreground">{stage === "verification" ? "Apply the same concepts in new situations. Answers are revealed after both stages." : currentSession.topic}</p>
      <div className="w-full h-2 bg-muted rounded-full overflow-hidden"><div className="h-full bg-primary transition-all" style={{ width: `${((index + 1) / questions.length) * 100}%` }} /></div>
    </div>
    <div className="p-6 space-y-5">
      <h3 className="text-lg font-semibold whitespace-pre-wrap">{question.text}</h3>
      <div className="space-y-3">{question.options.map((option, i) =>
        <button key={i} disabled={busy} aria-pressed={answers[question._id] === i} onClick={() => setAnswers(a => ({ ...a, [question._id]: i }))} className={`w-full p-4 text-left rounded-xl border-2 ${answers[question._id] === i ? "border-primary bg-primary/5" : "border-border hover:border-primary/50"}`}>
          <span className="flex gap-3"><span className="w-8 h-8 rounded-full bg-muted flex items-center justify-center shrink-0">{String.fromCharCode(65+i)}</span><span className="whitespace-pre-wrap">{option}</span></span>
        </button>)}</div>
      {error && <p role="alert" className="text-sm text-destructive flex gap-2"><AlertCircle className="w-4 h-4 shrink-0" /> {error}</p>}
      <div className="flex justify-between pt-3">
        <button disabled={index === 0 || busy} onClick={() => setIndex(i => i-1)} className="px-4 py-2 border rounded disabled:opacity-50">Previous</button>
        {index < questions.length-1 ? <button disabled={busy || !Number.isInteger(answers[question._id])} onClick={() => setIndex(i => i+1)} className="px-4 py-2 rounded bg-primary text-primary-foreground disabled:opacity-50">Next</button>
          : <button disabled={busy || !complete} onClick={() => submit()} className="px-4 py-2 rounded bg-primary text-primary-foreground disabled:opacity-50 flex items-center gap-2">{busy && <Loader2 className="w-4 h-4 animate-spin" />}{busy ? "Processing…" : stage === "initial" ? "Start verification" : "Submit assessment"}</button>}
      </div>
      {practiceAllowed && stage === "initial" && <button disabled={busy || !complete} onClick={() => submit(true)} className="text-sm underline text-muted-foreground disabled:opacity-50">Finish as unverified practice instead</button>}
    </div>
  </div>;
}
