import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { LayoutSidebar } from "@/components/Layout";
import { useLocation } from "wouter";

function ChangePasswordModal({ onClose }: { onClose: () => void }) {
  const { changePassword } = useAuth();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!current || !next || !confirm) { setError("All fields are required."); return; }
    if (next.length < 6) { setError("New password must be at least 6 characters."); return; }
    if (next !== confirm) { setError("Passwords don't match."); return; }
    setSaving(true);
    try {
      await changePassword(current, next);
      setSuccess(true);
      setTimeout(onClose, 1800);
    } catch (err: any) {
      const code = err?.code || "";
      if (code === "auth/wrong-password" || code === "auth/invalid-credential") {
        setError("Current password is incorrect.");
      } else if (code === "auth/too-many-requests") {
        setError("Too many attempts. Please try again later.");
      } else if (code === "auth/weak-password") {
        setError("New password is too weak. Use at least 6 characters.");
      } else {
        setError("Could not update password. Please try again.");
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      style={{ position: "fixed", inset: 0, zIndex: 200, display: "flex", alignItems: "center", justifyContent: "center", background: "rgba(0,0,0,0.7)", backdropFilter: "blur(6px)" }}
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="glass" style={{ width: "100%", maxWidth: 360, margin: "0 16px", borderRadius: 20, padding: "28px 24px", border: "1px solid var(--border-gold)" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 22 }}>
          <h3 style={{ fontSize: 17, fontWeight: 700, color: "var(--text-primary)", margin: 0 }}>Change Password</h3>
          <button onClick={onClose} style={{ background: "none", border: "none", cursor: "pointer", color: "var(--text-secondary)", padding: 4 }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
          </button>
        </div>

        {success ? (
          <div style={{ textAlign: "center", padding: "16px 0" }}>
            <div style={{ fontSize: 36, marginBottom: 12 }}>✓</div>
            <p style={{ color: "#22c55e", fontSize: 14, fontWeight: 600 }}>Password updated successfully!</p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <div>
              <label style={{ fontSize: 11, color: "var(--text-secondary)", letterSpacing: "0.06em", fontWeight: 600, textTransform: "uppercase" }}>Current Password</label>
              <input
                type="password"
                className="input-dark"
                style={{ marginTop: 6 }}
                value={current}
                onChange={e => setCurrent(e.target.value)}
                placeholder="••••••••"
                autoFocus
              />
            </div>
            <div>
              <label style={{ fontSize: 11, color: "var(--text-secondary)", letterSpacing: "0.06em", fontWeight: 600, textTransform: "uppercase" }}>New Password</label>
              <input
                type="password"
                className="input-dark"
                style={{ marginTop: 6 }}
                value={next}
                onChange={e => setNext(e.target.value)}
                placeholder="Min. 6 characters"
              />
            </div>
            <div>
              <label style={{ fontSize: 11, color: "var(--text-secondary)", letterSpacing: "0.06em", fontWeight: 600, textTransform: "uppercase" }}>Confirm New Password</label>
              <input
                type="password"
                className="input-dark"
                style={{ marginTop: 6 }}
                value={confirm}
                onChange={e => setConfirm(e.target.value)}
                placeholder="••••••••"
              />
            </div>

            {error && (
              <p style={{ fontSize: 12, color: "#f87171", background: "rgba(248,113,113,0.06)", border: "1px solid rgba(248,113,113,0.2)", borderRadius: 8, padding: "8px 12px" }}>
                {error}
              </p>
            )}

            <button
              type="submit"
              className="btn-gold"
              disabled={saving}
              style={{ marginTop: 4 }}
            >
              {saving ? "Updating…" : "Update Password"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

export default function Settings() {
  const { user, userProfile, logout } = useAuth();
  const [, navigate] = useLocation();
  const [loggingOut, setLoggingOut] = useState(false);
  const [showChangePassword, setShowChangePassword] = useState(false);

  const handleLogout = async () => {
    setLoggingOut(true);
    await logout();
    navigate("/login");
  };

  const sections = [
    {
      title: "Account",
      items: [
        {
          icon: (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2" /><circle cx="12" cy="7" r="4" /></svg>
          ),
          label: "Edit Profile",
          sub: "Change your name, username, bio",
          action: () => navigate("/profile"),
        },
        {
          icon: (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="11" width="18" height="11" rx="2" ry="2" /><path d="M7 11V7a5 5 0 0110 0v4" /></svg>
          ),
          label: "Change Password",
          sub: "Update your account password",
          action: () => setShowChangePassword(true),
        },
        {
          icon: (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" /></svg>
          ),
          label: "Privacy",
          sub: "Control who can see your profile",
          action: () => navigate("/profile"),
        },
      ],
    },
    {
      title: "Messages",
      items: [
        {
          icon: (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M19 21l-7-5-7 5V5a2 2 0 012-2h10a2 2 0 012 2z" /></svg>
          ),
          label: "Saved Messages",
          sub: "Your bookmarked messages",
          action: () => navigate("/saved"),
        },
        {
          icon: (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z" /><polyline points="14 2 14 8 20 8" /></svg>
          ),
          label: "Notes",
          sub: "Private notes to yourself",
          action: () => navigate("/saved"),
        },
      ],
    },
    {
      title: "About",
      items: [
        {
          icon: (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" /></svg>
          ),
          label: "About Elaris",
          sub: "Version 1.0 · Privacy-first messaging",
          action: () => {},
        },
      ],
    },
  ];

  return (
    <LayoutSidebar>
      {showChangePassword && (
        <ChangePasswordModal onClose={() => setShowChangePassword(false)} />
      )}

      <div style={{ flex: 1, overflowY: "auto" }}>
        <div style={{ padding: "20px 20px 12px", borderBottom: "1px solid var(--border-subtle)" }}>
          <h2 style={{ fontSize: 18, fontWeight: 600, color: "var(--text-primary)" }}>Settings</h2>
        </div>

        {/* Profile card */}
        <div style={{ padding: "16px" }}>
          <div
            className="glass-gold"
            style={{ borderRadius: 16, padding: "16px", display: "flex", alignItems: "center", gap: 14, cursor: "pointer" }}
            onClick={() => navigate("/profile")}
          >
            <div style={{
              width: 52, height: 52, borderRadius: "50%",
              background: "linear-gradient(135deg, rgba(201,168,76,0.3), rgba(201,168,76,0.1))",
              display: "flex", alignItems: "center", justifyContent: "center",
              fontSize: 22, fontWeight: 700, color: "var(--gold)", flexShrink: 0
            }}>
              {userProfile?.displayName?.charAt(0).toUpperCase() || "?"}
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontWeight: 600, fontSize: 15, color: "var(--text-primary)" }}>{userProfile?.displayName}</div>
              <div style={{ fontSize: 12, color: "var(--gold)", marginTop: 2 }}>@{userProfile?.username}</div>
              <div style={{ fontSize: 11, color: "var(--text-secondary)", marginTop: 1 }}>{user?.email}</div>
            </div>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--text-secondary)" strokeWidth="2"><path d="M9 18l6-6-6-6" /></svg>
          </div>
        </div>

        {/* Sections */}
        {sections.map(section => (
          <div key={section.title} style={{ padding: "0 16px 8px" }}>
            <p style={{ fontSize: 11, color: "var(--text-secondary)", letterSpacing: "0.08em", fontWeight: 600, padding: "8px 4px 6px", textTransform: "uppercase" }}>
              {section.title}
            </p>
            <div className="glass" style={{ borderRadius: 14, overflow: "hidden" }}>
              {section.items.map((item, idx) => (
                <button
                  key={item.label}
                  onClick={item.action}
                  style={{
                    width: "100%", display: "flex", alignItems: "center", gap: 14,
                    padding: "14px 16px", background: "none", border: "none", cursor: "pointer",
                    borderBottom: idx < section.items.length - 1 ? "1px solid var(--border-subtle)" : "none",
                    textAlign: "left"
                  }}
                >
                  <span style={{ color: "var(--gold)", display: "flex", flexShrink: 0 }}>{item.icon}</span>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 14, color: "var(--text-primary)", fontWeight: 500 }}>{item.label}</div>
                    <div style={{ fontSize: 12, color: "var(--text-secondary)", marginTop: 1 }}>{item.sub}</div>
                  </div>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--text-secondary)" strokeWidth="2"><path d="M9 18l6-6-6-6" /></svg>
                </button>
              ))}
            </div>
          </div>
        ))}

        {/* Sign out */}
        <div style={{ padding: "8px 16px 32px" }}>
          <button
            onClick={handleLogout}
            disabled={loggingOut}
            style={{
              width: "100%", padding: "14px", borderRadius: 14,
              background: "rgba(248,113,113,0.06)", border: "1px solid rgba(248,113,113,0.2)",
              color: "#f87171", fontSize: 14, fontWeight: 600, cursor: "pointer",
              display: "flex", alignItems: "center", justifyContent: "center", gap: 8
            }}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4" /><polyline points="16 17 21 12 16 7" /><line x1="21" y1="12" x2="9" y2="12" /></svg>
            {loggingOut ? "Signing out…" : "Sign Out"}
          </button>
        </div>
      </div>
    </LayoutSidebar>
  );
}
