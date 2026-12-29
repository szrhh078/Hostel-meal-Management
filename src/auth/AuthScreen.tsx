import { useState, type FormEvent } from "react";
import { ArrowRight, Building2, Eye, EyeOff, LockKeyhole, Mail, ShieldCheck, Chrome, Users } from "lucide-react";
import { supabase } from "../lib/supabase";

type Mode = "signin" | "signup" | "join" | "reset";
type Notice = { type: "success" | "error"; text: string };

export default function AuthScreen() {
  const [mode, setMode] = useState<Mode>("signin");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [joinCode, setJoinCode] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<Notice | null>(() => {
    try {
      const saved = sessionStorage.getItem("hms-auth-notice");
      if (!saved) return null;
      sessionStorage.removeItem("hms-auth-notice");
      return JSON.parse(saved) as Notice;
    } catch { return null; }
  });

  const switchMode = (next: Mode) => { setMode(next); setMessage(null); };

  const sendReset = async () => {
    if (!supabase) { setMessage({ type: "error", text: "Supabase is not configured." }); return; }
    if (!email.trim()) { setMessage({ type: "error", text: "Enter your account email first." }); return; }
    setBusy(true); setMessage(null);
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${window.location.origin}/` });
    setBusy(false);
    setMessage(error ? { type: "error", text: error.message } : { type: "success", text: "Password reset email sent. Open the link in your email to choose a new password." });
  };

  const googleSignIn = async () => {
    if (!supabase) { setMessage({ type: "error", text: "Supabase is not configured." }); return; }
    setBusy(true); setMessage(null);
    const { error } = await supabase.auth.signInWithOAuth({ provider: "google", options: { redirectTo: window.location.origin } });
    if (error) { setMessage({ type: "error", text: error.message }); setBusy(false); }
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!supabase) { setMessage({ type: "error", text: "Supabase is not configured. Check your .env.local file and restart Vite." }); return; }
    if ((mode === "join" || (mode === "signup" && joinCode.trim())) && !/^\d{4}$/.test(joinCode.trim())) {
      setMessage({ type: "error", text: "Enter the four-digit joining code supplied by your hostel owner or manager." }); return;
    }
    setBusy(true); setMessage(null);
    try {
      if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(), password,
          options: { data: { full_name: fullName.trim() } },
        });
        if (error) throw error;
        if (joinCode.trim()) {
          if (data.session) {
            const joined = await supabase.rpc("join_hostel_with_code", { p_code: joinCode.trim() });
            if (joined.error) throw joined.error;
            if (joined.data) sessionStorage.setItem('hms-active-hostel', String(joined.data));
            setMessage({ type: "success", text: "Your account is ready and you joined the hostel. Opening your workspace…" });
            window.location.replace(window.location.origin);
            return;
          }
          // Supabase email-confirmation mode: redeem the invitation after the user verifies and signs in.
          sessionStorage.setItem("hms-pending-join-code", joinCode.trim());
          setMessage({ type: "success", text: "Account created. Confirm your email, then sign in. HMS Pro will automatically use your saved joining code." });
        } else if (data.session) {
          setMessage({ type: "success", text: "Account created successfully. Your session is active." });
        } else {
          setMessage({ type: "success", text: "Account created. Check your email for the confirmation link, then return here to sign in." });
        }
      } else if (mode === "join") {
        const signedIn = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (signedIn.error) throw signedIn.error;
        const joined = await supabase.rpc("join_hostel_with_code", { p_code: joinCode.trim() });
        if (joined.error) {
          const reason = joined.error.message || "The joining code could not be accepted.";
          sessionStorage.setItem("hms-auth-notice", JSON.stringify({ type: "error", text: reason } satisfies Notice));
          await supabase.auth.signOut();
          setMessage({ type: "error", text: reason });
          return;
        }
        if (joined.data) sessionStorage.setItem('hms-active-hostel', String(joined.data));
        window.location.replace(window.location.origin);
        return;
      } else if (mode === "signin") {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw error;
      }
    } catch (error) {
      setMessage({ type: "error", text: error instanceof Error ? error.message : "Authentication failed. Please try again." });
    } finally { setBusy(false); }
  };

  return <main className="auth-screen">
    <section className="auth-visual">
      <div className="auth-brand"><div className="brand-mark"><Building2 size={22}/></div><strong>HMS<span>Pro</span></strong></div>
      <div className="auth-visual-copy"><span className="auth-eyebrow">HOSTEL MANAGEMENT, SIMPLIFIED</span><h1>One workspace.<br/><em>Better hostel living.</em></h1><p>Manage residents, rooms, meals and finances with clarity and confidence.</p></div>
      <div className="auth-visual-foot"><ShieldCheck size={16}/> Secure access powered by Supabase</div>
    </section>
    <section className="auth-panel-wrap"><div className="auth-panel">
      <div className="auth-mobile-brand"><div className="brand-mark"><Building2 size={20}/></div><strong>HMS<span>Pro</span></strong></div>
      <div className="auth-heading"><span className="auth-eyebrow">WELCOME TO HMS PRO</span><h2>{mode === "signin" ? "Sign in to your account" : mode === "signup" ? "Create your account" : mode === "join" ? "Join as a hostel member" : "Reset your password"}</h2><p>{mode === "signin" ? "Enter your details to access your hostel workspace." : mode === "signup" ? "Create your personal account. You can also enter a hostel invitation code now." : mode === "join" ? "Already have an account? Sign in here and enter the four-digit code from your hostel owner or manager." : "We will email you a secure password reset link."}</p></div>
      <div className="auth-tabs auth-tabs-three">
        <button type="button" className={mode === "signin" ? "selected" : ""} onClick={() => switchMode("signin")}>Sign in</button>
        <button type="button" className={mode === "signup" ? "selected" : ""} onClick={() => switchMode("signup")}>Create account</button>
        <button type="button" className={mode === "join" ? "selected" : ""} onClick={() => switchMode("join")}><Users size={13}/> Join as member</button>
      </div>
      {mode !== "reset" && mode !== "join" && <button type="button" className="google-button" onClick={googleSignIn} disabled={busy}><Chrome size={17}/> Continue with Google</button>}
      {mode !== "reset" && mode !== "join" && <div className="auth-divider"><span>or continue with email</span></div>}
      <form className="auth-form" onSubmit={submit}>
        {mode === "signup" && <label>Full name<div className="auth-input"><input value={fullName} onChange={e => setFullName(e.target.value)} placeholder="Your full name" autoComplete="name" required minLength={2}/></div></label>}
        <label>Email address<div className="auth-input"><Mail size={17}/><input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" required/></div></label>
        {mode !== "reset" && <label>Password<div className="auth-input"><LockKeyhole size={17}/><input type={showPassword ? "text" : "password"} value={password} onChange={e => setPassword(e.target.value)} placeholder="At least 8 characters" autoComplete={mode === "signin" || mode === "join" ? "current-password" : "new-password"} required minLength={8}/><button type="button" className="password-toggle" aria-label={showPassword ? "Hide password" : "Show password"} onClick={() => setShowPassword(v => !v)}>{showPassword ? <EyeOff size={17}/> : <Eye size={17}/>}</button></div></label>}
        {(mode === "join" || mode === "signup") && <label>Four-digit hostel joining code {mode === "signup" ? <span className="optional">Optional</span> : null}<div className="auth-input"><Users size={17}/><input inputMode="numeric" pattern="[0-9]{4}" maxLength={4} value={joinCode} onChange={e => setJoinCode(e.target.value.replace(/\D/g, "").slice(0, 4))} placeholder="Enter code from owner" autoComplete="one-time-code" required={mode === "join"}/></div></label>}
        {mode === "signin" && message && <div className={`auth-message ${message.type}`} role="status">{message.text}</div>}
        {mode !== "signin" && message && <div className={`auth-message ${message.type}`} role="status">{message.text}</div>}
        <button className="auth-submit" type={mode === "reset" ? "button" : "submit"} onClick={mode === "reset" ? sendReset : undefined} disabled={busy}>{busy ? "Please wait…" : mode === "signin" ? "Sign in" : mode === "signup" ? "Create account" : mode === "join" ? "Sign in & join hostel" : "Send reset link"}<ArrowRight size={17}/></button>
        {mode === "signin" && <button type="button" className="text-action" onClick={() => switchMode("reset")}>Forgot password?</button>}
        {mode === "join" && <button type="button" className="text-action" onClick={() => switchMode("signup")}>New to HMS Pro? Create an account first</button>}
        {mode === "reset" && <button type="button" className="text-action" onClick={() => switchMode("signin")}>Back to sign in</button>}
      </form>
      <p className="auth-legal">A joining code connects your account to a hostel. It is not your password. Keep your account credentials secure.</p>
    </div></section>
  </main>;
}
