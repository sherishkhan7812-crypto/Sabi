import { useState, useEffect, useRef, useCallback } from "react";
import { Link, useLocation } from "wouter";
import { collection, query, where, onSnapshot } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { restGetDoc, restUpdateDoc } from "@/lib/firestoreRest";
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
  lastAt: any;
  unread: number;
}

function sortByLastAt(a: ChatPreview, b: ChatPreview): number {
  if (!a.lastAt && !b.lastAt) return 0;
  if (!a.lastAt) return 1;
  if (!b.lastAt) return -1;
  const at = (x: any) => x.toDate ? x.toDate().getTime() : new Date(x as string).getTime();
  return at(b.lastAt) - at(a.lastAt);
}

interface CtxMenu {
  chatId: string;
  x: number;
  y: number;
}

type FilterTab = "all" | "pinned" | "archived";

export default function Home() {
  const { user, userProfile, refreshProfile } = useAuth();
  const [chats, setChats] = useState<ChatPreview[]>([]);
  const [loading, setLoading] = useState(true);
  const [, navigate] = useLocation();
  const [ctxMenu, setCtxMenu] = useState<CtxMenu | null>(null);
  const [tab, setTab] = useState<FilterTab>("all");
  const longPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // User-level chat preferences stored in user doc
  const pinnedChats: string[] = (userProfile as any)?.pinnedChats || [];
  const mutedChats: string[]  = (userProfile as any)?.mutedChats  || [];
  const archivedChats: string[] = (userProfile as any)?.archivedChats || [];
  const hiddenChats: string[] = (userProfile as any)?.hiddenChats || [];

  const savePrefs = useCallback(async (patch: Record<string, unknown>) => {
    if (!user) return;
    await restUpdateDoc("users", user.uid, patch);
    await refreshProfile();
  }, [user, refreshProfile]);

  const togglePin = async (chatId: string) => {
    const updated = pinnedChats.includes(chatId)
      ? pinnedChats.filter(id => id !== chatId)
      : [...pinnedChats, chatId];
    await savePrefs({ pinnedChats: updated });
    setCtxMenu(null);
  };

  const toggleMute = async (chatId: string) => {
    const updated = mutedChats.includes(chatId)
      ? mutedChats.filter(id => id !== chatId)
      : [...mutedChats, chatId];
    await savePrefs({ mutedChats: updated });
    setCtxMenu(null);
  };

  const toggleArchive = async (chatId: string) => {
    const updated = archivedChats.includes(chatId)
      ? archivedChats.filter(id => id !== chatId)
      : [...archivedChats, chatId];
    await savePrefs({ archivedChats: updated });
    setCtxMenu(null);
    if (!archivedChats.includes(chatId)) setTab("archived");
  };

  const hideChat = async (chatId: string) => {
    const updatedHidden = hiddenChats.includes(chatId) ? hiddenChats : [...hiddenChats, chatId];
    const updatedArchived = archivedChats.filter(id => id !== chatId);
    const updatedPinned = pinnedChats.filter(id => id !== chatId);
    await savePrefs({ hiddenChats: updatedHidden, archivedChats: updatedArchived, pinnedChats: updatedPinned });
    setCtxMenu(null);
    navigate("/hidden");
  };

  const deleteChat = async (chatId: string) => {
    // For the user's view: add to archived and hidden
    const updatedHidden = [...new Set([...hiddenChats, chatId])];
    await savePrefs({ hiddenChats: updatedHidden });
    setCtxMenu(null);
  };

  useEffect(() => {
    if (!user) return;
    const q = query(collection(db, "chats"), where("members", "array-contains", user.uid));
    const unsub = onSnapshot(q, async (snap) => {
      const results: ChatPreview[] = [];
      const fetchTasks = snap.docs.map(async (d) => {
        const data = d.data();
        const otherUid = (data.members as string[])?.find(m => m !== user.uid);
        if (!otherUid) return;
        const other = await restGetDoc("users", otherUid).catch(() => null);
        results.push({
          id: d.id, otherUid,
          otherName: (other?.displayName as string) || "Unknown",
          otherUsername: (other?.username as string) || "",
          otherAvatar: (other?.avatar as string) || "",
          lastMessage: (data.lastMessage as string) || "",
          lastAt: data.lastAt ?? null,
          unread: (data[`unread_${user.uid}`] as number) || 0,
        });
      });
      await Promise.all(fetchTasks);
      results.sort(sortByLastAt);
      setChats(results);
      setLoading(false);
    }, () => setLoading(false));
    return unsub;
  }, [user]);

  // Close ctx menu on outside click
  useEffect(() => {
    const close = () => setCtxMenu(null);
    document.addEventListener("click", close);
    return () => document.removeEventListener("click", close);
  }, []);

  const startLongPress = (chatId: string, e: React.TouchEvent | React.MouseEvent) => {
    if (longPressTimerRef.current) clearTimeout(longPressTimerRef.current);
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    longPressTimerRef.current = setTimeout(() => {
      setCtxMenu({ chatId, x: rect.left + 16, y: rect.bottom });
    }, 450);
  };

  const cancelLongPress = () => {
    if (longPressTimerRef.current) clearTimeout(longPressTimerRef.current);
  };

  const openCtxMenu = (chatId: string, e: React.MouseEvent) => {
    e.preventDefault();
    setCtxMenu({ chatId, x: e.clientX, y: e.clientY });
  };

  // Visible chats: exclude hidden, filter by tab
  const visibleChats = chats.filter(c => !hiddenChats.includes(c.id));

  let displayed: ChatPreview[];
  if (tab === "pinned") {
    displayed = visibleChats.filter(c => pinnedChats.includes(c.id));
  } else if (tab === "archived") {
    displayed = visibleChats.filter(c => archivedChats.includes(c.id));
  } else {
    // All tab: show non-archived first, then pinned at the top
    const nonArchived = visibleChats.filter(c => !archivedChats.includes(c.id));
    const pinned = nonArchived.filter(c => pinnedChats.includes(c.id));
    const rest   = nonArchived.filter(c => !pinnedChats.includes(c.id));
    displayed = [...pinned, ...rest];
  }

  const ctxChat = ctxMenu ? chats.find(c => c.id === ctxMenu.chatId) : null;
  const isPinned    = ctxChat ? pinnedChats.includes(ctxChat.id) : false;
  const isMuted     = ctxChat ? mutedChats.includes(ctxChat.id) : false;
  const isArchived  = ctxChat ? archivedChats.includes(ctxChat.id) : false;

  return (
    <LayoutSidebar>
      <div ref={containerRef} className="page-enter" style={{ display: "flex", flexDirection: "column", height: "100%" }}>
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

        {/* Filter tabs */}
        <div style={{ display: "flex", gap: 8, padding: "10px 16px 0", flexShrink: 0 }}>
          {(["all", "pinned", "archived"] as FilterTab[]).map(t => (
            <button
              key={t}
              onClick={() => setTab(t)}
              style={{
                padding: "5px 14px", borderRadius: 999, fontSize: 12, fontWeight: 600,
                cursor: "pointer", border: "1px solid",
                background: tab === t ? "var(--bg-glass)" : "transparent",
                borderColor: tab === t ? "var(--border-gold)" : "rgba(255,255,255,0.08)",
                color: tab === t ? "var(--gold)" : "var(--text-secondary)",
                transition: "all 0.15s", textTransform: "capitalize",
              }}
            >
              {t}
              {t === "pinned" && pinnedChats.length > 0 && (
                <span style={{ marginLeft: 5, background: "var(--gold)", color: "var(--btn-gold-text, #080808)", borderRadius: 999, padding: "0 5px", fontSize: 10 }}>
                  {pinnedChats.length}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* Saved Messages shortcut */}
        {tab === "all" && (
          <div style={{ padding: "10px 12px 0", flexShrink: 0 }}>
            <button
              onClick={() => navigate("/saved")}
              className="chat-item"
              style={{ width: "100%", background: "rgba(201,168,76,0.05)", border: "1px solid rgba(201,168,76,0.12)" }}
            >
              <div style={{
                width: 46, height: 46, borderRadius: "50%",
                background: "linear-gradient(135deg, var(--gold), var(--gold-dark))",
                display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0,
              }}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--btn-gold-text, #080808)" strokeWidth="2.2" strokeLinecap="round">
                  <path d="M19 21l-7-5-7 5V5a2 2 0 012-2h10a2 2 0 012 2z" />
                </svg>
              </div>
              <div style={{ flex: 1, minWidth: 0, textAlign: "left" }}>
                <div style={{ fontWeight: 600, fontSize: 14, color: "var(--text-primary)" }}>Saved Messages</div>
                <div style={{ fontSize: 12, color: "var(--text-secondary)", marginTop: 2 }}>Notes & bookmarked messages</div>
              </div>
            </button>
          </div>
        )}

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
            </div>
          ) : displayed.length === 0 ? (
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", paddingTop: 60, color: "var(--text-secondary)", textAlign: "center" }}>
              <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" style={{ marginBottom: 12, opacity: 0.4 }}>
                <path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z" />
              </svg>
              <p style={{ fontSize: 14, fontWeight: 500 }}>
                {tab === "pinned" ? "No pinned chats" : tab === "archived" ? "No archived chats" : "No conversations yet"}
              </p>
              <p style={{ fontSize: 12, marginTop: 4, opacity: 0.6 }}>
                {tab === "all" ? "Search for someone to start chatting" : `Long-press a chat and choose ${tab === "pinned" ? "Pin" : "Archive"}`}
              </p>
              {tab === "all" && (
                <button className="btn-ghost" style={{ marginTop: 16, padding: "8px 20px", fontSize: 13, borderRadius: 10 }} onClick={() => navigate("/search")}>
                  Find people
                </button>
              )}
            </div>
          ) : (
            displayed.map(chat => (
              <div
                key={chat.id}
                style={{ position: "relative" }}
                onContextMenu={e => openCtxMenu(chat.id, e)}
                onTouchStart={e => startLongPress(chat.id, e)}
                onTouchEnd={cancelLongPress}
                onTouchMove={cancelLongPress}
                onMouseDown={e => { if (e.button === 0) startLongPress(chat.id, e); }}
                onMouseUp={cancelLongPress}
                onMouseMove={cancelLongPress}
              >
                {/* Pin indicator */}
                {pinnedChats.includes(chat.id) && (
                  <div style={{ position: "absolute", top: 10, right: 12, zIndex: 2 }}>
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="var(--gold)" stroke="none">
                      <path d="M16 2l-1.5 7H9.5L8 2H16zM8 9l2 6v7h4V15l2-6H8z" />
                    </svg>
                  </div>
                )}
                {/* Mute indicator */}
                {mutedChats.includes(chat.id) && (
                  <div style={{ position: "absolute", bottom: 12, right: 14, zIndex: 2 }}>
                    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="var(--text-secondary)" strokeWidth="2">
                      <line x1="1" y1="1" x2="23" y2="23" /><path d="M9 9v3a3 3 0 005.12 2.12M15 9.34V4a3 3 0 00-5.94-.6" /><path d="M17 16.95A7 7 0 015 12v-2m14 0v2a7 7 0 01-.11 1.23M12 19v3M8 23h8" />
                    </svg>
                  </div>
                )}
                <ChatListItem
                  otherUid={chat.otherUid}
                  otherName={chat.otherName}
                  otherAvatar={chat.otherAvatar}
                  lastMessage={chat.lastMessage}
                  lastAt={chat.lastAt}
                  unread={chat.unread}
                  onClick={() => navigate(`/chat/${chat.id}`)}
                  extraClass={pinnedChats.includes(chat.id) ? "pinned" : ""}
                />
              </div>
            ))
          )}

          {/* Hidden chats shortcut */}
          {hiddenChats.length > 0 && tab === "all" && (
            <button
              onClick={() => navigate("/hidden")}
              style={{
                width: "100%", display: "flex", alignItems: "center", gap: 12,
                padding: "12px 16px", marginTop: 4, borderRadius: 14,
                background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.06)",
                cursor: "pointer", color: "var(--text-secondary)", transition: "background 0.15s",
              }}
              onMouseEnter={e => (e.currentTarget.style.background = "rgba(255,255,255,0.05)")}
              onMouseLeave={e => (e.currentTarget.style.background = "rgba(255,255,255,0.02)")}
            >
              <div style={{
                width: 40, height: 40, borderRadius: "50%",
                background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)",
                display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0,
              }}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="3" y="11" width="18" height="11" rx="2" /><path d="M7 11V7a5 5 0 0110 0v4" />
                </svg>
              </div>
              <div style={{ flex: 1, textAlign: "left" }}>
                <div style={{ fontSize: 13, fontWeight: 600, color: "var(--text-primary)" }}>Hidden Chats</div>
                <div style={{ fontSize: 11, marginTop: 1 }}>{hiddenChats.length} hidden conversation{hiddenChats.length !== 1 ? "s" : ""}</div>
              </div>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 18l6-6-6-6" /></svg>
            </button>
          )}
        </div>

        {/* Context menu */}
        {ctxMenu && ctxChat && (
          <div
            className="chat-ctx-menu"
            style={{
              position: "fixed",
              left: Math.min(ctxMenu.x, window.innerWidth - 210),
              top: Math.min(ctxMenu.y, window.innerHeight - 280),
            }}
            onClick={e => e.stopPropagation()}
          >
            <button className="chat-ctx-btn" onClick={() => navigate(`/chat/${ctxChat.id}`)}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z" /></svg>
              Open Chat
            </button>
            <button className="chat-ctx-btn" onClick={() => togglePin(ctxChat.id)}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <line x1="12" y1="17" x2="12" y2="22" /><path d="M5 17H19V13L17 11V6H7V11L5 13V17Z" />
              </svg>
              {isPinned ? "Unpin" : "Pin to Top"}
            </button>
            <button className="chat-ctx-btn" onClick={() => toggleMute(ctxChat.id)}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                {isMuted
                  ? <><path d="M11 5L6 9H2v6h4l5 4V5z" /><line x1="23" y1="9" x2="17" y2="15" /><line x1="17" y1="9" x2="23" y2="15" /></>
                  : <><path d="M11 5L6 9H2v6h4l5 4V5z" /><path d="M19.07 4.93a10 10 0 010 14.14M15.54 8.46a5 5 0 010 7.07" /></>
                }
              </svg>
              {isMuted ? "Unmute" : "Mute"}
            </button>
            <button className="chat-ctx-btn" onClick={() => toggleArchive(ctxChat.id)}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <polyline points="21 8 21 21 3 21 3 8" /><rect x="1" y="3" width="22" height="5" /><line x1="10" y1="12" x2="14" y2="12" />
              </svg>
              {isArchived ? "Unarchive" : "Archive"}
            </button>
            <div style={{ height: 1, background: "rgba(255,255,255,0.06)", margin: "2px 0" }} />
            <button className="chat-ctx-btn" onClick={() => hideChat(ctxChat.id)}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <rect x="3" y="11" width="18" height="11" rx="2" /><path d="M7 11V7a5 5 0 0110 0v4" />
              </svg>
              Hide Chat
            </button>
            <button className="chat-ctx-btn danger" onClick={() => deleteChat(ctxChat.id)}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#f87171" strokeWidth="2">
                <polyline points="3 6 5 6 21 6" /><path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6" />
              </svg>
              Delete Chat
            </button>
          </div>
        )}
      </div>
    </LayoutSidebar>
  );
}
