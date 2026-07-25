import { useState } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/contexts/AuthContext";
import { restQuery, restDocExists, restSetDoc, restGetDoc } from "@/lib/firestoreRest";
import { Avatar } from "@/components/Avatar";
import { LayoutSidebar } from "@/components/Layout";

interface UserResult {
  id: string;
  uid: string;
  username: string;
  displayName: string;
  avatar: string;
  bio: string;
  isPrivate: boolean;
  reqStatus?: "sent" | "received";
}

export default function Search() {
  const { user, userProfile } = useAuth();
  const [searchQuery, setSearchQuery] = useState("");
  const [results, setResults] = useState<UserResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [startingChat, setStartingChat] = useState<string | null>(null);
  const [, navigate] = useLocation();

  const handleSearch = async (val: string) => {
    setSearchQuery(val);
    if (!val.trim() || val.length < 2) { setResults([]); return; }
    setLoading(true);
    try {
      const lower = val.toLowerCase();
      const docs = await restQuery(
        "users",
        [
          { field: "username", op: "GREATER_THAN_OR_EQUAL", value: lower },
          { field: "username", op: "LESS_THAN_OR_EQUAL", value: lower + "\uf8ff" },
        ],
        { orderBy: { field: "username", direction: "ASCENDING" }, limit: 20 }
      );
      
      const loaded = docs.filter(d => d.id !== user?.uid).map(d => ({ ...(d as any), uid: d.id }));
      
      for (const r of loaded) {
        if (r.isPrivate && !(userProfile?.friends || []).includes(r.uid)) {
          const req1 = await restGetDoc("friendRequests", `${user?.uid}_${r.uid}`);
          if (req1 && req1.status === "pending") { r.reqStatus = "sent"; continue; }
          const req2 = await restGetDoc("friendRequests", `${r.uid}_${user?.uid}`);
          if (req2 && req2.status === "pending") { r.reqStatus = "received"; continue; }
        }
      }
      
      setResults(loaded);
    } catch (err) {
      console.error("[Elaris] Search error:", err);
      setResults([]);
    } finally {
      setLoading(false);
    }
  };

  const openChat = async (otherUid: string) => {
    if (!user) return;
    setStartingChat(otherUid);
    try {
      const chatId = [user.uid, otherUid].sort().join("_");
      const exists = await restDocExists("chats", chatId);
      if (!exists) {
        await restSetDoc("chats", chatId, {
          members: [user.uid, otherUid],
          lastMessage: "",
          lastAt: new Date().toISOString(),
          createdAt: new Date().toISOString(),
        });
      }
      navigate(`/chat/${chatId}`);
    } catch (err) {
      console.error("[Elaris] openChat error:", err);
    } finally {
      setStartingChat(null);
    }
  };

  return (
    <LayoutSidebar>
      <div style={{ display: "flex", flexDirection: "column", height: "100%" }}>
        {/* Header */}
        <div style={{ padding: "20px 20px 12px", borderBottom: "1px solid var(--border-subtle)", flexShrink: 0 }}>
          <h2 style={{ fontSize: 18, fontWeight: 600, color: "var(--text-primary)", marginBottom: 12 }}>Find People</h2>
          <div style={{ position: "relative" }}>
            <svg style={{ position: "absolute", left: 14, top: "50%", transform: "translateY(-50%)", color: "var(--text-secondary)", pointerEvents: "none" }}
              width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="11" cy="11" r="8" /><path d="m21 21-4.35-4.35" />
            </svg>
            <input
              className="input-dark"
              style={{ paddingLeft: 40 }}
              placeholder="Search by @username…"
              value={searchQuery}
              onChange={e => handleSearch(e.target.value)}
              autoFocus
              autoComplete="off"
            />
          </div>
        </div>

        <div style={{ flex: 1, overflowY: "auto", padding: 12 }}>
          {/* Loading */}
          {loading && (
            <div style={{ display: "flex", justifyContent: "center", marginTop: 32 }}>
              <div style={{ width: 24, height: 24, border: "2px solid rgba(201,168,76,0.15)", borderTop: "2px solid #c9a84c", borderRadius: "50%", animation: "spin 0.8s linear infinite" }} />
              <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
            </div>
          )}

          {/* No results */}
          {!loading && results.length === 0 && searchQuery.length > 1 && (
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", marginTop: 48, color: "var(--text-secondary)" }}>
              <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" style={{ marginBottom: 10, opacity: 0.4 }}>
                <circle cx="11" cy="11" r="8" /><path d="m21 21-4.35-4.35" />
              </svg>
              <p style={{ fontSize: 14 }}>No users found for "<strong style={{ color: "var(--text-primary)" }}>@{searchQuery}</strong>"</p>
            </div>
          )}

          {/* Results */}
          {!loading && results.length > 0 && (
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {results.map(u => (
                <div
                  key={u.uid}
                  className="glass"
                  style={{ borderRadius: 16, padding: "12px 16px", display: "flex", alignItems: "center", gap: 12 }}
                >
                  {/* Avatar — tap to view profile */}
                  <div onClick={() => navigate(`/profile/${u.uid}`)} style={{ cursor: "pointer", flexShrink: 0 }}>
                    <Avatar src={u.avatar} name={u.displayName} size={46} />
                  </div>
                  {/* Info — tap to view profile */}
                  <div style={{ flex: 1, minWidth: 0, cursor: "pointer" }} onClick={() => navigate(`/profile/${u.uid}`)}>
                    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                      <span style={{ fontWeight: 600, fontSize: 14, color: "var(--text-primary)" }}>{u.displayName}</span>
                      {u.isPrivate && (
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="var(--text-secondary)" strokeWidth="2">
                          <rect x="3" y="11" width="18" height="11" rx="2" /><path d="M7 11V7a5 5 0 0110 0v4" />
                        </svg>
                      )}
                    </div>
                    <div style={{ fontSize: 12, color: "var(--gold)", marginTop: 2 }}>@{u.username}</div>
                    {u.bio && (
                      <div style={{ fontSize: 12, color: "var(--text-secondary)", marginTop: 2, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {u.bio}
                      </div>
                    )}
                  </div>
                  {/* Message / Request button */}
                  {!u.isPrivate || (userProfile?.friends || []).includes(u.uid) ? (
                    <button
                      onClick={() => openChat(u.uid)}
                      disabled={startingChat === u.uid}
                      className="btn-gold"
                      style={{ width: "auto", padding: "8px 14px", borderRadius: 10, fontSize: 12, flexShrink: 0, display: "flex", alignItems: "center", gap: 6 }}
                      title="Message"
                    >
                      {startingChat === u.uid ? (
                        <div style={{ width: 14, height: 14, border: "2px solid rgba(0,0,0,0.3)", borderTop: "2px solid #080808", borderRadius: "50%", animation: "spin 0.7s linear infinite" }} />
                      ) : (
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                          <path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z" />
                        </svg>
                      )}
                      <span>Message</span>
                    </button>
                  ) : u.reqStatus === "sent" ? (
                    <button className="btn-ghost" style={{ width: "auto", padding: "8px 14px", borderRadius: 10, fontSize: 12, flexShrink: 0, opacity: 0.7 }} disabled>
                      Request Sent
                    </button>
                  ) : u.reqStatus === "received" ? (
                    <button onClick={() => navigate(`/requests`)} className="btn-gold" style={{ width: "auto", padding: "8px 14px", borderRadius: 10, fontSize: 12, flexShrink: 0 }}>
                      Respond
                    </button>
                  ) : (
                    <button onClick={() => navigate(`/profile/${u.uid}`)} className="btn-gold" style={{ width: "auto", padding: "8px 14px", borderRadius: 10, fontSize: 12, flexShrink: 0 }}>
                      Send Request
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Empty state */}
          {!searchQuery && (
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", marginTop: 64, color: "var(--text-secondary)" }}>
              <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.2" style={{ marginBottom: 12, opacity: 0.3 }}>
                <circle cx="11" cy="11" r="8" /><path d="m21 21-4.35-4.35" />
              </svg>
              <p style={{ fontSize: 14, fontWeight: 500 }}>Find people to chat with</p>
              <p style={{ fontSize: 12, marginTop: 4, opacity: 0.6 }}>Type a username to search</p>
            </div>
          )}
        </div>
      </div>
    </LayoutSidebar>
  );
}
