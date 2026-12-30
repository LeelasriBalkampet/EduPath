import { useState } from "react";
import { ArrowLeft, ArrowRight, Eye, EyeOff, Loader2 } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import hero from "../assets/learning-hero.webp";

export default function LoginForm({onBack,onSuccess,onRegister}){
 const {login}=useAuth();
 const [email,setEmail]=useState(""),[password,setPassword]=useState(""),[show,setShow]=useState(false),[busy,setBusy]=useState(false),[waiting,setWaiting]=useState(false),[error,setError]=useState("");
 async function submit(e){
  e.preventDefault();setError("");setBusy(true);setWaiting(false);
  const timer=setTimeout(()=>setWaiting(true),2500);
  try{const result=await login(email.trim(),password);if(result.success)onSuccess?.();else setError(result.error||"Unable to sign in. Check your email and password.");}
  catch{setError("Could not connect to EduPath. Try again.");}finally{clearTimeout(timer);setBusy(false);setWaiting(false);}
 }
 return <main className="premium-auth"><div className="auth-form-side"><button className="premium-back" onClick={onBack}><ArrowLeft size={17}/> Home</button><div className="auth-form-inner"><div className="premium-wordmark"><span>e<span>.</span></span> EduPath</div><h1>Welcome back.</h1><p>Sign in with your registered account.</p><form onSubmit={submit} className="premium-form"><label>Email address<input type="email" autoComplete="username" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com"/></label><label>Password<div className="password-wrap"><input type={show?"text":"password"} autoComplete="current-password" required value={password} onChange={e=>setPassword(e.target.value)}/><button type="button" aria-label={show?"Hide password":"Show password"} onClick={()=>setShow(!show)}>{show?<EyeOff size={19}/>:<Eye size={19}/>}</button></div></label>{error&&<p role="alert" className="premium-error">{error}</p>}{waiting&&<p role="status">Connecting to the server…</p>}<button disabled={busy} className="premium-cta" type="submit">{busy?<><Loader2 className="animate-spin" size={19}/> Signing in</>:<>Sign in <ArrowRight size={19}/></>}</button></form><p className="auth-register">New student? <button onClick={onRegister}>Create an account</button></p></div></div><aside className="auth-art-side"><img src={hero} alt="Illustrated student exploring new ideas at a study desk"/><div><h2>Small steps.<br/> Big discoveries.</h2><p>Your learning space, at your own pace.</p></div></aside></main>
}
