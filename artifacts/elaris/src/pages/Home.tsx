import { useState, useEffect } from "react";
import { Link, useLocation } from "wouter";
import { collection, query, where, onSnapshot } from "firebase/firestore";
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
  lastAt: any; // ISO string, Firestore Timestamp, or null
  unread: number;
}

function sortByLastAt(a: ChatPreview, b: ChatPreview): number {
  if (!a.lastAt && !b.lastAt) return 0;
  if (!a.lastAt) return 1;
  if (!b.lastAt) return -1;
  const aTime = a.lastAt.toDate ? a.lastAt.toDate().getTime() : new Date(a.lastAt as string).getTime();
  const bTime = b.lastAt.toDate ? b.lastAt.toDate().getTime() : new Date(b.lastAt as string).getTime();
  return bTime - aTime;
}

export default function Home() {
  const { user } = useAuth();
  const [chats, setChats] = useState<ChatPreview[]>([]);
  const [loading, setLoading] = useState(true);
  const [, navigate] = useLocation();

  useEffect(() => {
    if (!user) return;

    // Query without orderBy to avoid needing a composite Firestore index.
    // We sort the results client-side instead.
    const q = query(
      collection(db, "chats"),
      where("members", "array-contains", user.uid)
    );

    const unsub = onSnapshot(q, async (snap) => {
      const results: ChatPreview[] = [];
      // Fetch all other-user profiles in parallel
      const fetchTasks = snap.docs.map(async (d) => {
        const data = d.data();
        const otherUid = (data.members as string[])?.find((m) => m !== user.uid);
        if (!otherUid) return;
        const other = await restGetDoc("users", otherUid).catch(() => null);
        results.push({
          id: d.id,
          otherUid,
          otherName: (other?.displayName as string) || "Unknown",
          otherUsername: (other?.username as string) || "",
          otherAvatar: (other?.avatar as string) || "",
          lastMessage: (data.lastMessage as string) || "",
          lastAt: data.lastAt ?? null,
          unread: (data[`unread_${user.uid}`] as number) || 0,
        });
      });
      await Promise.all(fetchTasks);
      // Sort newest-first client-side
      results.sort(sortByLastAt);
      setChats(results);
      setLoading(false);
    }, (err) => {
      console.error("[Elaris] Home chats snapshot error:", err);
      setLoading(false);
    });

    return unsub;
  }, [user]);

  return (
    <LayoutSidebar>
      <div style={{ display: "flex", flexDirection: "column", height: "100%" }}>
        {/* Header */}
        <div style={{ padding: "20px 20px 12px", borderBottom: "1px solid var(--border-subtle)", flexShrink: 0 }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <h2 style={{ fontSize: 18, fontWeight: 600, color: "var(--text-primary)" }}>Messages</h2>
            <Link
              to="/search"
              className="btn-ghost"
              style={{ padding: "6px 14px", fontSize: 13, borderRadius: 10, display: "inline-flex", alignItems: "center", gap: 6, textDecoration: "none" }}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
              </svg>
              New Chat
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
            <div style={{ flex: 1, minWidth: 0, textAlign: "left" }}>
              <div style={{ fontWeight: 600, fontSize: 14, color: "var(--text-primary)" }}>Saved Messages</div>
              <div style={{ fontSize: 12, color: "var(--text-secondary)", marginTop: 2 }}>Notes & bookmarked messages</div>
            </div>
          </button>
        </div>

        <div className="divider" style={{ margin: "10px 16px" }} />

        {/* Chat list */}
        <div style={{ flex: 1, overflowY: "auto", padding: "0 12px 12px" }}>
          {loading ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 8 }}>
              {[1, 2, 3].map(i => (
                <div key={i} className="chat-item" style={{ background: "rgba(255,255,255,0.02)", pointerEvents: "none" }}>
                  <div style={{ width: 46, height: 46, borderRadius: "50%", background: "rgba(255,255,255,0.05)", flexShrink: 0 }} />
                  <div style={{ flex: 1 }}>
                    <div style={{ height: 12, width: "40%", background: "rgba(255,255,255,0.05)", borderRadius: 4, marginBottom: 7 }} />
                    <div style={{ height: 10, width: "65%", background: "rgba(255,255,255,0.03)", borderRadius: 4 }} />
                  </div>
                </div>
              ))}
              <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
            </div>
          ) : chats.length === 0 ? (
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", paddingTop: 60, color: "var(--text-secondary)" }}>
              <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" style={{ marginBottom: 12, opacity: 0.4 }}>
                <path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z" />
              </svg>
              <p style={{ fontSize: 14, fontWeight: 500 }}>No conversations yet</p>
              <p style={{ fontSize: 12, marginTop: 4, opacity: 0.6 }}>Search for someone to start chatting</p>
              <button
                className="btn-ghost"
                style={{ marginTop: 16, padding: "8px 20px", fontSize: 13, borderRadius: 10 }}
                onClick={() => navigate("/search")}
              >
                Find people
              </button>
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
