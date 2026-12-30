import { GraduationCap, ArrowRight, BookOpen, MessageCircle, Target, CheckCircle2, BarChart3 } from "lucide-react";

const features = [
  { icon: BookOpen, title: "Assess your understanding", text: "Take AI-generated quizzes and check your understanding with new application questions." },
  { icon: MessageCircle, title: "Ask your AI tutor", text: "Learn across subjects in English, Hindi or Telugu, with voice input and read-aloud support." },
  { icon: Target, title: "Study with direction", text: "Generate courses, follow their lessons and get targeted study recommendations after assessments." }
];
export default function LandingPage({ onGetStarted, onLogin }) {
  return (
    <div className="landing">
      <header className="landing-header">
        <div className="landing-wrap flex items-center justify-between gap-4">
          <div className="academic-brand"><span className="brand-mark"><GraduationCap size={24} /></span><strong>EduPath</strong></div>
          <div className="flex items-center gap-3"><button className="app-button secondary" onClick={onLogin}>Sign in</button><button className="app-button" onClick={onGetStarted}>Get started <ArrowRight size={16}/></button></div>
        </div>
      </header>
      <main>
        <section className="landing-wrap landing-hero">
          <div>
            <h1>Learn with understanding,<br className="hidden xl:block"/> not guesswork.</h1>
            <p className="landing-lede">Find the concepts you need to practise, get clear explanations in your language, and build a learning plan around what you actually understand.</p>
            <button className="app-button hero-cta" onClick={onGetStarted}>Start learning <ArrowRight size={19}/></button>
          </div>
          <div className="learning-preview">
            <div className="preview-heading"><span className="app-icon"><BarChart3 size={21}/></span><div><strong>Your learning cycle</strong><p>Assess, understand, improve.</p></div></div>
            {[
              [BookOpen, "Assessment", "Test your current knowledge"],
              [CheckCircle2, "Concept verification", "Apply the same idea to a new question"],
              [Target, "Personalized plan", "Focus on topics that need attention"]
            ].map(([Icon,title,description],i) => <div className="preview-step" key={title}><span className="preview-step-icon"><Icon size={20}/></span><div><strong>{title}</strong><p>{description}</p></div>{i < 2 && <ArrowRight size={16} className="text-muted-foreground hidden sm:block ml-auto" />}</div>)}
          </div>
        </section>
        <section className="landing-features landing-wrap">
          <h2>Everything you need to study effectively.</h2>
          <div className="feature-grid">{features.map(({ icon: Icon, title, text }) => <article key={title}><span className="app-icon"><Icon size={21}/></span><h3>{title}</h3><p>{text}</p></article>)}</div>
        </section>
      </main>
      <footer className="landing-footer"><div className="landing-wrap flex justify-between flex-wrap gap-3"><strong>EduPath</strong><span>Personalized learning assistant</span></div></footer>
    </div>
  );
}
