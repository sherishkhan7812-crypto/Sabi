import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useTheme } from "@/contexts/ThemeContext";
import { LayoutSidebar } from "@/components/Layout";
import { useLocation } from "wouter";

export default function Settings() {
  const { user, userProfile, logout } = useAuth();
  const { theme, setTheme } = useTheme();
  const [, navigate] = useLocation();
  const [loggingOut, setLoggingOut] = useState(false);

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
          sub: "Change your name, bio, avatar",
          action: () => navigate("/profile"),
        },
        {
          icon: (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="11" width="18" height="11" rx="2" ry="2" /><path d="M7 11V7a5 5 0 0110 0v4" /></svg>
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

        {/* Theme Settings */}
        <div style={{ padding: "0 16px 8px" }}>
          <p style={{ fontSize: 11, color: "var(--text-secondary)", letterSpacing: "0.08em", fontWeight: 600, padding: "8px 4px 6px", textTransform: "uppercase" }}>
            Theme
          </p>
          <div className="glass" style={{ borderRadius: 14, overflow: "hidden", display: "flex", padding: 8, gap: 8 }}>
            {(["dark", "light", "romantic"] as const).map(t => (
              <button
                key={t}
                onClick={() => setTheme(t)}
                style={{
                  flex: 1, padding: "12px", borderRadius: 10, border: "1px solid",
                  borderColor: theme === t ? "var(--gold)" : "transparent",
                  background: theme === t ? "rgba(201,168,76,0.1)" : "transparent",
                  color: theme === t ? "var(--gold)" : "var(--text-primary)",
                  cursor: "pointer", display: "flex", flexDirection: "column", alignItems: "center", gap: 6,
                  transition: "all 0.2s"
                }}
              >
                <div style={{
                  width: 24, height: 24, borderRadius: "50%",
                  background: t === "dark" ? "#080808" : t === "light" ? "#f5f0e8" : "linear-gradient(135deg, #ff8fb4, #e0608a)",
                  border: `2px solid ${t === "light" ? "#ccc" : "#333"}`,
                }} />
                <span style={{ fontSize: 12, fontWeight: 500, textTransform: "capitalize" }}>{t}</span>
              </button>
            ))}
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
