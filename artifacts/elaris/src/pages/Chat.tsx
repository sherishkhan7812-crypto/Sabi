import { useState, useEffect, useRef, useCallback } from "react";
import { useParams, useLocation } from "wouter";
import { collection, query, orderBy, onSnapshot, doc } from "firebase/firestore";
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
  type?: string;
  action?: string;
  game?: string;
  prompt?: string;
}

const REACTIONS = ["❤️", "👍", "😂", "😮", "🔥", "👏"];
const MOODS = ["😊", "🥰", "😔", "😴", "😡", "🤗", "🥺", "🎉"];

function formatTime(ts: any): string {
  if (!ts) return "";
  const d = ts.toDate ? ts.toDate() : new Date(ts as string);
  if (isNaN(d.getTime())) return "";
  return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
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

export default function Chat() {
  const { chatId } = useParams<{ chatId: string }>();
  const { user, userProfile } = useAuth();
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState("");
  const [other, setOther] = useState<any>(null);
  const [chatMeta, setChatMeta] = useState<any>(null);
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
  
  // New menus and panels
  const [showMoodMenu, setShowMoodMenu] = useState(false);
  const [showNotes, setShowNotes] = useState(false);
  const [showPlusMenu, setShowPlusMenu] = useState(false);
  const [showLoveMenu, setShowLoveMenu] = useState(false);
  const [showGamesMenu, setShowGamesMenu] = useState(false);

  // Notes state
  const [myNote, setMyNote] = useState("");
  const [theirNote, setTheirNote] = useState("");
  const [savingNote, setSavingNote] = useState(false);
  const noteRenderedRef = useRef(false);

  const [, navigate] = useLocation();
  const otherUnreadRef = useRef(0);
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const { isOnline, lastSeen } = useUserPresence(other?.uid);
  const { otherIsTyping, setTyping, clearTyping } = useTypingIndicator(chatId, user?.uid, other?.uid);

  // Real-time listener for chat metadata + other profile fetch
  useEffect(() => {
    if (!chatId || !user) return;
    const unsub = onSnapshot(doc(db, "chats", chatId), async snap => {
      if (!snap.exists()) return;
      const data = snap.data();
      setChatMeta(data);
      
      const members = data.members as string[];
      const otherUid = members.find(m => m !== user.uid);
      if (otherUid && !other) {
        const userData = await restGetDoc("users", otherUid).catch(() => null);
        if (userData) setOther({ uid: otherUid, ...userData });
      }
      otherUnreadRef.current = (data[`unread_${otherUid}`] as number) || 0;
    });
    return unsub;
  }, [chatId, user, other]);

  // Real-time messages listener
  useEffect(() => {
    if (!chatId || !user) return;
    const q = query(collection(db, "chats", chatId, "messages"), orderBy("createdAt", "asc"));
    const unsub = onSnapshot(q, snap => {
      const msgs: Message[] = snap.docs.map(d => ({ id: d.id, ...d.data() } as Message));
      setMessages(msgs);
      setPinnedMsg(msgs.filter(m => m.pinned).at(-1) ?? null);
      setLoading(false);
      setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: "smooth" }), 60);
    }, () => setLoading(false));

    restUpdateDoc("chats", chatId, { [`unread_${user.uid}`]: 0 }).catch(() => {});
    return unsub;
  }, [chatId, user]);

  // Real-time notes listeners
  useEffect(() => {
    if (!chatId || !user || !other?.uid) return;
    
    const myNoteId = `${user.uid}_for_${other.uid}`;
    const theirNoteId = `${other.uid}_for_${user.uid}`;
    
    const unsubMy = onSnapshot(doc(db, `chats/${chatId}/notes`, myNoteId), snap => {
      if (snap.exists()) setMyNote(snap.data().text || "");
    });
    const unsubTheir = onSnapshot(doc(db, `chats/${chatId}/notes`, theirNoteId), snap => {
      if (snap.exists()) setTheirNote(snap.data().text || "");
    });
    return () => { unsubMy(); unsubTheir(); };
  }, [chatId, user, other?.uid]);

  const sendRawMessage = async (msgData: Record<string, unknown>) => {
    if (!user || !chatId) return;
    const now = new Date().toISOString();
    try {
      await restAddDoc(`chats/${chatId}/messages`, {
        ...msgData,
        senderId: user.uid,
        createdAt: now,
        edited: false,
      });
      const newUnread = otherUnreadRef.current + 1;
      otherUnreadRef.current = newUnread;
      
      const snippet = typeof msgData.text === "string" ? msgData.text.slice(0, 50) : "Attachment";
      await restUpdateDoc("chats", chatId, {
        lastMessage: snippet,
        lastAt: now,
        ...(other?.uid ? { [`unread_${other.uid}`]: newUnread } : {}),
      });
    } catch (err) {
      console.error("[Elaris] sendMessage error:", err);
    }
  };

  const sendMessage = async () => {
    if (!text.trim() || !user || !chatId || sending) return;
    const trimmed = text.trim();
    setSending(true);
    setText("");
    setReplyTo(null);
    clearTyping();
    try {
      const msgData: any = { text: trimmed };
      if (replyTo) {
        msgData.replyTo = replyTo.id;
        msgData.replyText = replyTo.text.slice(0, 80);
      }
      await sendRawMessage(msgData);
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

  const saveSavedMessage = async (msg: Message) => {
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

  const setMood = async (mood: string) => {
    if (!chatId || !user) return;
    try {
      await restUpdateDoc("chats", chatId, { [`mood_${user.uid}`]: mood });
    } catch (err) {
      console.error(err);
    }
  };

  const saveNote = async () => {
    if (!chatId || !user || !other?.uid) return;
    setSavingNote(true);
    try {
      const noteId = `${user.uid}_for_${other.uid}`;
      await restSetDoc(`chats/${chatId}/notes`, noteId, {
        text: myNote.trim(),
        writerUid: user.uid,
        forUid: other.uid,
        updatedAt: new Date().toISOString()
      });
      if (!noteRenderedRef.current) {
        await sendRawMessage({ type: "noteUpdate", text: "✨ Note updated" });
        noteRenderedRef.current = true;
      }
    } catch (err) {
      console.error(err);
    } finally {
      setSavingNote(false);
    }
  };

  // Special Actions
  const sendSpecial = async (type: string, text: string, extra: any = {}) => {
    setShowPlusMenu(false);
    setShowLoveMenu(false);
    setShowGamesMenu(false);
    await sendRawMessage({ type, text, ...extra });
  };

  const TRUTH_PROMPTS = ["What is your biggest fear?", "What is a secret you've never told anyone?", "What is the most embarrassing thing you've ever done?"];
  const DARE_PROMPTS = ["Send a voice note singing a song", "Send a funny selfie right now", "Do 10 pushups and send a video"];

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
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M19 12H5M12 5l-7 7 7 7" /></svg>
          </button>
          
          {/* Their Mood & Avatar */}
          <div style={{ position: "relative" }}>
            {chatMeta && chatMeta[`mood_${other?.uid}`] && (
              <span style={{ position: "absolute", top: -6, right: -6, fontSize: 16, zIndex: 10 }}>{chatMeta[`mood_${other?.uid}`]}</span>
            )}
            {other && <Avatar src={other.avatar} name={other.displayName} size={36} />}
          </div>

          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontWeight: 600, fontSize: 15, color: "var(--text-primary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              {other?.displayName || "…"}
            </div>
            {otherIsTyping ? (
              <span style={{ fontSize: 11, color: "var(--gold)", display: "flex", alignItems: "center", gap: 5 }}>
                <TypingDots /> <span>typing…</span>
              </span>
            ) : (
              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <OnlineBadge isOnline={isOnline} lastSeen={lastSeen} />
                {other?.status && (
                  <span style={{ fontSize: 11, color: "var(--text-secondary)", borderLeft: "1px solid var(--border-subtle)", paddingLeft: 6, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {other.status} {other.statusText}
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Action Icons */}
          <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
            <button
              onClick={() => { setShowSearch(s => !s); setSearchQuery(""); setShowNotes(false); }}
              style={{ background: "none", border: "none", cursor: "pointer", padding: 6, borderRadius: 8, color: showSearch ? "var(--gold)" : "var(--text-secondary)" }}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="8" /><path d="m21 21-4.35-4.35" /></svg>
            </button>
            <button
              onClick={() => { setShowNotes(s => !s); setShowSearch(false); noteRenderedRef.current = false; }}
              style={{ background: "none", border: "none", cursor: "pointer", padding: 6, borderRadius: 8, color: showNotes ? "var(--gold)" : "var(--text-secondary)" }}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" /><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
              </svg>
            </button>
            <div style={{ position: "relative" }}>
              <button
                onClick={() => setShowMoodMenu(!showMoodMenu)}
                style={{ background: "none", border: "none", cursor: "pointer", padding: 6, fontSize: 18, filter: "grayscale(0.2)" }}
                title="Your mood"
              >
                {chatMeta?.[`mood_${user?.uid}`] || "🤍"}
              </button>
              {showMoodMenu && (
                <div style={{ position: "absolute", top: "100%", right: 0, background: "rgba(12,12,12,0.97)", border: "1px solid var(--border-gold)", borderRadius: 12, padding: "8px", display: "flex", gap: 6, zIndex: 50, marginTop: 8, boxShadow: "0 4px 24px rgba(0,0,0,0.4)" }}>
                  {MOODS.map(m => (
                    <button key={m} onClick={() => { setMood(m); setShowMoodMenu(false); }} style={{ background: "none", border: "none", fontSize: 20, cursor: "pointer", padding: 4, transition: "transform 0.1s" }} onMouseEnter={e => (e.currentTarget.style.transform = "scale(1.2)")} onMouseLeave={e => (e.currentTarget.style.transform = "scale(1)")}>{m}</button>
                  ))}
                  <button onClick={() => { setMood(""); setShowMoodMenu(false); }} style={{ background: "none", border: "none", fontSize: 12, cursor: "pointer", padding: 4, color: "var(--text-secondary)" }}>✕</button>
                </div>
              )}
            </div>
          </div>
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
          </div>
        )}

        {/* Notes Panel */}
        {showNotes && (
          <div style={{ padding: "16px", borderBottom: "1px solid var(--border-gold)", background: "rgba(201,168,76,0.04)", flexShrink: 0 }}>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 12 }}>
              <h3 style={{ fontSize: 14, color: "var(--gold)", fontWeight: 600 }}>Personal Notes</h3>
              <button onClick={() => setShowNotes(false)} style={{ background: "none", border: "none", color: "var(--text-secondary)", cursor: "pointer" }}>✕</button>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              <div>
                <label style={{ fontSize: 11, color: "var(--text-secondary)", textTransform: "uppercase", fontWeight: 600 }}>My Note for {other?.displayName}</label>
                <textarea
                  className="input-dark"
                  style={{ marginTop: 6, resize: "vertical", minHeight: 80, fontSize: 13 }}
                  value={myNote}
                  onChange={e => setMyNote(e.target.value)}
                  placeholder="Write a private note..."
                />
                <button onClick={saveNote} disabled={savingNote} className="btn-gold" style={{ marginTop: 8, padding: "6px 12px", fontSize: 12 }}>
                  {savingNote ? "Saving..." : "Save Note"}
                </button>
              </div>
              <div>
                <label style={{ fontSize: 11, color: "var(--text-secondary)", textTransform: "uppercase", fontWeight: 600 }}>{other?.displayName}'s Note</label>
                <div className="glass" style={{ marginTop: 6, minHeight: 80, padding: 12, fontSize: 13, borderRadius: 12, color: "var(--text-secondary)", whiteSpace: "pre-wrap" }}>
                  {theirNote || "No note written yet."}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Pinned message */}
        {pinnedMsg && !showSearch && !showNotes && (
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
          onClick={() => { setActiveMenu(null); setShowReactionPicker(null); setShowPlusMenu(false); setShowLoveMenu(false); setShowGamesMenu(false); }}
        >
          {loading ? (
            <div style={{ display: "flex", justifyContent: "center", marginTop: 32 }}>
              <div style={{ width: 24, height: 24, border: "2px solid rgba(201,168,76,0.15)", borderTop: "2px solid #c9a84c", borderRadius: "50%", animation: "spin 0.8s linear infinite" }} />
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

                // Special Rendering for Custom Types
                if (msg.type === "noteUpdate") {
                  return (
                    <div key={msg.id} style={{ display: "flex", justifyContent: "center", margin: "16px 0" }}>
                      <div className="glass-gold" style={{ padding: "10px 16px", borderRadius: 20, fontSize: 13, color: "var(--gold)", cursor: "pointer", display: "flex", alignItems: "center", gap: 8 }} onClick={() => setShowNotes(true)}>
                        ✨ Your note has been updated. <span style={{ opacity: 0.7 }}>View Note →</span>
                      </div>
                    </div>
                  );
                }
                
                if (msg.type === "morning" || msg.type === "night") {
                  return (
                    <div key={msg.id} style={{ display: "flex", justifyContent: "center", margin: "16px 0" }}>
                      <div style={{ padding: "16px 24px", borderRadius: 24, fontSize: 14, textAlign: "center", background: msg.type === "morning" ? "linear-gradient(135deg, rgba(250,214,165,0.1), rgba(201,168,76,0.05))" : "linear-gradient(135deg, rgba(160,120,48,0.1), rgba(8,8,8,0.4))", border: `1px solid ${msg.type === "morning" ? "rgba(250,214,165,0.2)" : "rgba(201,168,76,0.1)"}`, color: "var(--text-primary)" }}>
                        <div style={{ fontSize: 32, marginBottom: 8 }}>{msg.type === "morning" ? "☀️" : "🌙"}</div>
                        {msg.text}
                      </div>
                    </div>
                  );
                }

                if (msg.type === "loveAction") {
                  return (
                    <div key={msg.id} style={{ display: "flex", justifyContent: "center", margin: "16px 0" }}>
                      <div className="glass" style={{ padding: "16px 24px", borderRadius: 24, fontSize: 14, textAlign: "center", borderColor: "var(--border-gold)", color: "var(--text-primary)" }}>
                        <div style={{ fontSize: 36, marginBottom: 8, animation: "pulseBig 2s infinite ease-in-out" }}>
                          {msg.action === "hug" ? "🤗" : msg.action === "kiss" ? "😘" : msg.action === "hands" ? "🫶" : msg.action === "rose" ? "🌹" : "☕"}
                        </div>
                        {msg.text}
                      </div>
                    </div>
                  );
                }

                if (msg.type === "game") {
                  return (
                    <div key={msg.id} style={{ display: "flex", justifyContent: "center", margin: "16px 0", width: "100%" }}>
                      <div className="glass-gold" style={{ padding: "20px", borderRadius: 20, width: "100%", maxWidth: 300, textAlign: "center" }}>
                        <div style={{ fontSize: 12, color: "var(--gold)", textTransform: "uppercase", fontWeight: 600, letterSpacing: "0.05em", marginBottom: 12 }}>
                          {msg.game?.replace(/_/g, " ")}
                        </div>
                        <div style={{ fontSize: 16, color: "var(--text-primary)", fontWeight: 500, marginBottom: 16 }}>{msg.prompt || msg.text}</div>
                        {msg.game === "truth_or_dare" && (
                          <div style={{ display: "flex", gap: 8, justifyContent: "center" }}>
                            <button className="btn-ghost" style={{ padding: "6px 16px", borderRadius: 12 }} onClick={() => sendSpecial("game", `Truth: ${TRUTH_PROMPTS[Math.floor(Math.random()*TRUTH_PROMPTS.length)]}`, { game: "truth_or_dare" })}>Truth</button>
                            <button className="btn-gold" style={{ padding: "6px 16px", borderRadius: 12, width: "auto" }} onClick={() => sendSpecial("game", `Dare: ${DARE_PROMPTS[Math.floor(Math.random()*DARE_PROMPTS.length)]}`, { game: "truth_or_dare" })}>Dare</button>
                          </div>
                        )}
                        {msg.game === "would_you_rather" && (
                          <div style={{ display: "flex", gap: 8, justifyContent: "center" }}>
                            <button className="btn-ghost" style={{ padding: "6px 16px", borderRadius: 12 }} onClick={() => toggleReaction(msg.id, "A")}>A ({reactions["A"]?.length || 0})</button>
                            <button className="btn-ghost" style={{ padding: "6px 16px", borderRadius: 12 }} onClick={() => toggleReaction(msg.id, "B")}>B ({reactions["B"]?.length || 0})</button>
                          </div>
                        )}
                        {msg.game === "never_have_i_ever" && (
                          <div style={{ display: "flex", gap: 8, justifyContent: "center" }}>
                            <button className="btn-ghost" style={{ padding: "6px 16px", borderRadius: 12 }} onClick={() => toggleReaction(msg.id, "🙋")}>I Have ({reactions["🙋"]?.length || 0})</button>
                            <button className="btn-ghost" style={{ padding: "6px 16px", borderRadius: 12 }} onClick={() => toggleReaction(msg.id, "🙅")}>Never ({reactions["🙅"]?.length || 0})</button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                }

                // Standard message
                return (
                  <div
                    key={msg.id}
                    style={{ display: "flex", flexDirection: "column", alignItems: isMine ? "flex-end" : "flex-start", marginTop: showSender && idx > 0 ? 8 : 0 }}
                    className="fade-in"
                  >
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

                    <div style={{ display: "flex", alignItems: "flex-end", gap: 6, maxWidth: "78%" }}>
                      {!isMine && showSender && (
                        <Avatar src={other?.avatar} name={other?.displayName || "?"} size={26} />
                      )}
                      {!isMine && !showSender && <div style={{ width: 26 }} />}

                      {isMine && (
                        <button
                          onClick={e => { e.stopPropagation(); setActiveMenu(activeMenu === msg.id ? null : msg.id); setShowReactionPicker(null); }}
                          style={{ background: "none", border: "none", cursor: "pointer", color: "var(--text-secondary)", padding: "4px 2px", opacity: activeMenu === msg.id ? 1 : 0.4, flexShrink: 0 }}
                        >
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5" r="2" /><circle cx="12" cy="12" r="2" /><circle cx="12" cy="19" r="2" /></svg>
                        </button>
                      )}

                      <div className={isMine ? "bubble-sent" : "bubble-recv"} style={{ position: "relative" }}>
                        {msg.pinned && (
                          <span style={{ fontSize: 9, marginBottom: 2, display: "block", opacity: 0.6 }}>📌</span>
                        )}
                        <span style={{ fontSize: 14, lineHeight: 1.55 }}>{msg.text}</span>
                        <div style={{ fontSize: 10, marginTop: 3, opacity: 0.55, textAlign: "right", display: "flex", alignItems: "center", justifyContent: "flex-end", gap: 4 }}>
                          {msg.edited && <span>edited</span>}
                          <span>{formatTime(msg.createdAt)}</span>
                          {isMine && (
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                              <polyline points="20 6 9 17 4 12" />
                            </svg>
                          )}
                        </div>
                      </div>

                      {!isMine && (
                        <button
                          onClick={e => { e.stopPropagation(); setActiveMenu(activeMenu === msg.id ? null : msg.id); setShowReactionPicker(null); }}
                          style={{ background: "none", border: "none", cursor: "pointer", color: "var(--text-secondary)", padding: "4px 2px", opacity: activeMenu === msg.id ? 1 : 0.4, flexShrink: 0 }}
                        >
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5" r="2" /><circle cx="12" cy="12" r="2" /><circle cx="12" cy="19" r="2" /></svg>
                        </button>
                      )}
                    </div>

                    {/* Reactions */}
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

                    {saveFeedback === msg.id && (
                      <p style={{ fontSize: 10, color: "var(--gold)", marginTop: 2 }}>Saved ✓</p>
                    )}

                    {/* Context Menu */}
                    {activeMenu === msg.id && (
                      <div
                        style={{
                          display: "flex", gap: 6, marginTop: 6, padding: "6px 8px",
                          background: "rgba(12,12,12,0.97)", border: "1px solid var(--border-gold)",
                          borderRadius: 12, flexWrap: "wrap", zIndex: 10
                        }}
                        onClick={e => e.stopPropagation()}
                      >
                        <ActionChip icon="↩" label="Reply" onClick={() => startReply(msg)} />
                        <ActionChip icon={<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="12" y1="17" x2="12" y2="22" /><path d="M5 17H19V13L17 11V6H7V11L5 13V17Z" /></svg>} label={msg.pinned ? "Unpin" : "Pin"} onClick={() => pinMessage(msg)} />
                        <ActionChip icon={<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M19 21l-7-5-7 5V5a2 2 0 012-2h10a2 2 0 012 2z" /></svg>} label="Save" onClick={() => saveSavedMessage(msg)} />
                        <ActionChip icon="😊" label="React" onClick={() => { setShowReactionPicker(showReactionPicker === msg.id ? null : msg.id); setActiveMenu(null); }} />
                        {isMine && (
                          <ActionChip icon={<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7" /><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z" /></svg>} label="Edit" onClick={() => { setEditingMsg(msg); setEditText(msg.text); setActiveMenu(null); }} />
                        )}
                        {isMine && (
                          <ActionChip icon={<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#f87171" strokeWidth="2"><polyline points="3 6 5 6 21 6" /><path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6" /></svg>} label="Unsend" labelStyle={{ color: "#f87171" }} onClick={() => deleteMessage(msg.id)} />
                        )}
                      </div>
                    )}

                    {/* Reaction Picker */}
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
                );
              })}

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
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7" /><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z" /></svg>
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
              <button className="btn-gold" style={{ width: "auto", padding: "9px 18px", borderRadius: 10, fontSize: 13 }} onClick={saveEdit}>Save</button>
              <button className="btn-ghost" style={{ padding: "9px 12px", borderRadius: 10, fontSize: 13 }} onClick={() => { setEditingMsg(null); }}>✕</button>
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
          background: "rgba(8,8,8,0.92)", backdropFilter: "blur(16px)", position: "relative"
        }}>
          {/* Plus Menu Button */}
          <div style={{ position: "relative" }}>
            <button
              onClick={() => setShowPlusMenu(!showPlusMenu)}
              style={{ background: "none", border: "none", cursor: "pointer", padding: 6, borderRadius: 8, color: showPlusMenu ? "var(--gold)" : "var(--text-secondary)", flexShrink: 0 }}
            >
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>
            </button>
            {showPlusMenu && (
              <div style={{ position: "absolute", bottom: "100%", left: 0, marginBottom: 12, background: "rgba(12,12,12,0.97)", border: "1px solid var(--border-gold)", borderRadius: 16, padding: "8px", display: "flex", flexDirection: "column", gap: 4, zIndex: 100, minWidth: 200, boxShadow: "0 8px 32px rgba(0,0,0,0.5)" }}>
                <button onClick={() => sendSpecial("morning", `☀️ ${userProfile?.displayName} wishes you a wonderful morning!`)} style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 12px", background: "none", border: "none", cursor: "pointer", color: "var(--text-primary)", fontSize: 14, textAlign: "left", borderRadius: 8 }} onMouseEnter={e => e.currentTarget.style.background = "rgba(255,255,255,0.05)"} onMouseLeave={e => e.currentTarget.style.background = "none"}>
                  <span style={{ fontSize: 18 }}>☀️</span> Good Morning
                </button>
                <button onClick={() => sendSpecial("night", `🌙 ${userProfile?.displayName} is going to sleep. Good night! 💕`)} style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 12px", background: "none", border: "none", cursor: "pointer", color: "var(--text-primary)", fontSize: 14, textAlign: "left", borderRadius: 8 }} onMouseEnter={e => e.currentTarget.style.background = "rgba(255,255,255,0.05)"} onMouseLeave={e => e.currentTarget.style.background = "none"}>
                  <span style={{ fontSize: 18 }}>🌙</span> Good Night
                </button>
                <div style={{ height: 1, background: "var(--border-subtle)", margin: "4px 0" }} />
                <button onClick={() => { setShowPlusMenu(false); setShowLoveMenu(true); }} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "10px 12px", background: "none", border: "none", cursor: "pointer", color: "var(--text-primary)", fontSize: 14, textAlign: "left", borderRadius: 8 }} onMouseEnter={e => e.currentTarget.style.background = "rgba(255,255,255,0.05)"} onMouseLeave={e => e.currentTarget.style.background = "none"}>
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}><span style={{ fontSize: 18 }}>❤️</span> Send Love</div>
                  <span style={{ fontSize: 12, opacity: 0.5 }}>▶</span>
                </button>
                <button onClick={() => { setShowPlusMenu(false); setShowGamesMenu(true); }} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "10px 12px", background: "none", border: "none", cursor: "pointer", color: "var(--text-primary)", fontSize: 14, textAlign: "left", borderRadius: 8 }} onMouseEnter={e => e.currentTarget.style.background = "rgba(255,255,255,0.05)"} onMouseLeave={e => e.currentTarget.style.background = "none"}>
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}><span style={{ fontSize: 18 }}>🎲</span> Games</div>
                  <span style={{ fontSize: 12, opacity: 0.5 }}>▶</span>
                </button>
              </div>
            )}
            {/* Love Menu Sub-popover */}
            {showLoveMenu && (
              <div style={{ position: "absolute", bottom: "100%", left: 0, marginBottom: 12, background: "rgba(12,12,12,0.97)", border: "1px solid var(--border-gold)", borderRadius: 16, padding: "8px", display: "flex", flexDirection: "column", gap: 4, zIndex: 100, minWidth: 220, boxShadow: "0 8px 32px rgba(0,0,0,0.5)" }}>
                <button onClick={() => setShowLoveMenu(false)} style={{ fontSize: 11, color: "var(--text-secondary)", textAlign: "left", padding: "4px 12px", background: "none", border: "none", cursor: "pointer", marginBottom: 4 }}>← Back</button>
                {[
                  { id: "hug", emoji: "🤗", text: "Hug", msg: `🤗 ${userProfile?.displayName} sent you a warm hug!` },
                  { id: "kiss", emoji: "😘", text: "Kiss", msg: `😘 ${userProfile?.displayName} blew you a kiss!` },
                  { id: "hands", emoji: "🫶", text: "Hold Hands", msg: `🫶 ${userProfile?.displayName} wants to hold your hand!` },
                  { id: "rose", emoji: "🌹", text: "Send a Rose", msg: `🌹 ${userProfile?.displayName} sent you a rose!` },
                  { id: "coffee", emoji: "☕", text: "Coffee Together", msg: `☕ ${userProfile?.displayName} wants to share a coffee with you!` },
                ].map(action => (
                  <button key={action.id} onClick={() => sendSpecial("loveAction", action.msg, { action: action.id })} style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 12px", background: "none", border: "none", cursor: "pointer", color: "var(--text-primary)", fontSize: 14, textAlign: "left", borderRadius: 8 }} onMouseEnter={e => e.currentTarget.style.background = "rgba(255,255,255,0.05)"} onMouseLeave={e => e.currentTarget.style.background = "none"}>
                    <span style={{ fontSize: 18 }}>{action.emoji}</span> {action.text}
                  </button>
                ))}
              </div>
            )}
            {/* Games Menu Sub-popover */}
            {showGamesMenu && (
              <div style={{ position: "absolute", bottom: "100%", left: 0, marginBottom: 12, background: "rgba(12,12,12,0.97)", border: "1px solid var(--border-gold)", borderRadius: 16, padding: "8px", display: "flex", flexDirection: "column", gap: 4, zIndex: 100, minWidth: 220, boxShadow: "0 8px 32px rgba(0,0,0,0.5)" }}>
                <button onClick={() => setShowGamesMenu(false)} style={{ fontSize: 11, color: "var(--text-secondary)", textAlign: "left", padding: "4px 12px", background: "none", border: "none", cursor: "pointer", marginBottom: 4 }}>← Back</button>
                {[
                  { id: "truth_or_dare", emoji: "🎯", text: "Truth or Dare", prompt: "Pick Truth or Dare to play!" },
                  { id: "never_have_i_ever", emoji: "🙅", text: "Never Have I Ever", prompt: "Never have I ever checked someone's phone secretly." },
                  { id: "would_you_rather", emoji: "🤔", text: "Would You Rather", prompt: "A: Always be 10 minutes late\nB: Always be 20 minutes early" },
                  { id: "couple_quiz", emoji: "💕", text: "Couple Quiz", prompt: "Who is more likely to fall asleep during a movie?" },
                  { id: "guess_the_emoji", emoji: "🔤", text: "Guess the Emoji", prompt: "Can you guess this movie: 🧊🚢🥶" },
                ].map(game => (
                  <button key={game.id} onClick={() => sendSpecial("game", `Game: ${game.text}`, { game: game.id, prompt: game.prompt })} style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 12px", background: "none", border: "none", cursor: "pointer", color: "var(--text-primary)", fontSize: 14, textAlign: "left", borderRadius: 8 }} onMouseEnter={e => e.currentTarget.style.background = "rgba(255,255,255,0.05)"} onMouseLeave={e => e.currentTarget.style.background = "none"}>
                    <span style={{ fontSize: 18 }}>{game.emoji}</span> {game.text}
                  </button>
                ))}
              </div>
            )}
          </div>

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