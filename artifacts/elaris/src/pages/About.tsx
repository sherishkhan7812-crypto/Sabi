import { LayoutSidebar } from "@/components/Layout";

const LOGO = `${import.meta.env.BASE_URL}logo.png`;

export default function About() {
  return (
    <LayoutSidebar>
      <div style={{ flex: 1, overflowY: "auto", display: "flex", flexDirection: "column", alignItems: "center", padding: "40px 24px" }}>
        {/* Logo */}
        <img
          src={LOGO}
          alt="Elaris"
          style={{ width: 120, height: 120, objectFit: "contain", marginBottom: 20, filter: "drop-shadow(0 8px 32px rgba(255,140,180,0.35))", animation: "logoPulse 2.4s ease-in-out infinite" }}
        />
        <h1 className="text-gradient" style={{ fontSize: 34, fontWeight: 700, fontFamily: "'Playfair Display', serif", marginBottom: 6 }}>Elaris</h1>
        <p style={{ fontSize: 13, color: "var(--text-secondary)", marginBottom: 4 }}>Version 2.0</p>
        <p style={{ fontSize: 13, color: "var(--gold)", marginBottom: 28, letterSpacing: "0.05em" }}>Private. Elegant. Yours.</p>

        {/* Description */}
        <div className="glass-gold" style={{ borderRadius: 20, padding: "24px", maxWidth: 400, width: "100%", marginBottom: 20 }}>
          <h2 style={{ fontSize: 16, fontWeight: 600, color: "var(--text-primary)", marginBottom: 12, textAlign: "center" }}>About Elaris</h2>
          <p style={{ fontSize: 14, color: "var(--text-secondary)", lineHeight: 1.7, textAlign: "center" }}>
            Elaris is a private, premium messaging app built just for the two of you.
            Every message, note, game, and memory lives securely in your personal space —
            away from the noise of the world.
          </p>
        </div>

        {/* Features list */}
        <div className="glass" style={{ borderRadius: 20, padding: "20px", maxWidth: 400, width: "100%", marginBottom: 20 }}>
          <h3 style={{ fontSize: 14, fontWeight: 600, color: "var(--gold)", marginBottom: 14, textAlign: "center", letterSpacing: "0.04em", textTransform: "uppercase" as const }}>
            What's inside
          </h3>
          {[
            ["💬", "Real-time private messaging"],
            ["🎨", "6 beautiful themes"],
            ["😊", "30+ moods & status system"],
            ["❤️", "Love actions & couple games"],
            ["📖", "Personal notes per chat"],
            ["🌙", "Good morning & good night"],
            ["🤝", "Friend request system"],
            ["📌", "Saved messages & bookmarks"],
            ["🔒", "End-to-end private & secure"],
          ].map(([icon, text]) => (
            <div key={text} style={{ display: "flex", alignItems: "center", gap: 12, padding: "8px 0", borderBottom: "1px solid var(--border-subtle)" }}>
              <span style={{ fontSize: 18, flexShrink: 0 }}>{icon}</span>
              <span style={{ fontSize: 14, color: "var(--text-primary)" }}>{text}</span>
            </div>
          ))}
        </div>

        {/* Footer */}
        <p style={{ fontSize: 12, color: "var(--text-secondary)", opacity: 0.5, textAlign: "center", marginTop: 8 }}>
          Made with ❤️ · No ads · No phone number · Always private
        </p>
      </div>
    </LayoutSidebar>
  );
}
