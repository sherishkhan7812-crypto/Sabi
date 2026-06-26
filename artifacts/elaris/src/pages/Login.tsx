import { useState } from "react";
import { Link } from "wouter";
import { useAuth } from "@/contexts/AuthContext";

function loginErrMsg(err: any): string {
  const code: string = err?.code ?? "";
  const msg: string = err?.message ?? "";
  // Firebase v9+ uses auth/invalid-credential; some versions use auth/invalid-login-credentials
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
  if (code === "auth/user-disabled") {
    return "This account has been disabled.";
  }
  if (code === "auth/network-request-failed") {
    return "Network error. Please check your connection and try again.";
  }
  // Show the raw Firebase error code so we can diagnose unknown issues
  return `Sign-in failed (${code || "unknown"}): ${msg}`;
}

export default function Login() {
  const { login } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      // Trim email to avoid invisible whitespace mismatches
      await login(email.trim(), password);
    } catch (err: any) {
      console.error("[Elaris] Login error code:", err?.code, "message:", err?.message);
      setError(loginErrMsg(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full flex items-center justify-center relative overflow-hidden" style={{ background: "#080808" }}>
      <div className="bg-animated" />
      <div className="relative z-10 w-full max-w-sm mx-auto px-6 slide-up">
        {/* Logo */}
        <div className="text-center mb-10">
          <div className="inline-flex items-center justify-center mb-4">
            <div
              className="glass-gold glow-gold"
              style={{ width: 64, height: 64, borderRadius: 18, display: "flex", alignItems: "center", justifyContent: "center" }}
            >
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
          <h1 className="text-gradient text-4xl font-bold mb-1" style={{ fontFamily: "'Playfair Display', serif" }}>
            Elaris
          </h1>
          <p style={{ color: "var(--text-secondary)", fontSize: 13 }}>Private. Elegant. Secure.</p>
        </div>

        {/* Form */}
        <div className="glass-gold glow-gold" style={{ borderRadius: 20, padding: "32px 28px" }}>
          <h2 className="text-white font-semibold mb-6" style={{ fontSize: 18 }}>Welcome back</h2>
          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <div>
              <label style={{ fontSize: 12, color: "var(--text-secondary)", letterSpacing: "0.05em", fontWeight: 500 }}>
                EMAIL
              </label>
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
              <label style={{ fontSize: 12, color: "var(--text-secondary)", letterSpacing: "0.05em", fontWeight: 500 }}>
                PASSWORD
              </label>
              <input
                type="password"
                className="input-dark mt-1"
                placeholder="••••••••"
                value={password}
                onChange={e => setPassword(e.target.value)}
                required
                autoComplete="current-password"
              />
            </div>
            {error && (
              <p style={{ color: "#f87171", fontSize: 13, background: "rgba(248,113,113,0.08)", border: "1px solid rgba(248,113,113,0.2)", borderRadius: 8, padding: "8px 12px", lineHeight: 1.5 }}>
                {error}
              </p>
            )}
            <button type="submit" className="btn-gold mt-2" disabled={loading}>
              {loading ? "Signing in…" : "Sign In"}
            </button>
          </form>
          <div className="text-center mt-6" style={{ fontSize: 13, color: "var(--text-secondary)" }}>
            No account?{" "}
            <Link to="/register" style={{ color: "var(--gold)", textDecoration: "none", fontWeight: 500 }}>
              Create one
            </Link>
          </div>
        </div>

        <p className="text-center mt-6" style={{ fontSize: 11, color: "var(--text-secondary)", opacity: 0.5 }}>
          End-to-end encrypted · No phone number required
        </p>
      </div>
    </div>
  );
}
