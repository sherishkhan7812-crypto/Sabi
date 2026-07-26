import { useAuth } from "@/contexts/AuthContext";
import { useTheme, THEME_OPTIONS } from "@/contexts/ThemeContext";
import { LayoutSidebar } from "@/components/Layout";
import { useLocation } from "wouter";
import { useState } from "react";

const LOGO = `${import.meta.env.BASE_URL}logo.png`;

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
          icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2" /><circle cx="12" cy="7" r="4" /></svg>,
          label: "Edit Profile",
          sub: "Name, bio, photo, mood, relationship",
          action: () => navigate("/profile"),
        },
        {
          icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="11" width="18" height="11" rx="2" /><path d="M7 11V7a5 5 0 0110 0v4" /></svg>,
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
          icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M19 21l-7-5-7 5V5a2 2 0 012-2h10a2 2 0 012 2z" /></svg>,
          label: "Saved Messages",
          sub: "Your bookmarked messages",
          action: () => navigate("/saved"),
        },
      ],
    },
    {
      title: "About",
      items: [
        {
          icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" /></svg>,
          label: "About Elaris",
          sub: "Version 2.0 · Privacy-first messaging",
          action: () => navigate("/about"),
        },
      ],
    },
  ];

  return (
    <LayoutSidebar>
      <div style={{ flex: 1, overflowY: "auto" }}>

        {/* Header with logo */}
        <div style={{ padding: "24px 20px 16px", borderBottom: "1px solid var(--border-subtle)", textAlign: "center" }}>
          <img src={LOGO} alt="Elaris" style={{ width: 52, height: 52, objectFit: "contain", marginBottom: 8, filter: "drop-shadow(0 2px 12px rgba(255,140,180,0.25))" }} />
          <h2 style={{ fontSize: 18, fontWeight: 700, color: "var(--text-primary)", fontFamily: "'Playfair Display', serif" }}>Settings</h2>
        </div>

        {/* Profile card */}
        <div style={{ padding: "14px 14px 0" }}>
          <div
            className="glass-gold"
            style={{ borderRadius: 16, padding: "14px 16px", display: "flex", alignItems: "center", gap: 14, cursor: "pointer" }}
            onClick={() => navigate("/profile")}
          >
            <div style={{
              width: 50, height: 50, borderRadius: "50%", flexShrink: 0, overflow: "hidden",
              background: "linear-gradient(135deg, color-mix(in srgb, var(--gold) 30%, transparent), color-mix(in srgb, var(--gold) 10%, transparent))",
              display: "flex", alignItems: "center", justifyContent: "center",
              fontSize: 20, fontWeight: 700, color: "var(--gold)",
              border: "2px solid var(--border-gold)",
            }}>
              {(userProfile as any)?.avatar
                ? <img src={(userProfile as any).avatar} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                : userProfile?.displayName?.charAt(0).toUpperCase() || "?"}
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontWeight: 600, fontSize: 15, color: "var(--text-primary)" }}>{userProfile?.displayName}</div>
              <div style={{ fontSize: 12, color: "var(--gold)", marginTop: 1 }}>@{userProfile?.username}</div>
              <div style={{ fontSize: 11, color: "var(--text-secondary)", marginTop: 1 }}>{user?.email}</div>
            </div>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--text-secondary)" strokeWidth="2"><path d="M9 18l6-6-6-6" /></svg>
          </div>
        </div>

        {/* Theme picker */}
        <div style={{ padding: "16px 14px 0" }}>
          <p style={{ fontSize: 11, color: "var(--text-secondary)", letterSpacing: "0.08em", fontWeight: 600, padding: "0 4px 10px", textTransform: "uppercase" as const }}>
            Theme
          </p>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8 }}>
            {THEME_OPTIONS.map(t => (
              <button
                key={t.id}
                onClick={() => setTheme(t.id)}
                style={{
                  padding: "12px 8px", borderRadius: 14, border: "2px solid",
                  borderColor: theme === t.id ? "var(--gold)" : "transparent",
                  background: theme === t.id ? "color-mix(in srgb, var(--gold) 10%, transparent)" : "var(--bg-card)",
                  cursor: "pointer", display: "flex", flexDirection: "column", alignItems: "center", gap: 6,
                  transition: "all 0.2s",
                }}
              >
                <div style={{
                  width: 32, height: 32, borderRadius: "50%",
                  background: t.swatch,
                  border: `3px solid ${t.accent}`,
                  boxShadow: theme === t.id ? `0 0 12px ${t.accent}60` : "none",
                  display: "flex", alignItems: "center", justifyContent: "center",
                  fontSize: 14,
                }}>
                  {t.emoji}
                </div>
                <span style={{ fontSize: 11, fontWeight: 600, color: theme === t.id ? "var(--gold)" : "var(--text-secondary)", textAlign: "center", lineHeight: 1.2 }}>
                  {t.label}
                </span>
              </button>
            ))}
          </div>
          {/* Current theme description */}
          <p style={{ fontSize: 12, color: "var(--text-secondary)", textAlign: "center", marginTop: 10, fontStyle: "italic" }}>
            {THEME_OPTIONS.find(t => t.id === theme)?.description}
          </p>
        </div>

        {/* Sections */}
        {sections.map(section => (
          <div key={section.title} style={{ padding: "12px 14px 0" }}>
            <p style={{ fontSize: 11, color: "var(--text-secondary)", letterSpacing: "0.08em", fontWeight: 600, padding: "0 4px 8px", textTransform: "uppercase" as const }}>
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
                    textAlign: "left" as const,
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
        <div style={{ padding: "16px 14px 36px" }}>
          <button
            onClick={handleLogout}
            disabled={loggingOut}
            style={{
              width: "100%", padding: "14px", borderRadius: 14,
              background: "rgba(248,113,113,0.06)", border: "1px solid rgba(248,113,113,0.2)",
              color: "#f87171", fontSize: 14, fontWeight: 600, cursor: "pointer",
              display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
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
