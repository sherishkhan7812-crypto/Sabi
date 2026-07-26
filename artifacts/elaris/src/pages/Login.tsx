import { useState } from "react";
import { Link } from "wouter";
import { sendPasswordResetEmail } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { useAuth } from "@/contexts/AuthContext";
import { restGetDoc } from "@/lib/firestoreRest";

type View = "login" | "reset";

const LOGO = `${import.meta.env.BASE_URL}logo.png`;

function loginErrMsg(err: any): string {
  const code: string = err?.code ?? "";
  const msg: string = err?.message ?? "";
  if (["auth/invalid-credential", "auth/invalid-login-credentials", "auth/user-not-found", "auth/wrong-password"].includes(code)) {
    return "Invalid credentials. Please check your email/username and password.";
  }
  if (code === "auth/too-many-requests") return "Too many failed attempts. Please wait a few minutes.";
  if (code === "auth/user-disabled") return "This account has been disabled.";
  if (code === "auth/network-request-failed") return "Network error. Please check your connection.";
  return `Sign-in failed (${code || "unknown"}): ${msg}`;
}

function resetErrMsg(err: any): string {
  const code: string = err?.code ?? "";
  if (code === "auth/user-not-found" || code === "auth/invalid-email") return "No account found with that email address.";
  if (code === "auth/too-many-requests") return "Too many requests. Please try again later.";
  return err?.message || "Could not send reset email. Try again.";
}

/** Returns email from either an email input or a username lookup */
async function resolveEmail(identifier: string): Promise<string> {
  const isEmail = identifier.includes("@") && identifier.includes(".");
  if (isEmail) return identifier.trim();
  // username lookup
  const doc = await restGetDoc("usernames", identifier.trim().toLowerCase());
  if (!doc?.uid) throw new Error("Username not found. Please check and try again.");
  const userDoc = await restGetDoc("users", doc.uid as string);
  if (!userDoc?.email) throw new Error("Could not find account for that username.");
  return userDoc.email as string;
}

export default function Login() {
  const { login } = useAuth();
  const [view, setView] = useState<View>("login");

  const [identifier, setIdentifier] = useState(""); // email or username
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [loginLoading, setLoginLoading] = useState(false);

  const [resetEmail, setResetEmail] = useState("");
  const [resetError, setResetError] = useState("");
  const [resetSuccess, setResetSuccess] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError("");
    setLoginLoading(true);
    try {
      const email = await resolveEmail(identifier);
      await login(email, password);
    } catch (err: any) {
      console.error("[Elaris] Login error:", err?.code, err?.message);
      if (err?.message && !err?.code) {
        setLoginError(err.message);
      } else {
        setLoginError(loginErrMsg(err));
      }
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
      setResetError(resetErrMsg(err));
    } finally {
      setResetLoading(false);
    }
  };

  const switchToReset = () => {
    const maybeEmail = identifier.includes("@") ? identifier.trim() : "";
    setResetEmail(maybeEmail);
    setResetError("");
    setResetSuccess(false);
    setView("reset");
  };

  return (
    <div
      style={{
        minHeight: "100dvh", width: "100%", display: "flex", alignItems: "center",
        justifyContent: "center", position: "relative", overflow: "hidden",
        background: "var(--bg-primary)",
      }}
    >
      <div className="bg-animated" />
      <div className="relative z-10 w-full max-w-sm mx-auto px-6 slide-up">

        {/* Logo */}
        <div className="text-center mb-8">
          <div style={{ display: "inline-block", marginBottom: 12 }}>
            <img
              src={LOGO}
              alt="Elaris"
              style={{ width: 100, height: 100, objectFit: "contain", filter: "drop-shadow(0 4px 24px rgba(255,140,180,0.3))" }}
            />
          </div>
          <h1 className="text-gradient" style={{ fontSize: 34, fontWeight: 700, fontFamily: "'Playfair Display', serif", lineHeight: 1, marginBottom: 6 }}>Elaris</h1>
          <p style={{ color: "var(--text-secondary)", fontSize: 13 }}>Private. Elegant. Yours.</p>
        </div>

        {view === "login" ? (
          <div className="glass-gold glow-gold" style={{ borderRadius: 20, padding: "28px 24px" }}>
            <h2 style={{ fontSize: 17, fontWeight: 600, color: "var(--text-primary)", marginBottom: 20 }}>Welcome back</h2>
            <form onSubmit={handleLogin} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              <div>
                <label style={{ fontSize: 11, color: "var(--text-secondary)", letterSpacing: "0.05em", fontWeight: 600, textTransform: "uppercase" as const }}>Email or Username</label>
                <input
                  className="input-dark"
                  style={{ marginTop: 6 }}
                  placeholder="you@example.com or @username"
                  value={identifier}
                  onChange={e => setIdentifier(e.target.value)}
                  required
                  autoComplete="email"
                  autoCapitalize="none"
                />
              </div>
              <div>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 6 }}>
                  <label style={{ fontSize: 11, color: "var(--text-secondary)", letterSpacing: "0.05em", fontWeight: 600, textTransform: "uppercase" as const }}>Password</label>
                  <button
                    type="button"
                    onClick={switchToReset}
                    style={{ fontSize: 12, color: "var(--gold)", background: "none", border: "none", cursor: "pointer", padding: 0 }}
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
              <button type="submit" className="btn-gold" style={{ marginTop: 4 }} disabled={loginLoading}>
                {loginLoading ? "Signing in…" : "Sign In"}
              </button>
            </form>
            <div style={{ textAlign: "center", marginTop: 20, fontSize: 13, color: "var(--text-secondary)" }}>
              No account?{" "}
              <Link to="/register" style={{ color: "var(--gold)", textDecoration: "none", fontWeight: 600 }}>Create one</Link>
            </div>
          </div>
        ) : (
          <div className="glass-gold glow-gold" style={{ borderRadius: 20, padding: "28px 24px" }}>
            <button
              type="button"
              onClick={() => setView("login")}
              style={{ display: "flex", alignItems: "center", gap: 6, background: "none", border: "none", cursor: "pointer", color: "var(--text-secondary)", fontSize: 13, marginBottom: 18, padding: 0 }}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M15 18l-6-6 6-6" /></svg>
              Back to Sign In
            </button>
            <h2 style={{ fontSize: 17, fontWeight: 600, color: "var(--text-primary)", marginBottom: 6 }}>Reset password</h2>
            <p style={{ color: "var(--text-secondary)", fontSize: 13, marginBottom: 18, lineHeight: 1.55 }}>
              Enter your email and we'll send a reset link.
            </p>
            {resetSuccess ? (
              <div style={{ textAlign: "center", padding: "12px 0" }}>
                <div style={{ width: 48, height: 48, borderRadius: "50%", background: "color-mix(in srgb, var(--gold) 15%, transparent)", border: "1px solid var(--gold)", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 12px" }}>
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="var(--gold)" strokeWidth="2"><polyline points="20 6 9 17 4 12" /></svg>
                </div>
                <p style={{ color: "var(--text-primary)", fontWeight: 600, marginBottom: 6 }}>Email sent!</p>
                <p style={{ color: "var(--text-secondary)", fontSize: 13 }}>Check <strong style={{ color: "var(--gold)" }}>{resetEmail}</strong> for a reset link.</p>
                <button className="btn-gold" style={{ marginTop: 20 }} onClick={() => setView("login")}>Back to Sign In</button>
              </div>
            ) : (
              <form onSubmit={handleReset} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                <div>
                  <label style={{ fontSize: 11, color: "var(--text-secondary)", letterSpacing: "0.05em", fontWeight: 600, textTransform: "uppercase" as const }}>Email</label>
                  <input
                    type="email"
                    className="input-dark"
                    style={{ marginTop: 6 }}
                    placeholder="you@example.com"
                    value={resetEmail}
                    onChange={e => setResetEmail(e.target.value)}
                    required
                    autoFocus
                  />
                </div>
                {resetError && (
                  <p style={{ color: "#f87171", fontSize: 13, background: "rgba(248,113,113,0.08)", border: "1px solid rgba(248,113,113,0.2)", borderRadius: 8, padding: "8px 12px" }}>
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

        <p style={{ textAlign: "center", marginTop: 20, fontSize: 11, color: "var(--text-secondary)", opacity: 0.5 }}>
          End-to-end encrypted · No phone number required
        </p>
      </div>
    </div>
  );
}
