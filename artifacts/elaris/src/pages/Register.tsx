import { useState } from "react";
import { Link } from "wouter";
import { doc, getDoc } from "firebase/firestore";
import { db, firestoreReady } from "@/lib/firebase";
import { useAuth } from "@/contexts/AuthContext";

function firestoreErrMsg(err: any): string {
  const msg: string = err?.message ?? "";
  const code: string = err?.code ?? "";
  if (code === "permission-denied" || code === "PERMISSION_DENIED")
    return "Firestore security rules are blocking access. Set your rules to allow read/write in the Firebase Console → Firestore → Rules.";
  if (code === "not-found")
    return "Firestore database not found. Create a database in Firebase Console → Firestore Database → Create database.";
  if (msg.includes("offline") || code === "unavailable")
    return "Cannot reach Firestore. Make sure your Firebase project has a Firestore database created and that your API key / project ID are correct.";
  return err?.message ?? "An unexpected error occurred.";
}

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
      setError("Username must be 3-20 characters, letters/numbers/underscores only.");
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }

    setLoading(true);
    try {
      await firestoreReady;
      const uSnap = await getDoc(doc(db, "usernames", username.toLowerCase()));
      if (uSnap.exists()) {
        setError("Username already taken. Please choose another.");
        setLoading(false);
        return;
      }
      await register(email, password, username, displayName);
    } catch (err: any) {
      if (err.code === "auth/email-already-in-use") {
        setError("Email already in use.");
      } else if (err.code?.startsWith("auth/")) {
        setError(err.message || "Registration failed.");
      } else {
        setError(firestoreErrMsg(err));
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full flex items-center justify-center relative overflow-hidden" style={{ background: "#080808" }}>
      <div className="bg-animated" />
      <div className="relative z-10 w-full max-w-sm mx-auto px-6 slide-up" style={{ paddingTop: 24, paddingBottom: 24 }}>
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center mb-3">
            <div className="glass-gold glow-gold" style={{ width: 56, height: 56, borderRadius: 16, display: "flex", alignItems: "center", justifyContent: "center" }}>
              <svg width="28" height="28" viewBox="0 0 32 32" fill="none">
                <path d="M16 4C9.373 4 4 9.373 4 16c0 2.122.554 4.116 1.527 5.845L4 28l6.5-1.5A11.93 11.93 0 0016 28c6.627 0 12-5.373 12-12S22.627 4 16 4z" fill="url(#g2)" />
                <defs><linearGradient id="g2" x1="4" y1="4" x2="28" y2="28"><stop stopColor="#e8c96a" /><stop offset="1" stopColor="#a07830" /></linearGradient></defs>
              </svg>
            </div>
          </div>
          <h1 className="text-gradient text-3xl font-bold" style={{ fontFamily: "'Playfair Display', serif" }}>Elaris</h1>
          <p style={{ color: "var(--text-secondary)", fontSize: 12 }}>Create your private account</p>
        </div>

        <div className="glass-gold glow-gold" style={{ borderRadius: 20, padding: "28px 24px" }}>
          <h2 className="text-white font-semibold mb-5" style={{ fontSize: 17 }}>Join Elaris</h2>
          <form onSubmit={handleSubmit} className="flex flex-col gap-3">
            <div>
              <label style={{ fontSize: 11, color: "var(--text-secondary)", letterSpacing: "0.05em", fontWeight: 500 }}>DISPLAY NAME</label>
              <input className="input-dark mt-1" placeholder="Your name" value={displayName} onChange={e => setDisplayName(e.target.value)} required />
            </div>
            <div>
              <label style={{ fontSize: 11, color: "var(--text-secondary)", letterSpacing: "0.05em", fontWeight: 500 }}>USERNAME</label>
              <div className="relative mt-1">
                <span style={{ position: "absolute", left: 14, top: "50%", transform: "translateY(-50%)", color: "var(--gold)", fontSize: 14 }}>@</span>
                <input className="input-dark" style={{ paddingLeft: 28 }} placeholder="yourhandle" value={username} onChange={e => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""))} required maxLength={20} />
              </div>
            </div>
            <div>
              <label style={{ fontSize: 11, color: "var(--text-secondary)", letterSpacing: "0.05em", fontWeight: 500 }}>EMAIL</label>
              <input type="email" className="input-dark mt-1" placeholder="you@example.com" value={email} onChange={e => setEmail(e.target.value)} required />
            </div>
            <div>
              <label style={{ fontSize: 11, color: "var(--text-secondary)", letterSpacing: "0.05em", fontWeight: 500 }}>PASSWORD</label>
              <input type="password" className="input-dark mt-1" placeholder="Min. 6 characters" value={password} onChange={e => setPassword(e.target.value)} required />
            </div>
            {error && (
              <p style={{ color: "#f87171", fontSize: 12, background: "rgba(248,113,113,0.08)", border: "1px solid rgba(248,113,113,0.2)", borderRadius: 8, padding: "8px 12px" }}>{error}</p>
            )}
            <button type="submit" className="btn-gold mt-2" disabled={loading}>
              {loading ? "Creating account…" : "Create Account"}
            </button>
          </form>
          <div className="text-center mt-5" style={{ fontSize: 13, color: "var(--text-secondary)" }}>
            Already have an account?{" "}
            <Link to="/login" style={{ color: "var(--gold)", textDecoration: "none", fontWeight: 500 }}>Sign in</Link>
          </div>
        </div>

        <p className="text-center mt-5" style={{ fontSize: 11, color: "var(--text-secondary)", opacity: 0.5 }}>
          No phone number · No ads · Always private
        </p>
      </div>
    </div>
  );
}
