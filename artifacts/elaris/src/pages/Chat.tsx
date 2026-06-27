import { useState, useEffect, useRef, useCallback } from "react";
import { useParams, useLocation } from "wouter";
import { collection, query, orderBy, onSnapshot } from "firebase/firestore";
import { db } from "@/lib/firebase";
import {
  restGetDoc, restUpdateDoc, restAddDoc, restDeleteDoc, restSetDoc
} from "@/lib/firestoreRest";
import { useAuth } from "@/contexts/AuthContext";
import { Avatar } from "@/components/Avatar";
import { LayoutSidebar } from "@/components/Layout";
import { useUserPresence } from "@/hooks/useUserPresence";
import { OnlineBadge } from "@/components/OnlineDot";
import { useTypingIndicator } from "@/hooks/useTypingIndicator";

interface Message {
  id: string;
  text: string;
  senderId: string;
  createdAt: any;
  edited?: boolean;
  replyTo?: string;
  replyText?: string;
  reactions?: Record<string, string[]>;
  pinned?: boolean;
  seenAt?: string | null;
}

const REACTIONS = ["❤️", "👍", "😂", "😮", "🔥", "👏"];

function formatTime(ts: any): string {
  if (!ts) return "";
  const d = ts.toDate ? ts.toDate() : new Date(ts as string);
  if (isNaN(d.getTime())) return "";
  return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function formatDateSeparator(ts: any): string {
  if (!ts) return "";
  const d = ts.toDate ? ts.toDate() : new Date(ts as string);
  if (isNaN(d.getTime())) return "";
  const now = new Date();
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (d.toDateString() === now.toDateString()) return "Today";
  if (d.toDateString() === yesterday.toDateString()) return "Yesterday";
  return d.toLocaleDateString([], { weekday: "long", month: "short", day: "numeric" });
}

function isSameDay(ts1: any, ts2: any): boolean {
  if (!ts1 || !ts2) return false;
  const d1 = ts1.toDate ? ts1.toDate() : new Date(ts1 as string);
  const d2 = ts2.toDate ? ts2.toDate() : new Date(ts2 as string);
  return d1.toDateString() === d2.toDateString();
}

function TypingDots() {
  return (
    <>
      <style>{`
        @keyframes typingBounce {
          0%, 60%, 100% { transform: translateY(0); opacity: 0.4; }
          30% { transform: translateY(-5px); opacity: 1; }
        }
      `}</style>
      {[0, 1, 2].map(i => (
        <span key={i} style={{
          display: "inline-block", width: 6, height: 6, borderRadius: "50%",
          background: "var(--text-secondary)",
          animation: "typingBounce 1.2s ease-in-out infinite",
          animationDelay: `${i * 0.2}s`,
        }} />
      ))}
    </>
  );
}

/** Double-tick SVG — grey = delivered, gold = seen */
function SeenTicks({ seen }: { seen: boolean }) {
  const color = seen ? "var(--gold)" : "rgba(255,255,255,0.35)";
  return (
    <svg width="16" height="10" viewBox="0 0 16 10" fill="none" style={{ flexShrink: 0 }}>
      <polyline points="1,5 4,8 9,2" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      <polyline points="6,5 9,8 14,2" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Single tick — message sending/sent */
function SingleTick() {
  return (
    <svg width="12" height="10" viewBox="0 0 12 10" fill="none" style={{ flexShrink: 0 }}>
      <polyline points="1,5 4,8 11,1" stroke="rgba(255,255,255,0.35)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function Chat() {
  const { chatId } = useParams<{ chatId: string }>();
  const { user, userProfile } = useAuth();
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState("");
  const [other, setOther] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [replyTo, setReplyTo] = useState<Message | null>(null);
  const [editingMsg, setEditingMsg] = useState<Message | null>(null);
  const [editText, setEditText] = useState("");
  const [activeMenu, setActiveMenu] = useState<string | null>(null);
  const [showReactionPicker, setShowReactionPicker] = useState<string | null>(null);
  const [showSearch, setShowSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [pinnedMsg, setPinnedMsg] = useState<Message | null>(null);
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);
  const [, navigate] = useLocation();
  const otherUnreadRef = useRef(0);
  const otherUidRef = useRef<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const hasMarkedSeenRef = useRef(false);

  const { isOnline, lastSeen } = useUserPresence(other?.uid);
  const { otherIsTyping, setTyping, clearTyping } = useTypingIndicator(chatId, user?.uid, other?.uid);

  // Load chat metadata + other user's profile
  useEffect(() => {
    if (!chatId || !user) return;
    restGetDoc("chats", chatId).then(chatData => {
      if (!chatData) return;
      const members = chatData.members as string[];
      const otherUid = members.find(m => m !== user.uid);
      if (!otherUid) return;
      otherUidRef.current = otherUid;
      otherUnreadRef.current = (chatData[`unread_${otherUid}`] as number) || 0;
      return restGetDoc("users", otherUid).then(userData => {
        if (userData) setOther({ uid: otherUid, ...userData });
      });
    }).catch(err => console.error("[Elaris] Load chat error:", err));
  }, [chatId, user]);

  // Real-time messages listener
  useEffect(() => {
    if (!chatId || !user) return;
    hasMarkedSeenRef.current = false;
    const q = query(
      collection(db, "chats", chatId, "messages"),
      orderBy("createdAt", "asc")
    );
    const unsub = onSnapshot(q, snap => {
      const msgs: Message[] = snap.docs.map(d => ({ id: d.id, ...d.data() } as Message));
      setMessages(msgs);
      setPinnedMsg(msgs.filter(m => m.pinned).at(-1) ?? null);
      setLoading(false);
      setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: "smooth" }), 60);

      // Mark incoming messages as seen (only once per chat open)
      if (!hasMarkedSeenRef.current && user) {
        const unseenFromOther = msgs.filter(
          m => m.senderId !== user.uid && !m.seenAt
        );
        if (unseenFromOther.length > 0) {
          hasMarkedSeenRef.current = true;
          const now = new Date().toISOString();
          unseenFromOther.forEach(m => {
            restUpdateDoc(`chats/${chatId}/messages`, m.id, { seenAt: now }).catch(() => {});
          });
        }
      }
    }, () => setLoading(false));

    // Clear our own unread on open
    restUpdateDoc("chats", chatId, { [`unread_${user.uid}`]: 0 }).catch(() => {});

    return unsub;
  }, [chatId, user]);

  const sendMessage = async () => {
    if (!text.trim() || !user || !chatId || sending) return;
    const trimmed = text.trim();
    const now = new Date().toISOString();
    setSending(true);
    setText("");
    setReplyTo(null);
    clearTyping();
    try {
      const msgData: Record<string, unknown> = {
        text: trimmed,
        senderId: user.uid,
        createdAt: now,
        edited: false,
        seenAt: null,
      };
      if (replyTo) {
        msgData.replyTo = replyTo.id;
        msgData.replyText = replyTo.text.slice(0, 80);
      }
      await restAddDoc(`chats/${chatId}/messages`, msgData);
      const newUnread = otherUnreadRef.current + 1;
      otherUnreadRef.current = newUnread;
      await restUpdateDoc("chats", chatId, {
        lastMessage: trimmed,
        lastAt: now,
        ...(other?.uid ? { [`unread_${other.uid}`]: newUnread } : {}),
      });
    } catch (err) {
      console.error("[Elaris] sendMessage error:", err);
      setText(trimmed);
    } finally {
      setSending(false);
      inputRef.current?.focus();
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendMessage(); }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setText(e.target.value);
    if (e.target.value) setTyping();
    else clearTyping();
  };

  const deleteMessage = async (msgId: string) => {
    if (!chatId) return;
    setActiveMenu(null);
    try {
      await restDeleteDoc(`chats/${chatId}/messages`, msgId);
    } catch (err) {
      console.error("[Elaris] deleteMessage error:", err);
    }
  };

  const saveEdit = async () => {
    if (!editingMsg || !chatId || !editText.trim()) return;
    try {
      await restUpdateDoc(`chats/${chatId}/messages`, editingMsg.id, {
        text: editText.trim(),
        edited: true,
      });
      setEditingMsg(null);
      setEditText("");
    } catch (err) {
      console.error("[Elaris] editMessage error:", err);
    }
  };

  const toggleReaction = async (msgId: string, emoji: string) => {
    if (!user || !chatId) return;
    const msg = messages.find(m => m.id === msgId);
    if (!msg) return;
    const current = msg.reactions || {};
    const uids: string[] = [...(current[emoji] || [])];
    const idx = uids.indexOf(user.uid);
    if (idx >= 0) uids.splice(idx, 1); else uids.push(user.uid);
    setShowReactionPicker(null);
    try {
      await restUpdateDoc(`chats/${chatId}/messages`, msgId, {
        reactions: { ...current, [emoji]: uids },
      });
    } catch (err) {
      console.error("[Elaris] toggleReaction error:", err);
    }
  };

  const pinMessage = async (msg: Message) => {
    if (!chatId) return;
    setActiveMenu(null);
    try {
      if (pinnedMsg && pinnedMsg.id !== msg.id) {
        await restUpdateDoc(`chats/${chatId}/messages`, pinnedMsg.id, { pinned: false });
      }
      await restUpdateDoc(`chats/${chatId}/messages`, msg.id, { pinned: !msg.pinned });
    } catch (err) {
      console.error("[Elaris] pinMessage error:", err);
    }
  };

  const saveMessage = async (msg: Message) => {
    if (!user || !chatId) return;
    setActiveMenu(null);
    try {
      await restSetDoc(`users/${user.uid}/saved`, msg.id, {
        text: msg.text,
        from: other?.displayName || "Unknown",
        savedAt: new Date().toISOString(),
        isNote: false,
      });
      setSaveFeedback(msg.id);
      setTimeout(() => setSaveFeedback(null), 2000);
    } catch (err) {
      console.error("[Elaris] saveMessage error:", err);
    }
  };

  const startReply = useCallback((msg: Message) => {
    setReplyTo(msg);
    setActiveMenu(null);
    inputRef.current?.focus();
  }, []);

  const filtered = showSearch && searchQuery
    ? messages.filter(m => m.text.toLowerCase().includes(searchQuery.toLowerCase()))
    : messages;

  if (!chatId) return null;

  return (
    <LayoutSidebar>
      <div style={{ display: "flex", flexDirection: "column", height: "100%", position: "relative" }}>

        {/* Header */}
        <div style={{
          display: "flex", alignItems: "center", gap: 10, padding: "12px 16px",
          borderBottom: "1px solid var(--border-subtle)", flexShrink: 0,
          background: "rgba(8,8,8,0.85)", backdropFilter: "blur(16px)",
        }}>
          <button
            onClick={() => navigate("/")}
            style={{ background: "none", border: "none", cursor: "pointer", color: "var(--text-secondary)", padding: 4, display: "flex", borderRadius: 8 }}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M19 12H5M12 5l-7 7 7 7" />
            </svg>
          </button>
          {other && <Avatar src={other.avatar} name={other.displayName} size={36} />}
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontWeight: 600, fontSize: 15, color: "var(--text-primary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              {other?.displayName || "…"}
            </div>
            {otherIsTyping ? (
              <span style={{ fontSize: 11, color: "var(--gold)", display: "flex", alignItems: "center", gap: 5 }}>
                <TypingDots /> <span>typing…</span>
              </span>
            ) : (
              <OnlineBadge isOnline={isOnline} lastSeen={lastSeen} />
            )}
          </div>
          <button
            onClick={() => { setShowSearch(s => !s); setSearchQuery(""); }}
            style={{ background: "none", border: "none", cursor: "pointer", padding: 6, borderRadius: 8, color: showSearch ? "var(--gold)" : "var(--text-secondary)" }}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="11" cy="11" r="8" /><path d="m21 21-4.35-4.35" />
            </svg>
          </button>
          {other && (
            <button
              onClick={() => navigate(`/profile/${other.uid}`)}
              style={{ background: "none", border: "none", cursor: "pointer", padding: 6, borderRadius: 8, color: "var(--text-secondary)" }}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2" /><circle cx="12" cy="7" r="4" />
              </svg>
            </button>
          )}
        </div>

        {/* Search bar */}
        {showSearch && (
          <div style={{ padding: "8px 16px", borderBottom: "1px solid var(--border-subtle)", flexShrink: 0, background: "rgba(8,8,8,0.6)" }}>
            <input
              className="input-dark"
              placeholder="Search messages…"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              autoFocus
              style={{ padding: "8px 14px", fontSize: 13 }}
            />
            {showSearch && searchQuery && (
              <p style={{ fontSize: 11, color: "var(--text-secondary)", marginTop: 4 }}>
                {filtered.length} result{filtered.length !== 1 ? "s" : ""}
              </p>
            )}
          </div>
        )}

        {/* Pinned message */}
        {pinnedMsg && !showSearch && (
          <div style={{
            padding: "8px 16px", borderBottom: "1px solid rgba(201,168,76,0.12)",
            background: "rgba(201,168,76,0.04)", flexShrink: 0,
            display: "flex", alignItems: "center", gap: 10,
          }}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--gold)" strokeWidth="2">
              <line x1="12" y1="17" x2="12" y2="22" /><path d="M5 17H19V13L17 11V6H7V11L5 13V17Z" />
            </svg>
            <span style={{ fontSize: 12, color: "var(--text-secondary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", flex: 1 }}>
              <span style={{ color: "var(--gold)", marginRight: 4 }}>Pinned:</span>{pinnedMsg.text}
            </span>
          </div>
        )}

        {/* Messages list */}
        <div
          style={{ flex: 1, overflowY: "auto", padding: "16px 14px", overscrollBehavior: "contain" }}
          onClick={() => { setActiveMenu(null); setShowReactionPicker(null); }}
        >
          {loading ? (
            <div style={{ display: "flex", justifyContent: "center", marginTop: 32 }}>
              <div style={{ width: 24, height: 24, border: "2px solid rgba(201,168,76,0.15)", borderTop: "2px solid #c9a84c", borderRadius: "50%", animation: "spin 0.8s linear infinite" }} />
              <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
            </div>
          ) : filtered.length === 0 ? (
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", paddingTop: 60, color: "var(--text-secondary)" }}>
              <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" style={{ marginBottom: 12, opacity: 0.3 }}>
                <path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z" />
              </svg>
              <p style={{ fontSize: 14 }}>
                {showSearch ? "No messages match" : "No messages yet — say hello!"}
              </p>
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
              {filtered.map((msg, idx) => {
                const isMine = msg.senderId === user?.uid;
                const reactions = msg.reactions || {};
                const prevMsg = filtered[idx - 1];
                const showSender = !prevMsg || prevMsg.senderId !== msg.senderId;
                const showDate = !prevMsg || !isSameDay(prevMsg.createdAt, msg.createdAt);
                const isSeen = isMine && !!msg.seenAt;
                const isDelivered = isMine && !msg.seenAt;

                return (
                  <div key={msg.id}>
                    {/* Date separator */}
                    {showDate && (
                      <div style={{ display: "flex", alignItems: "center", gap: 10, margin: "12px 0 8px" }}>
                        <div style={{ flex: 1, height: 1, background: "var(--border-subtle)" }} />
                        <span style={{
                          fontSize: 11, color: "var(--text-secondary)", fontWeight: 500,
                          padding: "3px 10px", background: "rgba(255,255,255,0.04)",
                          borderRadius: 20, border: "1px solid var(--border-subtle)", letterSpacing: "0.03em",
                        }}>
                          {formatDateSeparator(msg.createdAt)}
                        </span>
                        <div style={{ flex: 1, height: 1, background: "var(--border-subtle)" }} />
                      </div>
                    )}

                    <div
                      style={{ display: "flex", flexDirection: "column", alignItems: isMine ? "flex-end" : "flex-start", marginTop: showSender && idx > 0 && !showDate ? 8 : 0 }}
                      className="fade-in"
                    >
                      {/* Reply quote */}
                      {msg.replyText && (
                        <div style={{
                          fontSize: 11, color: "var(--text-secondary)",
                          background: "rgba(255,255,255,0.04)", borderLeft: "2px solid var(--gold)",
                          padding: "4px 10px", borderRadius: "4px 8px 8px 4px",
                          marginBottom: 3, maxWidth: "72%",
                          overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
                        }}>
                          ↩ {msg.replyText}
                        </div>
                      )}

                      {/* Bubble row */}
                      <div style={{ display: "flex", alignItems: "flex-end", gap: 6, maxWidth: "78%" }}>
                        {!isMine && showSender && (
                          <Avatar src={other?.avatar} name={other?.displayName || "?"} size={26} />
                        )}
                        {!isMine && !showSender && <div style={{ width: 26 }} />}

                        {/* My messages: action btn on left */}
                        {isMine && (
                          <button
                            onClick={e => { e.stopPropagation(); setActiveMenu(activeMenu === msg.id ? null : msg.id); setShowReactionPicker(null); }}
                            style={{ background: "none", border: "none", cursor: "pointer", color: "var(--text-secondary)", padding: "4px 2px", opacity: activeMenu === msg.id ? 1 : 0.4, flexShrink: 0 }}
                          >
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                              <circle cx="12" cy="5" r="2" /><circle cx="12" cy="12" r="2" /><circle cx="12" cy="19" r="2" />
                            </svg>
                          </button>
                        )}

                        <div
                          className={isMine ? "bubble-sent" : "bubble-recv"}
                          style={{ position: "relative" }}
                        >
                          {msg.pinned && (
                            <span style={{ fontSize: 9, marginBottom: 2, display: "block", opacity: 0.6 }}>📌</span>
                          )}
                          <span style={{ fontSize: 14, lineHeight: 1.55 }}>{msg.text}</span>
                          {/* Time + status row */}
                          <div style={{ fontSize: 10, marginTop: 3, display: "flex", alignItems: "center", justifyContent: "flex-end", gap: 4, opacity: 0.7 }}>
                            {msg.edited && <span style={{ fontStyle: "italic" }}>edited</span>}
                            <span>{formatTime(msg.createdAt)}</span>
                            {isMine && (
                              isDelivered
                                ? <SingleTick />
                                : <SeenTicks seen={isSeen} />
                            )}
                          </div>
                        </div>

                        {/* Their messages: action btn on right */}
                        {!isMine && (
                          <button
                            onClick={e => { e.stopPropagation(); setActiveMenu(activeMenu === msg.id ? null : msg.id); setShowReactionPicker(null); }}
                            style={{ background: "none", border: "none", cursor: "pointer", color: "var(--text-secondary)", padding: "4px 2px", opacity: activeMenu === msg.id ? 1 : 0.4, flexShrink: 0 }}
                          >
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                              <circle cx="12" cy="5" r="2" /><circle cx="12" cy="12" r="2" /><circle cx="12" cy="19" r="2" />
                            </svg>
                          </button>
                        )}
                      </div>

                      {/* Reaction bubbles */}
                      {Object.entries(reactions).some(([, uids]) => uids.length > 0) && (
                        <div style={{ display: "flex", gap: 4, marginTop: 3, flexWrap: "wrap" }}>
                          {Object.entries(reactions)
                            .filter(([, uids]) => uids.length > 0)
                            .map(([emoji, uids]) => (
                              <button
                                key={emoji}
                                onClick={e => { e.stopPropagation(); toggleReaction(msg.id, emoji); }}
                                style={{
                                  background: uids.includes(user?.uid || "") ? "rgba(201,168,76,0.15)" : "rgba(255,255,255,0.06)",
                                  border: `1px solid ${uids.includes(user?.uid || "") ? "var(--border-gold)" : "rgba(255,255,255,0.1)"}`,
                                  borderRadius: 999, padding: "2px 7px", fontSize: 12, cursor: "pointer",
                                  display: "flex", alignItems: "center", gap: 4,
                                }}
                              >
                                {emoji} <span style={{ color: "var(--text-secondary)", fontSize: 11 }}>{uids.length}</span>
                              </button>
                            ))}
                        </div>
                      )}

                      {/* Save feedback */}
                      {saveFeedback === msg.id && (
                        <p style={{ fontSize: 10, color: "var(--gold)", marginTop: 2 }}>Saved ✓</p>
                      )}

                      {/* Context action menu */}
                      {activeMenu === msg.id && (
                        <div
                          style={{
                            display: "flex", gap: 6, marginTop: 6, padding: "6px 8px",
                            background: "rgba(12,12,12,0.97)", border: "1px solid var(--border-gold)",
                            borderRadius: 12, flexWrap: "wrap",
                          }}
                          onClick={e => e.stopPropagation()}
                        >
                          <ActionChip icon="↩" label="Reply" onClick={() => startReply(msg)} />
                          <ActionChip
                            icon={
                              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <line x1="12" y1="17" x2="12" y2="22" /><path d="M5 17H19V13L17 11V6H7V11L5 13V17Z" />
                              </svg>
                            }
                            label={msg.pinned ? "Unpin" : "Pin"}
                            onClick={() => pinMessage(msg)}
                          />
                          <ActionChip
                            icon={
                              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <path d="M19 21l-7-5-7 5V5a2 2 0 012-2h10a2 2 0 012 2z" />
                              </svg>
                            }
                            label="Save"
                            onClick={() => saveMessage(msg)}
                          />
                          <ActionChip
                            icon="😊"
                            label="React"
                            onClick={() => { setShowReactionPicker(showReactionPicker === msg.id ? null : msg.id); setActiveMenu(null); }}
                          />
                          {isMine && (
                            <ActionChip
                              icon={
                                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                  <path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7" />
                                  <path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z" />
                                </svg>
                              }
                              label="Edit"
                              onClick={() => { setEditingMsg(msg); setEditText(msg.text); setActiveMenu(null); }}
                            />
                          )}
                          {isMine && (
                            <ActionChip
                              icon={
                                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#f87171" strokeWidth="2">
                                  <polyline points="3 6 5 6 21 6" />
                                  <path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6" />
                                </svg>
                              }
                              label="Delete"
                              labelStyle={{ color: "#f87171" }}
                              onClick={() => deleteMessage(msg.id)}
                            />
                          )}
                        </div>
                      )}

                      {/* Reaction picker */}
                      {showReactionPicker === msg.id && (
                        <div
                          style={{
                            display: "flex", gap: 4, marginTop: 6, padding: "6px 10px",
                            background: "rgba(12,12,12,0.97)", border: "1px solid var(--border-gold)",
                            borderRadius: 12,
                          }}
                          onClick={e => e.stopPropagation()}
                        >
                          {REACTIONS.map(e => (
                            <button
                              key={e}
                              onClick={() => toggleReaction(msg.id, e)}
                              style={{ background: "none", border: "none", cursor: "pointer", fontSize: 20, padding: "2px 4px", borderRadius: 6, transition: "transform 0.1s" }}
                              onMouseEnter={el => { (el.currentTarget as HTMLButtonElement).style.transform = "scale(1.3)"; }}
                              onMouseLeave={el => { (el.currentTarget as HTMLButtonElement).style.transform = "scale(1)"; }}
                            >
                              {e}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}

              {/* Typing indicator */}
              {otherIsTyping && (
                <div style={{ display: "flex", alignItems: "flex-end", gap: 8, marginTop: 4 }} className="fade-in">
                  <div className="bubble-recv" style={{ display: "flex", alignItems: "center", gap: 4, padding: "10px 16px" }}>
                    <TypingDots />
                  </div>
                </div>
              )}
              <div ref={bottomRef} />
            </div>
          )}
        </div>

        {/* Edit bar */}
        {editingMsg && (
          <div style={{ padding: "10px 14px", background: "rgba(201,168,76,0.06)", borderTop: "1px solid var(--border-gold)", flexShrink: 0 }}>
            <div style={{ fontSize: 11, color: "var(--gold)", marginBottom: 6, display: "flex", alignItems: "center", gap: 6 }}>
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7" />
                <path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z" />
              </svg>
              Editing message
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <input
                className="input-dark"
                style={{ flex: 1, padding: "9px 12px", fontSize: 13 }}
                value={editText}
                onChange={e => setEditText(e.target.value)}
                onKeyDown={e => { if (e.key === "Enter") saveEdit(); if (e.key === "Escape") { setEditingMsg(null); } }}
                autoFocus
              />
              <button className="btn-gold" style={{ width: "auto", padding: "9px 18px", borderRadius: 10, fontSize: 13 }} onClick={saveEdit}>
                Save
              </button>
              <button className="btn-ghost" style={{ padding: "9px 12px", borderRadius: 10, fontSize: 13 }} onClick={() => { setEditingMsg(null); }}>
                ✕
              </button>
            </div>
          </div>
        )}

        {/* Reply bar */}
        {replyTo && !editingMsg && (
          <div style={{
            padding: "8px 14px", background: "rgba(201,168,76,0.04)",
            borderTop: "1px solid rgba(201,168,76,0.12)", flexShrink: 0,
            display: "flex", alignItems: "center", gap: 10,
          }}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--gold)" strokeWidth="2">
              <path d="M9 14l-4-4 4-4M5 10h11a4 4 0 010 8h-1" />
            </svg>
            <div style={{ flex: 1, fontSize: 12, color: "var(--text-secondary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              {replyTo.text}
            </div>
            <button
              onClick={() => setReplyTo(null)}
              style={{ background: "none", border: "none", cursor: "pointer", color: "var(--text-secondary)", padding: 4 }}
            >
              ✕
            </button>
          </div>
        )}

        {/* Input bar */}
        <div style={{
          padding: "10px 14px", borderTop: "1px solid var(--border-subtle)",
          display: "flex", gap: 10, alignItems: "center", flexShrink: 0,
          background: "rgba(8,8,8,0.92)", backdropFilter: "blur(16px)",
        }}>
          <input
            ref={inputRef}
            className="input-dark"
            style={{ flex: 1, padding: "11px 16px" }}
            placeholder="Message…"
            value={text}
            onChange={handleInputChange}
            onKeyDown={handleKeyDown}
            autoComplete="off"
          />
          <button
            className="btn-gold"
            style={{
              width: 44, height: 44, padding: 0, borderRadius: 12, flexShrink: 0,
              display: "flex", alignItems: "center", justifyContent: "center",
              opacity: (!text.trim() || sending) ? 0.5 : 1,
            }}
            onClick={sendMessage}
            disabled={!text.trim() || sending}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
              <line x1="22" y1="2" x2="11" y2="13" />
              <polygon points="22 2 15 22 11 13 2 9 22 2" />
            </svg>
          </button>
        </div>
      </div>
    </LayoutSidebar>
  );
}

function ActionChip({
  icon, label, onClick, labelStyle,
}: {
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
  labelStyle?: React.CSSProperties;
}) {
  return (
    <button
      onClick={onClick}
      style={{
        display: "flex", alignItems: "center", gap: 5, background: "rgba(255,255,255,0.05)",
        border: "1px solid rgba(255,255,255,0.08)", borderRadius: 8,
        padding: "5px 10px", cursor: "pointer", fontSize: 12, color: "var(--text-secondary)",
        transition: "background 0.15s",
      }}
    >
      <span style={{ fontSize: 13, display: "flex", alignItems: "center" }}>{icon}</span>
      <span style={labelStyle}>{label}</span>
    </button>
  );
}
