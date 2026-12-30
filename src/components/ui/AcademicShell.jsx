import { GraduationCap, LogOut, Globe } from "lucide-react";

export default function AcademicShell({ user, role, tabs, activeTab, onTab, logout, language, onLanguage, children }) {
  const current = tabs.find(t => t.id === activeTab) || tabs[0];
  if(role==="student")return <div className="studio-shell">
    <header className="studio-topbar">
      <button className="studio-brand" onClick={()=>onTab("dashboard")} aria-label="EduPath dashboard"><span className="premium-wordmark"><span>e<span>.</span></span> EduPath</span></button>
      <nav className="studio-nav" aria-label="Student navigation">{tabs.map(({id,label,icon:Icon})=><button key={id} aria-current={activeTab===id?"page":undefined} onClick={()=>onTab(id)} className={activeTab===id?"selected":""}><Icon size={18}/><span>{label}</span></button>)}</nav>
      <div className="studio-top-actions">{onLanguage&&<label className="studio-language"><Globe size={17}/><span className="sr-only">Tutor language</span><select aria-label="Tutor language" value={language||"en"} onChange={e=>onLanguage(e.target.value)}><option value="en">English</option><option value="hi">हिंदी</option><option value="te">తెలుగు</option></select></label>}<div className="studio-account"><span className="studio-avatar">{(user?.name||"U").slice(0,1).toUpperCase()}</span><strong>{user?.name||"Student"}</strong><button title="Log out" aria-label="Log out" onClick={logout}><LogOut size={18}/></button></div></div>
    </header>
    <main className="studio-content"><div className="page-enter" key={activeTab}>{children}</div></main>
  </div>;
  return (
    <div className="academic-shell">
      <aside className="academic-sidebar">
        <div className="academic-brand"><span className="brand-mark"><GraduationCap size={23} /></span><div><strong>EduPath</strong><span>{role === "admin" ? "Administration" : "Student workspace"}</span></div></div>
        <nav className="academic-nav" aria-label="Workspace navigation">
          {tabs.map(({ id, label, icon: Icon }) => <button key={id} aria-current={activeTab === id ? "page" : undefined} onClick={() => onTab(id)} className={activeTab === id ? "selected" : ""}><Icon size={19} /><span>{label}</span></button>)}
        </nav>
        <div className="academic-account">
          <div className="account-avatar">{(user?.name || "U").slice(0, 1).toUpperCase()}</div>
          <div className="min-w-0 flex-1"><p className="font-medium truncate text-sm">{user?.name || "User"}</p><p className="text-xs text-muted-foreground">{role === "admin" ? "Administrator" : "Student"}</p></div>
          <button onClick={logout} aria-label="Log out" title="Log out" className="account-logout"><LogOut size={18}/></button>
        </div>
      </aside>
      <div className="academic-workspace">
        <header className="academic-topbar">
          <div className="min-w-0"><p className="text-xs text-muted-foreground">{role === "admin" ? "Administration" : "My workspace"}</p><h1>{current.label}</h1></div>
          {onLanguage && <label className="academic-language"><Globe size={17} /><span className="sr-only">Tutor language</span><select value={language || "en"} onChange={e => onLanguage(e.target.value)}><option value="en">English</option><option value="hi">हिंदी</option><option value="te">తెలుగు</option></select></label>}
          <button className="mobile-logout" onClick={logout} aria-label="Log out"><LogOut size={18}/></button>
        </header>
        <main className="academic-content">{children}</main>
      </div>
    </div>
  );
}
