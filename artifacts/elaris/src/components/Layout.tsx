import { ReactNode } from "react";
import { Link, useLocation } from "wouter";
import { useAuth } from "@/contexts/AuthContext";
import { usePresence } from "@/hooks/usePresence";
import { useFriendRequestsCount } from "@/hooks/useFriendRequestsCount";
import { FloatingHearts } from "@/components/FloatingHearts";

const LOGO = `${import.meta.env.BASE_URL}logo.png`;

interface LayoutSidebarProps {
  children: ReactNode;
}

export function LayoutSidebar({ children }: LayoutSidebarProps) {
  const [location] = useLocation();
  const { userProfile } = useAuth();
  const requestCount = useFriendRequestsCount();
  usePresence();

  const navItems = [
    {
      to: "/",
      label: "Chats",
      icon: (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
          <path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z" />
        </svg>
      ),
    },
    {
      to: "/search",
      label: "Search",
      icon: (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
          <circle cx="11" cy="11" r="8" /><path d="m21 21-4.35-4.35" />
        </svg>
      ),
    },
    {
      to: "/requests",
      label: "Requests",
      badge: requestCount > 0 ? requestCount : undefined,
      icon: (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
          <path d="M18 8A6 6 0 006 8c0 7-3 9-3 9h18s-3-2-3-9" />
          <path d="M13.73 21a2 2 0 01-3.46 0" />
        </svg>
      ),
    },
    {
      to: "/saved",
      label: "Saved",
      icon: (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
          <path d="M19 21l-7-5-7 5V5a2 2 0 012-2h10a2 2 0 012 2z" />
        </svg>
      ),
    },
    {
      to: "/profile",
      label: "Profile",
      icon: (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
          <path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2" /><circle cx="12" cy="7" r="4" />
        </svg>
      ),
    },
    {
      to: "/settings",
      label: "Settings",
      icon: (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
          <circle cx="12" cy="12" r="3" />
          <path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83-2.83l.06-.06A1.65 1.65 0 004.68 15a1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 012.83-2.83l.06.06A1.65 1.65 0 009 4.68a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 2.83l-.06.06A1.65 1.65 0 0019.4 9a1.65 1.65 0 001.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z" />
        </svg>
      ),
    },
  ];

  const isActive = (to: string) => {
    if (to === "/") return location === "/";
    return location.startsWith(to);
  };

  const avatarSrc = (userProfile as any)?.avatar;
  const initial = userProfile?.displayName?.trim().charAt(0).toUpperCase() || "?";

  return (
    <div style={{ display: "flex", height: "100%", width: "100%", background: "var(--bg-primary)", overflow: "hidden" }}>

      {/* ── Desktop sidebar ─────────────────────────────────────────────── */}
      <div
        id="elaris-sidebar"
        className="glass"
        style={{
          width: 240, flexShrink: 0,
          display: "flex", flexDirection: "column",
          borderRight: "1px solid var(--border-subtle)",
          background: "var(--nav-bg)",
          zIndex: 10,
        }}
      >
        {/* Logo */}
        <div style={{ padding: "16px 16px 14px", borderBottom: "1px solid var(--border-subtle)", flexShrink: 0 }}>
          <Link to="/" style={{ display: "flex", alignItems: "center", gap: 10, textDecoration: "none" }}>
            <img
              src={LOGO}
              alt="Elaris"
              style={{ width: 36, height: 36, objectFit: "contain", filter: "drop-shadow(0 2px 8px rgba(255,140,180,0.3))", flexShrink: 0 }}
            />
            <span className="text-gradient" style={{ fontSize: 18, fontWeight: 700, fontFamily: "'Playfair Display', serif" }}>
              Elaris
            </span>
          </Link>
        </div>

        {/* Nav links */}
        <nav style={{ flex: 1, padding: "12px 10px", overflowY: "auto" }}>
          {navItems.map(item => (
            <Link
              key={item.to}
              to={item.to}
              className={`nav-item${isActive(item.to) ? " active" : ""}`}
              style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 2 }}
            >
              <div style={{ position: "relative" }}>
                {item.icon}
                {item.badge && (
                  <span style={{
                    position: "absolute", top: -4, right: -4,
                    background: "#ef4444", color: "#fff",
                    fontSize: 10, width: 16, height: 16, borderRadius: "50%",
                    display: "flex", alignItems: "center", justifyContent: "center", fontWeight: "bold",
                  }}>
                    {item.badge}
                  </span>
                )}
              </div>
              <span>{item.label}</span>
            </Link>
          ))}
        </nav>

        {/* User footer */}
        <div style={{ padding: "10px 10px 14px", borderTop: "1px solid var(--border-subtle)", flexShrink: 0 }}>
          <Link
            to="/profile"
            className="nav-item"
            style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 12px" }}
          >
            <div style={{
              width: 34, height: 34, borderRadius: "50%", flexShrink: 0,
              overflow: "hidden",
              background: "color-mix(in srgb, var(--gold) 20%, transparent)",
              display: "flex", alignItems: "center", justifyContent: "center",
              fontSize: 14, fontWeight: 700, color: "var(--gold)",
              border: "1.5px solid var(--border-gold)",
            }}>
              {avatarSrc
                ? <img src={avatarSrc} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                : initial}
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 13, fontWeight: 600, color: "var(--text-primary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {userProfile?.displayName || "—"}
              </div>
              <div style={{ fontSize: 11, color: "var(--gold)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {userProfile?.username ? `@${userProfile.username}` : ""}
              </div>
            </div>
          </Link>
        </div>
      </div>

      {/* ── Main content area ──────────────────────────────────────────── */}
      <div
        id="elaris-main"
        style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden", position: "relative" }}
      >
        <div className="bg-animated" />
        <FloatingHearts />
        <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden", position: "relative", zIndex: 1 }}>
          {children}
        </div>
      </div>

      {/* ── Mobile bottom nav ──────────────────────────────────────────── */}
      <nav
        id="elaris-mobile-nav"
        style={{
          position: "fixed", bottom: 0, left: 0, right: 0,
          display: "none",
          background: "var(--nav-bg)",
          borderTop: "1px solid var(--border-subtle)",
          backdropFilter: "blur(24px)",
          WebkitBackdropFilter: "blur(24px)",
          zIndex: 200,
          padding: "6px 0 max(10px, env(safe-area-inset-bottom))",
        }}
      >
        {navItems.map(item => (
          <Link
            key={item.to}
            to={item.to}
            style={{
              flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 3,
              padding: "6px 0", cursor: "pointer", textDecoration: "none",
              color: isActive(item.to) ? "var(--gold)" : "var(--text-secondary)",
              transition: "color 0.15s", position: "relative",
            }}
          >
            <div style={{ transform: isActive(item.to) ? "scale(1.1)" : "scale(1)", transition: "transform 0.15s", position: "relative" }}>
              {item.icon}
              {item.badge && (
                <span style={{
                  position: "absolute", top: -4, right: -8,
                  background: "#ef4444", color: "#fff",
                  fontSize: 10, width: 14, height: 14, borderRadius: "50%",
                  display: "flex", alignItems: "center", justifyContent: "center", fontWeight: "bold", zIndex: 10,
                }}>
                  {item.badge}
                </span>
              )}
            </div>
            <span style={{ fontSize: 10, fontWeight: isActive(item.to) ? 600 : 400 }}>{item.label}</span>
          </Link>
        ))}
      </nav>

      <style>{`
        @media (max-width: 640px) {
          #elaris-sidebar { display: none !important; }
          #elaris-mobile-nav { display: flex !important; }
          #elaris-main { padding-bottom: 60px; }
        }
      `}</style>
    </div>
  );
}
