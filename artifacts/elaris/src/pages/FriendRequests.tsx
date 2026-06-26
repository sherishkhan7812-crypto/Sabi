import { useState } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/contexts/AuthContext";
import { useFriendRequests, FriendRequest } from "@/hooks/useFriendRequests";
import { restUpdateDoc } from "@/lib/firestoreRest";
import { LayoutSidebar } from "@/components/Layout";
import { Avatar } from "@/components/Avatar";

type Tab = "incoming" | "outgoing";

function LoadingCard() {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "14px 16px", borderRadius: 14, background: "rgba(255,255,255,0.03)", border: "1px solid var(--border-subtle)" }}>
      <div style={{ width: 44, height: 44, borderRadius: "50%", background: "rgba(201,168,76,0.08)" }} />
      <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 6 }}>
        <div style={{ height: 12, width: "45%", borderRadius: 6, background: "rgba(201,168,76,0.08)" }} />
        <div style={{ height: 10, width: "30%", borderRadius: 6, background: "rgba(255,255,255,0.04)" }} />
      </div>
    </div>
  );
}

function EmptyState({ tab }: { tab: Tab }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "60px 24px", gap: 12, textAlign: "center" }}>
      <div style={{ width: 56, height: 56, borderRadius: "50%", background: "rgba(201,168,76,0.07)", border: "1px solid var(--border-gold)", display: "flex", alignItems: "center", justifyContent: "center" }}>
        {tab === "incoming" ? (
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="rgba(201,168,76,0.5)" strokeWidth="1.5">
            <path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2" /><circle cx="9" cy="7" r="4" />
            <path d="M23 21v-2a4 4 0 00-3-3.87M16 3.13a4 4 0 010 7.75" />
          </svg>
        ) : (
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="rgba(201,168,76,0.5)" strokeWidth="1.5">
            <path d="M16 21v-2a4 4 0 00-4-4H6a4 4 0 00-4 4v2" /><circle cx="9" cy="7" r="4" />
            <line x1="19" y1="8" x2="19" y2="14" /><line x1="22" y1="11" x2="16" y2="11" />
          </svg>
        )}
      </div>
      <p style={{ color: "var(--text-secondary)", fontSize: 14, fontWeight: 500 }}>
        {tab === "incoming" ? "No pending requests" : "No sent requests"}
      </p>
      <p style={{ color: "rgba(240,234,214,0.3)", fontSize: 12, maxWidth: 240, lineHeight: 1.6 }}>
        {tab === "incoming"
          ? "When someone sends you a friend request, it will appear here."
          : "Search for users and send them a friend request to connect."}
      </p>
    </div>
  );
}

function IncomingCard({ req, onAccept, onDecline }: { req: FriendRequest; onAccept: () => void; onDecline: () => void }) {
  const [busy, setBusy] = useState<"accept" | "decline" | null>(null);

  const handleAccept = async () => {
    setBusy("accept");
    await onAccept();
    setBusy(null);
  };
  const handleDecline = async () => {
    setBusy("decline");
    await onDecline();
    setBusy(null);
  };

  return (
    <div className="glass fade-in" style={{ borderRadius: 14, padding: "14px 16px", display: "flex", alignItems: "center", gap: 12, border: "1px solid var(--border-subtle)" }}>
      <Avatar src={req.fromAvatar} name={req.fromName} size={46} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontWeight: 600, fontSize: 14, color: "var(--text-primary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
          {req.fromName}
        </div>
        <div style={{ fontSize: 12, color: "var(--gold)", marginTop: 1 }}>@{req.fromUsername}</div>
      </div>
      <div style={{ display: "flex", gap: 8, flexShrink: 0 }}>
        <button
          onClick={handleAccept}
          disabled={busy !== null}
          style={{
            background: "linear-gradient(135deg, #c9a84c 0%, #a07830 100%)",
            color: "#080808", fontWeight: 600, fontSize: 13, border: "none",
            borderRadius: 10, padding: "7px 16px", cursor: busy ? "not-allowed" : "pointer",
            opacity: busy ? 0.6 : 1, transition: "opacity 0.15s",
          }}
        >
          {busy === "accept" ? "…" : "Accept"}
        </button>
        <button
          onClick={handleDecline}
          disabled={busy !== null}
          style={{
            background: "transparent", color: "var(--text-secondary)", fontWeight: 500,
            fontSize: 13, border: "1px solid var(--border-subtle)", borderRadius: 10,
            padding: "7px 14px", cursor: busy ? "not-allowed" : "pointer",
            opacity: busy ? 0.6 : 1, transition: "all 0.15s",
          }}
          onMouseEnter={e => { if (!busy) (e.target as HTMLButtonElement).style.borderColor = "rgba(248,113,113,0.4)"; (e.target as HTMLButtonElement).style.color = "#f87171"; }}
          onMouseLeave={e => { (e.target as HTMLButtonElement).style.borderColor = "var(--border-subtle)"; (e.target as HTMLButtonElement).style.color = "var(--text-secondary)"; }}
        >
          {busy === "decline" ? "…" : "Decline"}
        </button>
      </div>
    </div>
  );
}

function OutgoingCard({ req, onCancel }: { req: FriendRequest; onCancel: () => void }) {
  const [cancelling, setCancelling] = useState(false);

  const handleCancel = async () => {
    setCancelling(true);
    await onCancel();
    setCancelling(false);
  };

  return (
    <div className="glass fade-in" style={{ borderRadius: 14, padding: "14px 16px", display: "flex", alignItems: "center", gap: 12, border: "1px solid var(--border-subtle)" }}>
      <Avatar src={req.toAvatar} name={req.toName || req.toUid} size={46} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontWeight: 600, fontSize: 14, color: "var(--text-primary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
          {req.toName || req.toUid}
        </div>
        <div style={{ fontSize: 12, color: "var(--gold)", marginTop: 1 }}>
          {req.toUsername ? `@${req.toUsername}` : ""}
        </div>
        <div style={{ fontSize: 11, color: "var(--text-secondary)", marginTop: 1 }}>Pending · Waiting for response</div>
      </div>
      <button
        onClick={handleCancel}
        disabled={cancelling}
        style={{
          background: "transparent", color: "var(--text-secondary)", fontWeight: 500,
          fontSize: 13, border: "1px solid var(--border-subtle)", borderRadius: 10,
          padding: "7px 14px", cursor: cancelling ? "not-allowed" : "pointer",
          opacity: cancelling ? 0.6 : 1, flexShrink: 0,
        }}
      >
        {cancelling ? "…" : "Cancel"}
      </button>
    </div>
  );
}

export default function FriendRequests() {
  const { user } = useAuth();
  const [, navigate] = useLocation();
  const { incoming, outgoing, loading } = useFriendRequests(user?.uid);
  const [tab, setTab] = useState<Tab>("incoming");
  const [actionErr, setActionErr] = useState("");

  const handleAccept = async (req: FriendRequest) => {
    setActionErr("");
    try {
      await restUpdateDoc("friendRequests", req.id, { status: "accepted" });
    } catch (err: any) {
      setActionErr(err.message || "Could not accept request.");
    }
  };

  const handleDecline = async (req: FriendRequest) => {
    setActionErr("");
    try {
      await restUpdateDoc("friendRequests", req.id, { status: "declined" });
    } catch (err: any) {
      setActionErr(err.message || "Could not decline request.");
    }
  };

  const handleCancel = async (req: FriendRequest) => {
    setActionErr("");
    try {
      await restUpdateDoc("friendRequests", req.id, { status: "cancelled" });
    } catch (err: any) {
      setActionErr(err.message || "Could not cancel request.");
    }
  };

  const tabStyle = (t: Tab): React.CSSProperties => ({
    flex: 1, padding: "9px 0", fontSize: 14, fontWeight: 600,
    background: "transparent", border: "none", cursor: "pointer",
    borderBottom: `2px solid ${tab === t ? "var(--gold)" : "transparent"}`,
    color: tab === t ? "var(--gold)" : "var(--text-secondary)",
    transition: "color 0.15s, border-color 0.15s",
  });

  return (
    <LayoutSidebar>
      <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>

        {/* Header */}
        <div style={{ padding: "20px 20px 0", flexShrink: 0 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 20 }}>
            <h1 style={{ fontSize: 20, fontWeight: 700, color: "var(--text-primary)", margin: 0 }}>
              Friend Requests
            </h1>
            {incoming.length > 0 && (
              <span className="badge">{incoming.length > 99 ? "99+" : incoming.length}</span>
            )}
          </div>

          {/* Tabs */}
          <div style={{ display: "flex", borderBottom: "1px solid var(--border-subtle)" }}>
            <button style={tabStyle("incoming")} onClick={() => setTab("incoming")}>
              Incoming
              {incoming.length > 0 && (
                <span style={{ marginLeft: 6, fontSize: 11, background: "var(--gold)", color: "#080808", borderRadius: 999, padding: "1px 6px", fontWeight: 700 }}>
                  {incoming.length}
                </span>
              )}
            </button>
            <button style={tabStyle("outgoing")} onClick={() => setTab("outgoing")}>
              Sent
              {outgoing.length > 0 && (
                <span style={{ marginLeft: 6, fontSize: 11, background: "rgba(255,255,255,0.1)", color: "var(--text-secondary)", borderRadius: 999, padding: "1px 6px", fontWeight: 700 }}>
                  {outgoing.length}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Content */}
        <div style={{ flex: 1, overflowY: "auto", padding: "16px 20px 24px" }}>
          {actionErr && (
            <div style={{ color: "#f87171", fontSize: 12, background: "rgba(248,113,113,0.08)", border: "1px solid rgba(248,113,113,0.2)", borderRadius: 8, padding: "8px 12px", marginBottom: 12 }}>
              {actionErr}
            </div>
          )}

          {loading ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {[0, 1, 2].map(i => <LoadingCard key={i} />)}
            </div>
          ) : tab === "incoming" ? (
            incoming.length === 0 ? (
              <EmptyState tab="incoming" />
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                {incoming.map(req => (
                  <IncomingCard
                    key={req.id}
                    req={req}
                    onAccept={() => handleAccept(req)}
                    onDecline={() => handleDecline(req)}
                  />
                ))}
              </div>
            )
          ) : (
            outgoing.length === 0 ? (
              <EmptyState tab="outgoing" />
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                {outgoing.map(req => (
                  <OutgoingCard
                    key={req.id}
                    req={req}
                    onCancel={() => handleCancel(req)}
                  />
                ))}
              </div>
            )
          )}
        </div>

        {/* Tip */}
        <div style={{ padding: "12px 20px", borderTop: "1px solid var(--border-subtle)", flexShrink: 0 }}>
          <p style={{ fontSize: 12, color: "rgba(240,234,214,0.3)", textAlign: "center" }}>
            Search for users and visit their profile to send a friend request.{" "}
            <span
              onClick={() => navigate("/search")}
              style={{ color: "var(--gold)", cursor: "pointer", textDecoration: "underline" }}
            >
              Go to Search
            </span>
          </p>
        </div>
      </div>
    </LayoutSidebar>
  );
}
