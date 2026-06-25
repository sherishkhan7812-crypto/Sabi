import { useState, useEffect } from "react";
import { Link, useLocation } from "wouter";
import {
  collection, query, where, onSnapshot, orderBy,
  doc, getDoc, Timestamp
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/contexts/AuthContext";
import { Avatar } from "@/components/Avatar";
import { LayoutSidebar } from "@/components/Layout";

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
  const { user, userProfile } = useAuth();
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
        const otherUid = data.members.find((m: string) => m !== user.uid);
        if (!otherUid) continue;
        const otherSnap = await getDoc(doc(db, "users", otherUid));
        const other = otherSnap.data() as any;
        results.push({
          id: d.id,
          otherUid,
          otherName: other?.displayName || "Unknown",
          otherUsername: other?.username || "",
          otherAvatar: other?.avatar || "",
          lastMessage: data.lastMessage || "",
          lastAt: data.lastAt || null,
          unread: data[`unread_${user.uid}`] || 0,
        });
      }
      setChats(results);
      setLoading(false);
    });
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
      <div className="flex flex-col h-full">
        {/* Header */}
        <div style={{ padding: "20px 20px 12px", borderBottom: "1px solid var(--border-subtle)" }}>
          <div className="flex items-center justify-between">
            <h2 style={{ fontSize: 18, fontWeight: 600, color: "var(--text-primary)" }}>Messages</h2>
            <Link to="/search">
              <button className="btn-ghost" style={{ padding: "6px 14px", fontSize: 13, borderRadius: 10 }}>
                + New Chat
              </button>
            </Link>
          </div>
        </div>

        {/* Saved Messages shortcut */}
        <div style={{ padding: "8px 12px 0" }}>
          <button
            onClick={() => navigate("/saved")}
            className="chat-item"
            style={{ width: "100%", background: "rgba(201,168,76,0.05)", border: "1px solid rgba(201,168,76,0.12)" }}
          >
            <div
              style={{
                width: 46, height: 46, borderRadius: "50%",
                background: "linear-gradient(135deg, #c9a84c, #a07830)",
                display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0
              }}
            >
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

        {/* Chat List */}
        <div style={{ flex: 1, overflowY: "auto", padding: "0 12px 12px" }}>
          {loading ? (
            <div className="flex flex-col gap-2 mt-2">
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
            <div className="flex flex-col items-center justify-center" style={{ paddingTop: 60, color: "var(--text-secondary)" }}>
              <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" style={{ marginBottom: 12, opacity: 0.4 }}>
                <path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z" />
              </svg>
              <p style={{ fontSize: 14, fontWeight: 500 }}>No conversations yet</p>
              <p style={{ fontSize: 12, marginTop: 4, opacity: 0.6 }}>Search for users to start chatting</p>
            </div>
          ) : (
            chats.map(chat => (
              <button
                key={chat.id}
                className="chat-item"
                style={{ width: "100%" }}
                onClick={() => navigate(`/chat/${chat.id}`)}
              >
                <Avatar src={chat.otherAvatar} name={chat.otherName} size={46} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="flex items-center justify-between">
                    <span style={{ fontWeight: 600, fontSize: 14, color: "var(--text-primary)" }}>{chat.otherName}</span>
                    <span style={{ fontSize: 11, color: "var(--text-secondary)", flexShrink: 0, marginLeft: 8 }}>{formatTime(chat.lastAt)}</span>
                  </div>
                  <div className="flex items-center justify-between mt-0.5">
                    <span style={{ fontSize: 13, color: "var(--text-secondary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: 180 }}>
                      {chat.lastMessage || "Start a conversation"}
                    </span>
                    {chat.unread > 0 && (
                      <span className="badge" style={{ marginLeft: 8, flexShrink: 0 }}>{chat.unread}</span>
                    )}
                  </div>
                </div>
              </button>
            ))
          )}
        </div>
      </div>
    </LayoutSidebar>
  );
}
