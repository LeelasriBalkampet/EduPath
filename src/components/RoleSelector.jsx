import { GraduationCap, ShieldCheck, ArrowLeft, ArrowRight } from "lucide-react";
export default function RoleSelector({ onSelectRole, onBack }) {
  return <main className="role-page">
    <div className="role-content">
      <button onClick={onBack} className="app-button secondary mb-9"><ArrowLeft size={18}/> Back</button>
      <div className="academic-brand mb-6"><span className="brand-mark"><GraduationCap size={24}/></span><strong>EduPath</strong></div>
      <h1 className="text-3xl font-semibold tracking-tight">Choose your workspace</h1>
      <p className="text-muted-foreground mt-2 mb-8">Select your role to continue.</p>
      <div className="grid md:grid-cols-2 gap-5">
        {[
          ["student", GraduationCap, "Student", "Assess your knowledge, ask the AI tutor and follow a personalized study plan."],
          ["admin", ShieldCheck, "Administrator", "Review questions, monitor student progress and manage learning resources."]
        ].map(([id, Icon, name, desc]) => <button className="role-card" key={id} onClick={() => onSelectRole(id)}><span className="app-icon"><Icon size={24}/></span><h2>{name}</h2><p>{desc}</p><span className="role-action">Continue <ArrowRight size={17}/></span></button>)}
      </div>
    </div>
  </main>;
}
