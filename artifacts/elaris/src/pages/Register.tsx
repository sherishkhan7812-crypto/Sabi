import { useState } from "react";
import { Link } from "wouter";
import { restDocExists } from "@/lib/firestoreRest";
import { useAuth } from "@/contexts/AuthContext";

const LOGO = `${import.meta.env.BASE_URL}logo.png`;

export default function Register() {
  const { register } = useAuth();
  const [displayName, setDisplayName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!/^[a-z0-9_]{3,20}$/.test(username.toLowerCase())) {
      setError("Username must be 3–20 characters: letters, numbers, or underscores only.");
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }

    setLoading(true);
    try {
      const taken = await restDocExists("usernames", username.toLowerCase());
      if (taken) {
        setError("Username already taken. Please choose another.");
        setLoading(false);
        return;
      }
      await register(email, password, username, displayName);
    } catch (err: any) {
      console.error("[Elaris] Registration error:", err?.code, err?.message, err);
      if (err.code === "auth/email-already-in-use") {
        setError("Email already in use.");
      } else if (err.code?.startsWith("auth/")) {
        setError(err.message || "Registration failed.");
      } else {
        setError(err.message || "Unexpected error. Check console.");
      }
    } finally {
      setLoading(false);
    }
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
      <div className="relative z-10 w-full max-w-sm mx-auto px-6 slide-up" style={{ paddingTop: 24, paddingBottom: 24 }}>

        {/* Logo */}
        <div style={{ textAlign: "center", marginBottom: 24 }}>
          <img
            src={LOGO}
            alt="Elaris"
            style={{ width: 80, height: 80, objectFit: "contain", marginBottom: 10, filter: "drop-shadow(0 4px 16px rgba(255,140,180,0.25))" }}
          />
          <h1 className="text-gradient" style={{ fontSize: 28, fontWeight: 700, fontFamily: "'Playfair Display', serif" }}>Elaris</h1>
          <p style={{ color: "var(--text-secondary)", fontSize: 12, marginTop: 2 }}>Create your private account</p>
        </div>

        <div className="glass-gold glow-gold" style={{ borderRadius: 20, padding: "24px 22px" }}>
          <h2 style={{ fontSize: 16, fontWeight: 600, color: "var(--text-primary)", marginBottom: 18 }}>Join Elaris</h2>
          <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <div>
              <label style={{ fontSize: 11, color: "var(--text-secondary)", letterSpacing: "0.05em", fontWeight: 600, textTransform: "uppercase" as const }}>Display Name</label>
              <input
                className="input-dark"
                style={{ marginTop: 5 }}
                placeholder="Your name"
                value={displayName}
                onChange={e => setDisplayName(e.target.value)}
                required
                autoComplete="name"
              />
            </div>
            <div>
              <label style={{ fontSize: 11, color: "var(--text-secondary)", letterSpacing: "0.05em", fontWeight: 600, textTransform: "uppercase" as const }}>Username</label>
              <div style={{ position: "relative", marginTop: 5 }}>
                <span style={{ position: "absolute", left: 14, top: "50%", transform: "translateY(-50%)", color: "var(--gold)", fontSize: 14 }}>@</span>
                <input
                  className="input-dark"
                  style={{ paddingLeft: 28 }}
                  placeholder="yourhandle"
                  value={username}
                  onChange={e => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""))}
                  required
                  maxLength={20}
                />
              </div>
            </div>
            <div>
              <label style={{ fontSize: 11, color: "var(--text-secondary)", letterSpacing: "0.05em", fontWeight: 600, textTransform: "uppercase" as const }}>Email</label>
              <input
                type="email"
                className="input-dark"
                style={{ marginTop: 5 }}
                placeholder="you@example.com"
                value={email}
                onChange={e => setEmail(e.target.value)}
                required
              />
            </div>
            <div>
              <label style={{ fontSize: 11, color: "var(--text-secondary)", letterSpacing: "0.05em", fontWeight: 600, textTransform: "uppercase" as const }}>Password</label>
              <input
                type="password"
                className="input-dark"
                style={{ marginTop: 5 }}
                placeholder="Min. 6 characters"
                value={password}
                onChange={e => setPassword(e.target.value)}
                required
              />
            </div>
            {error && (
              <div style={{ color: "#f87171", fontSize: 12, background: "rgba(248,113,113,0.08)", border: "1px solid rgba(248,113,113,0.2)", borderRadius: 8, padding: "10px 12px", lineHeight: 1.5 }}>
                {error}
              </div>
            )}
            <button type="submit" className="btn-gold" style={{ marginTop: 6 }} disabled={loading}>
              {loading ? "Creating account…" : "Create Account"}
            </button>
          </form>
          <div style={{ textAlign: "center", marginTop: 18, fontSize: 13, color: "var(--text-secondary)" }}>
            Already have an account?{" "}
            <Link to="/login" style={{ color: "var(--gold)", textDecoration: "none", fontWeight: 600 }}>Sign in</Link>
          </div>
        </div>

        <p style={{ textAlign: "center", marginTop: 16, fontSize: 11, color: "var(--text-secondary)", opacity: 0.5 }}>
          No phone number · No ads · Always private
        </p>
      </div>
    </div>
  );
}
