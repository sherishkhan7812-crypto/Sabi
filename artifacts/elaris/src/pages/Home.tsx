import { useState, useEffect } from "react";
import { Link, useLocation } from "wouter";
import {
  collection, query, where, onSnapshot, orderBy, Timestamp
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { restGetDoc } from "@/lib/firestoreRest";
import { useAuth } from "@/contexts/AuthContext";
import { LayoutSidebar } from "@/components/Layout";
import { ChatListItem } from "@/components/ChatListItem";

interface ChatPreview {
  id: string;
  otherUid: string;
  otherName: string;
  otherUsername: string;
  otherAvatar: string;
  lastMessage: string;
  lastAt: Timestamp | null;
  unread: number;
}

export default function Home() {
  const { user } = useAuth();
  const [chats, setChats] = useState<ChatPreview[]>([]);
  const [loading, setLoading] = useState(true);
  const [, navigate] = useLocation();

  useEffect(() => {
    if (!user) return;
    const q = query(
      collection(db, "chats"),
      where("members", "array-contains", user.uid),
      orderBy("lastAt", "desc")
    );
    const unsub = onSnapshot(q, async (snap) => {
      const results: ChatPreview[] = [];
      for (const d of snap.docs) {
        const data = d.data();
        const otherUid = data.members?.find((m: string) => m !== user.uid);
        if (!otherUid) continue;
        // Use REST API instead of Firestore SDK getDoc
        const other = await restGetDoc("users", otherUid).catch(() => null);
        results.push({
          id: d.id,
          otherUid,
          otherName: (other?.displayName as string) || "Unknown",
          otherUsername: (other?.username as string) || "",
          otherAvatar: (other?.avatar as string) || "",
          lastMessage: data.lastMessage || "",
          lastAt: data.lastAt || null,
          unread: data[`unread_${user.uid}`] || 0,
        });
      }
      setChats(results);
      setLoading(false);
    }, () => setLoading(false));
    return unsub;
  }, [user]);

  const formatTime = (ts: Timestamp | null) => {
    if (!ts) return "";
    const date = ts.toDate();
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    if (diff < 60000) return "now";
    if (diff < 3600000) return `${Math.floor(diff / 60000)}m`;
    if (diff < 86400000) return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    return date.toLocaleDateString([], { month: "short", day: "numeric" });
  };

  return (
    <LayoutSidebar>
      <div style={{ display: "flex", flexDirection: "column", height: "100%" }}>
        {/* Header */}
        <div style={{ padding: "20px 20px 12px", borderBottom: "1px solid var(--border-subtle)", flexShrink: 0 }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <h2 style={{ fontSize: 18, fontWeight: 600, color: "var(--text-primary)" }}>Messages</h2>
            <Link to="/search">
              <button className="btn-ghost" style={{ padding: "6px 14px", fontSize: 13, borderRadius: 10 }}>
                + New Chat
              </button>
            </Link>
          </div>
        </div>

        {/* Saved Messages shortcut */}
        <div style={{ padding: "8px 12px 0", flexShrink: 0 }}>
          <button
            onClick={() => navigate("/saved")}
            className="chat-item"
            style={{ width: "100%", background: "rgba(201,168,76,0.05)", border: "1px solid rgba(201,168,76,0.12)" }}
          >
            <div style={{
              width: 46, height: 46, borderRadius: "50%",
              background: "linear-gradient(135deg, #c9a84c, #a07830)",
              display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0,
            }}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#080808" strokeWidth="2.2" strokeLinecap="round">
                <path d="M19 21l-7-5-7 5V5a2 2 0 012-2h10a2 2 0 012 2z" />
              </svg>
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontWeight: 600, fontSize: 14, color: "var(--text-primary)" }}>Saved Messages</div>
              <div style={{ fontSize: 12, color: "var(--text-secondary)", marginTop: 2 }}>Your personal notes</div>
            </div>
          </button>
        </div>

        <div className="divider" style={{ margin: "10px 16px" }} />

        {/* Chat list */}
        <div style={{ flex: 1, overflowY: "auto", padding: "0 12px 12px" }}>
          {loading ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 8 }}>
              {[1, 2, 3].map(i => (
                <div key={i} className="chat-item" style={{ background: "rgba(255,255,255,0.02)" }}>
                  <div style={{ width: 46, height: 46, borderRadius: "50%", background: "rgba(255,255,255,0.05)" }} />
                  <div style={{ flex: 1 }}>
                    <div style={{ height: 12, width: "40%", background: "rgba(255,255,255,0.05)", borderRadius: 4, marginBottom: 6 }} />
                    <div style={{ height: 10, width: "65%", background: "rgba(255,255,255,0.03)", borderRadius: 4 }} />
                  </div>
                </div>
              ))}
            </div>
          ) : chats.length === 0 ? (
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", paddingTop: 60, color: "var(--text-secondary)" }}>
              <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" style={{ marginBottom: 12, opacity: 0.4 }}>
                <path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z" />
              </svg>
              <p style={{ fontSize: 14, fontWeight: 500 }}>No conversations yet</p>
              <p style={{ fontSize: 12, marginTop: 4, opacity: 0.6 }}>Search for users to start chatting</p>
            </div>
          ) : (
            chats.map(chat => (
              <ChatListItem
                key={chat.id}
                otherUid={chat.otherUid}
                otherName={chat.otherName}
                otherAvatar={chat.otherAvatar}
                lastMessage={chat.lastMessage}
                lastAt={chat.lastAt}
                unread={chat.unread}
                onClick={() => navigate(`/chat/${chat.id}`)}
              />
            ))
          )}
        </div>
      </div>
    </LayoutSidebar>
  );
}
