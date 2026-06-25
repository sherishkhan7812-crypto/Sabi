import { useState, useEffect, useRef } from "react";
import { useParams, useLocation } from "wouter";
import {
  collection, query, orderBy, onSnapshot,
  serverTimestamp, doc, updateDoc, getDoc, deleteDoc,
  increment, writeBatch, Timestamp, setDoc
} from "firebase/firestore";
import { db } from "@/lib/firebase";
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
  createdAt: Timestamp | null;
  edited?: boolean;
  replyTo?: string;
  replyText?: string;
  reactions?: Record<string, string[]>;
  pinned?: boolean;
  savedBy?: string[];
}

const REACTIONS = ["❤️", "👍", "😂", "😮", "🔥", "👏"];

export default function Chat() {
  const { chatId } = useParams<{ chatId: string }>();
  const { user, userProfile } = useAuth();
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState("");
  const [other, setOther] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [replyTo, setReplyTo] = useState<Message | null>(null);
  const [editingMsg, setEditingMsg] = useState<Message | null>(null);
  const [editText, setEditText] = useState("");
  const [showReactions, setShowReactions] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [showSearch, setShowSearch] = useState(false);
  const [pinnedMsg, setPinnedMsg] = useState<Message | null>(null);
  const [, navigate] = useLocation();
  const { isOnline, lastSeen } = useUserPresence(other?.uid);
  const { otherIsTyping, setTyping, clearTyping } = useTypingIndicator(chatId, user?.uid, other?.uid);
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const fetchOther = async () => {
      if (!chatId || !user) return;
      const chatSnap = await getDoc(doc(db, "chats", chatId));
      if (!chatSnap.exists()) return;
      const members: string[] = chatSnap.data().members;
      const otherUid = members.find(m => m !== user.uid);
      if (!otherUid) return;
      const otherSnap = await getDoc(doc(db, "users", otherUid));
      setOther({ uid: otherUid, ...otherSnap.data() });
    };
    fetchOther();
  }, [chatId, user]);

  useEffect(() => {
    if (!chatId) return;
    const q = query(collection(db, "chats", chatId, "messages"), orderBy("createdAt", "asc"));
    const unsub = onSnapshot(q, snap => {
      const msgs: Message[] = snap.docs.map(d => ({ id: d.id, ...d.data() } as Message));
      setMessages(msgs);
      setPinnedMsg(msgs.findLast(m => m.pinned) || null);
      setLoading(false);
      setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: "smooth" }), 50);
    });
    // Clear unread
    if (user) {
      const chatRef = doc(db, "chats", chatId);
      updateDoc(chatRef, { [`unread_${user.uid}`]: 0 }).catch(() => {});
    }
    return unsub;
  }, [chatId, user]);

  const sendMessage = async () => {
    if (!text.trim() || !user || !chatId) return;
    const msgData: any = {
      text: text.trim(),
      senderId: user.uid,
      createdAt: serverTimestamp(),
      edited: false,
    };
    if (replyTo) {
      msgData.replyTo = replyTo.id;
      msgData.replyText = replyTo.text.slice(0, 80);
    }
    setText("");
    setReplyTo(null);
    clearTyping();
    const batch = writeBatch(db);
    const msgRef = doc(collection(db, "chats", chatId, "messages"));
    batch.set(msgRef, msgData);
    const chatRef = doc(db, "chats", chatId);
    const unreadKey = `unread_${other?.uid}`;
    batch.update(chatRef, {
      lastMessage: msgData.text,
      lastAt: serverTimestamp(),
      [unreadKey]: increment(1),
    });
    await batch.commit();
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
    await deleteDoc(doc(db, "chats", chatId, "messages", msgId));
  };

  const editMessage = async () => {
    if (!editingMsg || !chatId || !editText.trim()) return;
    await updateDoc(doc(db, "chats", chatId, "messages", editingMsg.id), { text: editText.trim(), edited: true });
    setEditingMsg(null); setEditText("");
  };

  const toggleReaction = async (msgId: string, emoji: string) => {
    if (!user || !chatId) return;
    const msgRef = doc(db, "chats", chatId, "messages", msgId);
    const msgSnap = await getDoc(msgRef);
    const current = msgSnap.data()?.reactions || {};
    const uids: string[] = current[emoji] || [];
    const idx = uids.indexOf(user.uid);
    if (idx >= 0) uids.splice(idx, 1); else uids.push(user.uid);
    await updateDoc(msgRef, { [`reactions.${emoji}`]: uids });
    setShowReactions(null);
  };

  const pinMessage = async (msgId: string, currentPinned: boolean) => {
    if (!chatId) return;
    if (pinnedMsg && pinnedMsg.id !== msgId) {
      await updateDoc(doc(db, "chats", chatId, "messages", pinnedMsg.id), { pinned: false });
    }
    await updateDoc(doc(db, "chats", chatId, "messages", msgId), { pinned: !currentPinned });
  };

  const saveMessage = async (msg: Message) => {
    if (!user || !chatId) return;
    await setDoc(doc(db, "users", user.uid, "saved", msg.id), {
      text: msg.text,
      from: other?.displayName || "Unknown",
      savedAt: serverTimestamp(),
    });
  };

  const formatTime = (ts: Timestamp | null) => {
    if (!ts) return "";
    return ts.toDate().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  };

  const filtered = showSearch && searchQuery
    ? messages.filter(m => m.text.toLowerCase().includes(searchQuery.toLowerCase()))
    : messages;

  if (!chatId) return null;

  return (
    <LayoutSidebar>
      <div style={{ display: "flex", flexDirection: "column", height: "100%", position: "relative" }}>
        {/* Header */}
        <div style={{
          display: "flex", alignItems: "center", gap: 12, padding: "14px 16px",
          borderBottom: "1px solid var(--border-subtle)", flexShrink: 0,
          background: "rgba(8,8,8,0.8)", backdropFilter: "blur(12px)"
        }}>
          <button onClick={() => navigate("/")} style={{ background: "none", border: "none", cursor: "pointer", color: "var(--text-secondary)", display: "flex", alignItems: "center" }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M19 12H5M12 5l-7 7 7 7" /></svg>
          </button>
          {other && <Avatar src={other.avatar} name={other.displayName} size={38} />}
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontWeight: 600, fontSize: 15, color: "var(--text-primary)" }}>{other?.displayName}</div>
            {otherIsTyping ? (
              <span style={{ fontSize: 11, color: "var(--gold)", display: "flex", alignItems: "center", gap: 5 }}>
                <TypingDots /> typing…
              </span>
            ) : (
              <OnlineBadge isOnline={isOnline} lastSeen={lastSeen} />
            )}
          </div>
          <button
            onClick={() => setShowSearch(s => !s)}
            style={{ background: "none", border: "none", cursor: "pointer", color: showSearch ? "var(--gold)" : "var(--text-secondary)", padding: 6 }}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="8" /><path d="m21 21-4.35-4.35" /></svg>
          </button>
        </div>

        {/* Search bar */}
        {showSearch && (
          <div style={{ padding: "8px 16px", borderBottom: "1px solid var(--border-subtle)", flexShrink: 0 }}>
            <input
              className="input-dark"
              placeholder="Search messages…"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              autoFocus
              style={{ padding: "8px 14px", fontSize: 13 }}
            />
          </div>
        )}

        {/* Pinned message */}
        {pinnedMsg && !showSearch && (
          <div style={{
            padding: "8px 16px", borderBottom: "1px solid rgba(201,168,76,0.15)",
            background: "rgba(201,168,76,0.04)", flexShrink: 0,
            display: "flex", alignItems: "center", gap: 10
          }}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--gold)" strokeWidth="2"><line x1="12" y1="17" x2="12" y2="22" /><path d="M5 17H19V13L17 11V6H7V11L5 13V17Z" /></svg>
            <span style={{ fontSize: 12, color: "var(--text-secondary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              <span style={{ color: "var(--gold)", marginRight: 4 }}>Pinned:</span>{pinnedMsg.text}
            </span>
          </div>
        )}

        {/* Messages */}
        <div style={{ flex: 1, overflowY: "auto", padding: "16px" }}>
          {loading ? (
            <div className="flex justify-center mt-8">
              <div style={{ width: 24, height: 24, border: "2px solid rgba(201,168,76,0.15)", borderTop: "2px solid #c9a84c", borderRadius: "50%", animation: "spin 0.8s linear infinite" }} />
              <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              {filtered.map(msg => {
                const isMine = msg.senderId === user?.uid;
                const reactions = msg.reactions || {};
                return (
                  <div
                    key={msg.id}
                    style={{ display: "flex", flexDirection: "column", alignItems: isMine ? "flex-end" : "flex-start" }}
                    className="fade-in"
                  >
                    {msg.replyText && (
                      <div style={{
                        fontSize: 11, color: "var(--text-secondary)",
                        background: "rgba(255,255,255,0.04)", borderLeft: "2px solid var(--gold)",
                        padding: "4px 10px", borderRadius: "4px 8px 8px 4px",
                        marginBottom: 4, maxWidth: "70%"
                      }}>
                        {msg.replyText}
                      </div>
                    )}
                    <div style={{ position: "relative" }}>
                      <div
                        className={isMine ? "bubble-sent" : "bubble-recv"}
                        onDoubleClick={() => setShowReactions(showReactions === msg.id ? null : msg.id)}
                        style={{ cursor: "pointer" }}
                      >
                        <span style={{ fontSize: 14, lineHeight: 1.5 }}>{msg.text}</span>
                        <div style={{ fontSize: 10, marginTop: 4, opacity: 0.6, textAlign: "right" }}>
                          {formatTime(msg.createdAt)} {msg.edited && "· edited"}
                        </div>
                      </div>

                      {/* Context menu on hover */}
                      <div
                        className="msg-menu"
                        style={{
                          position: "absolute",
                          top: 0,
                          [isMine ? "left" : "right"]: "calc(100% + 6px)",
                          display: "flex", flexDirection: "column", gap: 4,
                          opacity: 0, pointerEvents: "none",
                          transition: "opacity 0.15s"
                        }}
                      >
                        <MsgAction icon="↩" label="Reply" onClick={() => { setReplyTo(msg); inputRef.current?.focus(); }} />
                        <MsgAction icon="📌" label="Pin" onClick={() => pinMessage(msg.id, !!msg.pinned)} />
                        <MsgAction icon="🔖" label="Save" onClick={() => saveMessage(msg)} />
                        {isMine && <MsgAction icon="✏" label="Edit" onClick={() => { setEditingMsg(msg); setEditText(msg.text); }} />}
                        {isMine && <MsgAction icon="🗑" label="Delete" onClick={() => deleteMessage(msg.id)} />}
                      </div>
                    </div>

                    {/* Reactions */}
                    {Object.entries(reactions).filter(([, uids]) => uids.length > 0).map(([emoji, uids]) => (
                      <button
                        key={emoji}
                        onClick={() => toggleReaction(msg.id, emoji)}
                        style={{
                          background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)",
                          borderRadius: 999, padding: "2px 8px", fontSize: 12, cursor: "pointer",
                          marginTop: 3, display: "flex", alignItems: "center", gap: 4
                        }}
                      >
                        {emoji} <span style={{ color: "var(--text-secondary)", fontSize: 11 }}>{uids.length}</span>
                      </button>
                    ))}

                    {/* Reaction picker */}
                    {showReactions === msg.id && (
                      <div style={{
                        display: "flex", gap: 6, marginTop: 6,
                        background: "rgba(15,15,15,0.95)", border: "1px solid var(--border-gold)",
                        borderRadius: 12, padding: "6px 10px"
                      }}>
                        {REACTIONS.map(e => (
                          <button key={e} onClick={() => toggleReaction(msg.id, e)} style={{ background: "none", border: "none", cursor: "pointer", fontSize: 18, padding: "2px 4px", borderRadius: 6 }}>
                            {e}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
              {/* Typing bubble */}
              {otherIsTyping && (
                <div style={{ display: "flex", alignItems: "flex-end", gap: 8 }} className="fade-in">
                  <div
                    className="bubble-recv"
                    style={{ display: "flex", alignItems: "center", gap: 4, padding: "10px 16px", borderRadius: "18px 18px 18px 4px" }}
                  >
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
          <div style={{ padding: "8px 16px", background: "rgba(201,168,76,0.06)", borderTop: "1px solid var(--border-gold)", flexShrink: 0 }}>
            <div style={{ fontSize: 11, color: "var(--gold)", marginBottom: 6 }}>Editing message</div>
            <div style={{ display: "flex", gap: 8 }}>
              <input
                className="input-dark"
                style={{ flex: 1, padding: "8px 12px", fontSize: 13 }}
                value={editText}
                onChange={e => setEditText(e.target.value)}
                onKeyDown={e => { if (e.key === "Enter") editMessage(); if (e.key === "Escape") { setEditingMsg(null); } }}
                autoFocus
              />
              <button className="btn-gold" style={{ width: "auto", padding: "8px 16px", borderRadius: 10 }} onClick={editMessage}>Save</button>
              <button className="btn-ghost" style={{ padding: "8px 14px", borderRadius: 10 }} onClick={() => setEditingMsg(null)}>✕</button>
            </div>
          </div>
        )}

        {/* Reply bar */}
        {replyTo && !editingMsg && (
          <div style={{ padding: "8px 16px", background: "rgba(201,168,76,0.04)", borderTop: "1px solid rgba(201,168,76,0.12)", flexShrink: 0, display: "flex", alignItems: "center", gap: 10 }}>
            <div style={{ flex: 1, fontSize: 12, color: "var(--text-secondary)", borderLeft: "2px solid var(--gold)", paddingLeft: 8, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              {replyTo.text}
            </div>
            <button onClick={() => setReplyTo(null)} style={{ background: "none", border: "none", cursor: "pointer", color: "var(--text-secondary)" }}>✕</button>
          </div>
        )}

        {/* Input */}
        <div style={{
          padding: "12px 16px",
          borderTop: "1px solid var(--border-subtle)",
          display: "flex", gap: 10, alignItems: "center", flexShrink: 0,
          background: "rgba(8,8,8,0.9)", backdropFilter: "blur(12px)"
        }}>
          <input
            ref={inputRef}
            className="input-dark"
            style={{ flex: 1 }}
            placeholder="Message…"
            value={text}
            onChange={handleInputChange}
            onKeyDown={handleKeyDown}
          />
          <button
            className="btn-gold"
            style={{ width: "auto", padding: "10px 16px", borderRadius: 12, flexShrink: 0, display: "flex", alignItems: "center", gap: 6 }}
            onClick={sendMessage}
            disabled={!text.trim()}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="22" y1="2" x2="11" y2="13" /><polygon points="22 2 15 22 11 13 2 9 22 2" /></svg>
          </button>
        </div>
      </div>

      <style>{`
        @keyframes spin{to{transform:rotate(360deg)}}
        div:hover > .msg-menu { opacity: 1 !important; pointer-events: all !important; }
      `}</style>
    </LayoutSidebar>
  );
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
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          style={{
            display: "inline-block",
            width: 6,
            height: 6,
            borderRadius: "50%",
            background: "var(--text-secondary)",
            animation: "typingBounce 1.2s ease-in-out infinite",
            animationDelay: `${i * 0.2}s`,
          }}
        />
      ))}
    </>
  );
}

function MsgAction({ icon, label, onClick }: { icon: string; label: string; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      title={label}
      style={{
        background: "rgba(15,15,15,0.95)", border: "1px solid var(--border-gold)",
        borderRadius: 8, width: 30, height: 30, cursor: "pointer",
        display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13
      }}
    >
      {icon}
    </button>
  );
}
