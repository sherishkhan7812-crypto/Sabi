import { useState } from "react";
import { Link } from "wouter";
import { sendPasswordResetEmail } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { useAuth } from "@/contexts/AuthContext";

type View = "login" | "reset";

function loginErrMsg(err: any): string {
  const code: string = err?.code ?? "";
  const msg: string = err?.message ?? "";
  if (
    code === "auth/invalid-credential" ||
    code === "auth/invalid-login-credentials" ||
    code === "auth/user-not-found" ||
    code === "auth/wrong-password"
  ) {
    return "Invalid email or password. Please check your credentials and try again.";
  }
  if (code === "auth/too-many-requests") {
    return "Too many failed attempts. Please wait a few minutes before trying again.";
  }
  if (code === "auth/user-disabled") return "This account has been disabled.";
  if (code === "auth/network-request-failed") return "Network error. Please check your connection.";
  return `Sign-in failed (${code || "unknown"}): ${msg}`;
}

function resetErrMsg(err: any): string {
  const code: string = err?.code ?? "";
  if (code === "auth/user-not-found" || code === "auth/invalid-email") {
    return "No account found with that email address.";
  }
  if (code === "auth/too-many-requests") return "Too many requests. Please try again later.";
  return err?.message || "Could not send reset email. Try again.";
}

export default function Login() {
  const { login } = useAuth();
  const [view, setView] = useState<View>("login");

  // Login state
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [loginLoading, setLoginLoading] = useState(false);

  // Reset state
  const [resetEmail, setResetEmail] = useState("");
  const [resetError, setResetError] = useState("");
  const [resetSuccess, setResetSuccess] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError("");
    setLoginLoading(true);
    try {
      await login(email.trim(), password);
    } catch (err: any) {
      console.error("[Elaris] Login error:", err?.code, err?.message);
      setLoginError(loginErrMsg(err));
    } finally {
      setLoginLoading(false);
    }
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetError("");
    setResetSuccess(false);
    setResetLoading(true);
    try {
      await sendPasswordResetEmail(auth, resetEmail.trim());
      setResetSuccess(true);
    } catch (err: any) {
      console.error("[Elaris] Reset error:", err?.code, err?.message);
      setResetError(resetErrMsg(err));
    } finally {
      setResetLoading(false);
    }
  };

  const switchToReset = () => {
    setResetEmail(email.trim()); // pre-fill with whatever they typed in login
    setResetError("");
    setResetSuccess(false);
    setView("reset");
  };

  return (
    <div className="min-h-screen w-full flex items-center justify-center relative overflow-hidden" style={{ background: "#080808" }}>
      <div className="bg-animated" />
      <div className="relative z-10 w-full max-w-sm mx-auto px-6 slide-up">

        {/* Logo */}
        <div className="text-center mb-10">
          <div className="inline-flex items-center justify-center mb-4">
            <div className="glass-gold glow-gold" style={{ width: 64, height: 64, borderRadius: 18, display: "flex", alignItems: "center", justifyContent: "center" }}>
              <svg width="32" height="32" viewBox="0 0 32 32" fill="none">
                <path d="M16 4C9.373 4 4 9.373 4 16c0 2.122.554 4.116 1.527 5.845L4 28l6.5-1.5A11.93 11.93 0 0016 28c6.627 0 12-5.373 12-12S22.627 4 16 4z" fill="url(#goldGrad)" />
                <defs>
                  <linearGradient id="goldGrad" x1="4" y1="4" x2="28" y2="28">
                    <stop stopColor="#e8c96a" />
                    <stop offset="1" stopColor="#a07830" />
                  </linearGradient>
                </defs>
              </svg>
            </div>
          </div>
          <h1 className="text-gradient text-4xl font-bold mb-1" style={{ fontFamily: "'Playfair Display', serif" }}>Elaris</h1>
          <p style={{ color: "var(--text-secondary)", fontSize: 13 }}>Private. Elegant. Secure.</p>
        </div>

        {view === "login" ? (
          <div className="glass-gold glow-gold" style={{ borderRadius: 20, padding: "32px 28px" }}>
            <h2 className="text-white font-semibold mb-6" style={{ fontSize: 18 }}>Welcome back</h2>
            <form onSubmit={handleLogin} className="flex flex-col gap-4">
              <div>
                <label style={{ fontSize: 12, color: "var(--text-secondary)", letterSpacing: "0.05em", fontWeight: 500 }}>EMAIL</label>
                <input
                  type="email"
                  className="input-dark mt-1"
                  placeholder="you@example.com"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  required
                  autoComplete="email"
                />
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label style={{ fontSize: 12, color: "var(--text-secondary)", letterSpacing: "0.05em", fontWeight: 500 }}>PASSWORD</label>
                  <button
                    type="button"
                    onClick={switchToReset}
                    style={{ fontSize: 12, color: "var(--gold)", background: "none", border: "none", cursor: "pointer", padding: 0, textDecoration: "none" }}
                  >
                    Forgot password?
                  </button>
                </div>
                <input
                  type="password"
                  className="input-dark"
                  placeholder="••••••••"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  required
                  autoComplete="current-password"
                />
              </div>
              {loginError && (
                <p style={{ color: "#f87171", fontSize: 13, background: "rgba(248,113,113,0.08)", border: "1px solid rgba(248,113,113,0.2)", borderRadius: 8, padding: "8px 12px", lineHeight: 1.5 }}>
                  {loginError}
                </p>
              )}
              <button type="submit" className="btn-gold mt-2" disabled={loginLoading}>
                {loginLoading ? "Signing in…" : "Sign In"}
              </button>
            </form>
            <div className="text-center mt-6" style={{ fontSize: 13, color: "var(--text-secondary)" }}>
              No account?{" "}
              <Link to="/register" style={{ color: "var(--gold)", textDecoration: "none", fontWeight: 500 }}>Create one</Link>
            </div>
          </div>
        ) : (
          <div className="glass-gold glow-gold" style={{ borderRadius: 20, padding: "32px 28px" }}>
            {/* Back button */}
            <button
              type="button"
              onClick={() => setView("login")}
              style={{ display: "flex", alignItems: "center", gap: 6, background: "none", border: "none", cursor: "pointer", color: "var(--text-secondary)", fontSize: 13, marginBottom: 20, padding: 0 }}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M15 18l-6-6 6-6" />
              </svg>
              Back to Sign In
            </button>

            <h2 className="text-white font-semibold mb-2" style={{ fontSize: 18 }}>Reset password</h2>
            <p style={{ color: "var(--text-secondary)", fontSize: 13, marginBottom: 20, lineHeight: 1.5 }}>
              Enter your account email and we'll send you a link to reset your password.
            </p>

            {resetSuccess ? (
              <div style={{ textAlign: "center", padding: "16px 0" }}>
                <div style={{ width: 48, height: 48, borderRadius: "50%", background: "rgba(201,168,76,0.15)", border: "1px solid var(--gold)", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 12px" }}>
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#c9a84c" strokeWidth="2">
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                </div>
                <p className="text-white font-semibold" style={{ fontSize: 15, marginBottom: 6 }}>Email sent!</p>
                <p style={{ color: "var(--text-secondary)", fontSize: 13, lineHeight: 1.5 }}>
                  Check <strong style={{ color: "var(--gold)" }}>{resetEmail}</strong> for a password reset link. It may take a minute to arrive.
                </p>
                <button
                  type="button"
                  onClick={() => setView("login")}
                  className="btn-gold"
                  style={{ marginTop: 20, width: "100%" }}
                >
                  Back to Sign In
                </button>
              </div>
            ) : (
              <form onSubmit={handleReset} className="flex flex-col gap-4">
                <div>
                  <label style={{ fontSize: 12, color: "var(--text-secondary)", letterSpacing: "0.05em", fontWeight: 500 }}>EMAIL</label>
                  <input
                    type="email"
                    className="input-dark mt-1"
                    placeholder="you@example.com"
                    value={resetEmail}
                    onChange={e => setResetEmail(e.target.value)}
                    required
                    autoFocus
                    autoComplete="email"
                  />
                </div>
                {resetError && (
                  <p style={{ color: "#f87171", fontSize: 13, background: "rgba(248,113,113,0.08)", border: "1px solid rgba(248,113,113,0.2)", borderRadius: 8, padding: "8px 12px", lineHeight: 1.5 }}>
                    {resetError}
                  </p>
                )}
                <button type="submit" className="btn-gold" disabled={resetLoading}>
                  {resetLoading ? "Sending…" : "Send Reset Link"}
                </button>
              </form>
            )}
          </div>
        )}

        <p className="text-center mt-6" style={{ fontSize: 11, color: "var(--text-secondary)", opacity: 0.5 }}>
          End-to-end encrypted · No phone number required
        </p>
      </div>
    </div>
  );
}
