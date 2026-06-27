import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { LayoutSidebar } from "@/components/Layout";
import { useLocation } from "wouter";
import { restUpdateDoc } from "@/lib/firestoreRest";
import { useTheme, THEMES, ThemeId } from "@/contexts/ThemeContext";

/* ─── Toggle ─── */
function Toggle({ on, onChange }: { on: boolean; onChange(v: boolean): void }) {
  return (
    <div
      className={`toggle-track${on ? " on" : ""}`}
      onClick={() => onChange(!on)}
      role="switch"
      aria-checked={on}
    >
      <div className="toggle-thumb" />
    </div>
  );
}

/* ─── Change Password Modal ─── */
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
      if (code === "auth/wrong-password" || code === "auth/invalid-credential") setError("Current password is incorrect.");
      else if (code === "auth/too-many-requests") setError("Too many attempts. Please try again later.");
      else if (code === "auth/weak-password") setError("New password is too weak.");
      else setError("Could not update password. Please try again.");
    } finally { setSaving(false); }
  };

  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 200, display: "flex", alignItems: "center", justifyContent: "center", background: "rgba(0,0,0,0.7)", backdropFilter: "blur(6px)" }}
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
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
            <p style={{ color: "#22c55e", fontSize: 14, fontWeight: 600 }}>Password updated!</p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            {[
              { label: "Current Password", val: current, set: setCurrent },
              { label: "New Password",     val: next,    set: setNext,    placeholder: "Min. 6 characters" },
              { label: "Confirm New",      val: confirm, set: setConfirm },
            ].map(({ label, val, set, placeholder }) => (
              <div key={label}>
                <label style={{ fontSize: 11, color: "var(--text-secondary)", letterSpacing: "0.06em", fontWeight: 600, textTransform: "uppercase" }}>{label}</label>
                <input type="password" className="input-dark" style={{ marginTop: 6 }} value={val} onChange={e => set(e.target.value)} placeholder={placeholder || "••••••••"} />
              </div>
            ))}
            {error && <p style={{ fontSize: 12, color: "#f87171", background: "rgba(248,113,113,0.06)", border: "1px solid rgba(248,113,113,0.2)", borderRadius: 8, padding: "8px 12px" }}>{error}</p>}
            <button type="submit" className="btn-gold" disabled={saving} style={{ marginTop: 4 }}>
              {saving ? "Updating…" : "Update Password"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

/* ─── Section wrapper ─── */
function SettingSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div style={{ padding: "0 16px 8px" }}>
      <p style={{ fontSize: 11, color: "var(--text-secondary)", letterSpacing: "0.08em", fontWeight: 600, padding: "12px 4px 6px", textTransform: "uppercase" }}>
        {title}
      </p>
      <div className="glass" style={{ borderRadius: 14, overflow: "hidden" }}>
        {children}
      </div>
    </div>
  );
}

function SettingRow({
  icon, label, sub, onClick, right, noBorder,
}: {
  icon: React.ReactNode; label: string; sub?: string;
  onClick?: () => void; right?: React.ReactNode; noBorder?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      disabled={!onClick}
      style={{
        width: "100%", display: "flex", alignItems: "center", gap: 14,
        padding: "14px 16px", background: "none", border: "none", cursor: onClick ? "pointer" : "default",
        borderBottom: noBorder ? "none" : "1px solid var(--border-subtle)", textAlign: "left",
      }}
    >
      <span style={{ color: "var(--gold)", display: "flex", flexShrink: 0 }}>{icon}</span>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 14, color: "var(--text-primary)", fontWeight: 500 }}>{label}</div>
        {sub && <div style={{ fontSize: 12, color: "var(--text-secondary)", marginTop: 1 }}>{sub}</div>}
      </div>
      {right ?? (onClick && <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--text-secondary)" strokeWidth="2"><path d="M9 18l6-6-6-6" /></svg>)}
    </button>
  );
}

/* ─── Theme picker ─── */
function ThemePicker() {
  const { theme, setTheme } = useTheme();
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(100px, 1fr))", gap: 10, padding: "14px 16px" }}>
      {THEMES.map(t => (
        <button
          key={t.id}
          onClick={() => setTheme(t.id as ThemeId)}
          style={{
            display: "flex", flexDirection: "column", alignItems: "center", gap: 8,
            padding: "12px 8px", borderRadius: 14, cursor: "pointer",
            background: theme === t.id ? "var(--bg-glass)" : "rgba(255,255,255,0.03)",
            border: `1.5px solid ${theme === t.id ? "var(--border-gold)" : "rgba(255,255,255,0.07)"}`,
            transition: "all 0.2s",
          }}
        >
          <div style={{
            width: 36, height: 36, borderRadius: 10,
            background: `linear-gradient(135deg, ${t.accent}, ${t.bg})`,
            border: theme === t.id ? `2px solid ${t.accent}` : "2px solid rgba(255,255,255,0.1)",
            boxShadow: theme === t.id ? `0 0 12px ${t.accent}40` : "none",
            transition: "all 0.2s",
          }} />
          <span style={{ fontSize: 11, fontWeight: theme === t.id ? 600 : 400, color: theme === t.id ? "var(--gold)" : "var(--text-secondary)", textAlign: "center", lineHeight: 1.3 }}>
            {t.name}
          </span>
          {theme === t.id && (
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="var(--gold)" strokeWidth="3">
              <polyline points="20 6 9 17 4 12" />
            </svg>
          )}
        </button>
      ))}
    </div>
  );
}

/* ─── Main ─── */
export default function Settings() {
  const { user, userProfile, logout, refreshProfile } = useAuth();
  const [, navigate] = useLocation();
  const [loggingOut, setLoggingOut] = useState(false);
  const [showChangePassword, setShowChangePassword] = useState(false);
  const [privacySaving, setPrivacySaving] = useState(false);

  const showOnlineStatus: boolean = (userProfile as any)?.showOnlineStatus !== false;
  const showLastSeen: boolean     = (userProfile as any)?.showLastSeen     !== false;
  const readReceipts: boolean     = (userProfile as any)?.readReceipts     !== false;

  const savePrivacy = async (patch: Record<string, unknown>) => {
    if (!user || privacySaving) return;
    setPrivacySaving(true);
    try {
      await restUpdateDoc("users", user.uid, patch);
      await refreshProfile();
    } finally { setPrivacySaving(false); }
  };

  const handleLogout = async () => {
    setLoggingOut(true);
    await logout();
    navigate("/login");
  };

  return (
    <LayoutSidebar>
      {showChangePassword && <ChangePasswordModal onClose={() => setShowChangePassword(false)} />}

      <div className="page-enter" style={{ flex: 1, overflowY: "auto" }}>
        {/* Header */}
        <div style={{ padding: "20px 20px 12px", borderBottom: "1px solid var(--border-subtle)" }}>
          <h2 style={{ fontSize: 18, fontWeight: 600, color: "var(--text-primary)" }}>Settings</h2>
        </div>

        {/* Profile card */}
        <div style={{ padding: "16px" }}>
          <div className="glass-gold" style={{ borderRadius: 16, padding: "16px", display: "flex", alignItems: "center", gap: 14, cursor: "pointer" }}
            onClick={() => navigate("/profile")}>
            <div style={{
              width: 52, height: 52, borderRadius: "50%",
              background: "linear-gradient(135deg, var(--bg-glass), var(--bg-card))",
              border: "1.5px solid var(--border-gold)",
              display: "flex", alignItems: "center", justifyContent: "center",
              fontSize: 22, fontWeight: 700, color: "var(--gold)", flexShrink: 0,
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

        {/* ── APPEARANCE ── */}
        <SettingSection title="Appearance">
          <div style={{ padding: "10px 0" }}>
            <p style={{ fontSize: 12, color: "var(--text-secondary)", padding: "0 16px 10px" }}>Choose a theme for Elaris</p>
            <ThemePicker />
          </div>
        </SettingSection>

        {/* ── ACCOUNT ── */}
        <SettingSection title="Account">
          <SettingRow
            icon={<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2" /><circle cx="12" cy="7" r="4" /></svg>}
            label="Edit Profile" sub="Change your name, username, bio"
            onClick={() => navigate("/profile")}
          />
          <SettingRow
            icon={<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="11" width="18" height="11" rx="2" /><path d="M7 11V7a5 5 0 0110 0v4" /></svg>}
            label="Change Password" sub="Update your account password"
            onClick={() => setShowChangePassword(true)}
            noBorder
          />
        </SettingSection>

        {/* ── PRIVACY ── */}
        <SettingSection title="Privacy">
          <SettingRow
            icon={<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="3" /><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /></svg>}
            label="Show Online Status" sub="Let others see when you're active"
            right={<Toggle on={showOnlineStatus} onChange={v => savePrivacy({ showOnlineStatus: v })} />}
          />
          <SettingRow
            icon={<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" /></svg>}
            label="Show Last Seen" sub="Let others see when you were last active"
            right={<Toggle on={showLastSeen} onChange={v => savePrivacy({ showLastSeen: v })} />}
          />
          <SettingRow
            icon={<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="20 6 9 17 4 12" /></svg>}
            label="Read Receipts" sub="Show gold ticks when you've read messages"
            right={<Toggle on={readReceipts} onChange={v => savePrivacy({ readReceipts: v })} />}
            noBorder
          />
        </SettingSection>

        {/* ── CHATS ── */}
        <SettingSection title="Chats">
          <SettingRow
            icon={<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M19 21l-7-5-7 5V5a2 2 0 012-2h10a2 2 0 012 2z" /></svg>}
            label="Saved Messages" sub="Your bookmarked messages"
            onClick={() => navigate("/saved")}
          />
          <SettingRow
            icon={<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="11" width="18" height="11" rx="2" /><path d="M7 11V7a5 5 0 0110 0v4" /></svg>}
            label="Hidden Chats" sub="PIN-protected secret conversations"
            onClick={() => navigate("/hidden")}
            noBorder
          />
        </SettingSection>

        {/* ── ABOUT ── */}
        <SettingSection title="About">
          <SettingRow
            icon={<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" /></svg>}
            label="About Elaris" sub="Version 2.0 · Privacy-first messaging"
            noBorder
          />
        </SettingSection>

        {/* Sign out */}
        <div style={{ padding: "8px 16px 40px" }}>
          <button
            onClick={handleLogout} disabled={loggingOut}
            style={{
              width: "100%", padding: "14px", borderRadius: 14,
              background: "rgba(248,113,113,0.06)", border: "1px solid rgba(248,113,113,0.2)",
              color: "#f87171", fontSize: 14, fontWeight: 600, cursor: "pointer",
              display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
            }}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4" /><polyline points="16 17 21 12 16 7" /><line x1="21" y1="12" x2="9" y2="12" />
            </svg>
            {loggingOut ? "Signing out…" : "Sign Out"}
          </button>
        </div>
      </div>
    </LayoutSidebar>
  );
}
