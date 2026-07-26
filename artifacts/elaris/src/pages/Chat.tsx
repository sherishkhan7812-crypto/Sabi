import { useState, useEffect, useRef, useCallback } from "react";
import { useParams, useLocation } from "wouter";
import { collection, query, orderBy, onSnapshot, doc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { restGetDoc, restUpdateDoc, restAddDoc, restDeleteDoc, restSetDoc } from "@/lib/firestoreRest";
import { useAuth } from "@/contexts/AuthContext";
import { Avatar } from "@/components/Avatar";
import { LayoutSidebar } from "@/components/Layout";
import { useUserPresence } from "@/hooks/useUserPresence";
import { OnlineBadge } from "@/components/OnlineDot";
import { useTypingIndicator } from "@/hooks/useTypingIndicator";
import { MOOD_CATEGORIES } from "@/pages/Profile";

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

const REACTIONS = ["❤️", "🥰", "😂", "😍", "😭", "🔥", "👍", "👎", "😮", "✨", "👏", "🎉", "💯", "😘", "🤍", "💛"];

function formatTime(ts: any): string {
  if (!ts) return "";
  const d = ts.toDate ? ts.toDate() : new Date(ts as string);
  if (isNaN(d.getTime())) return "";
  return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function TypingDots() {
  return (
    <>
      <style>{`@keyframes typingBounce{0%,60%,100%{transform:translateY(0);opacity:.4}30%{transform:translateY(-5px);opacity:1}}`}</style>
      {[0, 1, 2].map(i => (
        <span key={i} style={{ display: "inline-block", width: 6, height: 6, borderRadius: "50%", background: "var(--text-secondary)", animation: `typingBounce 1.2s ease-in-out infinite`, animationDelay: `${i * 0.2}s` }} />
      ))}
    </>
  );
}

// Flat list of all moods for quick picker
const ALL_MOODS = MOOD_CATEGORIES.flatMap(c => c.moods);

// Compact mood picker for chat header
function MoodPickerPopover({ value, onSelect, onClear, onClose }: {
  value: string; onSelect: (emoji: string) => void; onClear: () => void; onClose: () => void;
}) {
  return (
    <div
      style={{ position: "absolute", top: "calc(100% + 8px)", right: 0, background: "var(--bg-secondary)", border: "1px solid var(--border-gold)", borderRadius: 16, padding: "12px", zIndex: 100, boxShadow: "0 8px 32px rgba(0,0,0,0.5)", width: 280 }}
      onClick={e => e.stopPropagation()}
    >
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 10, alignItems: "center" }}>
        <span style={{ fontSize: 12, fontWeight: 600, color: "var(--text-secondary)", textTransform: "uppercase" as const, letterSpacing: "0.05em" }}>Your Mood</span>
        <button onClick={onClose} style={{ background: "none", border: "none", color: "var(--text-secondary)", cursor: "pointer", fontSize: 14 }}>✕</button>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(6, 1fr)", gap: 4, maxHeight: 200, overflowY: "auto" }}>
        <button onClick={() => { onClear(); onClose(); }} title="No mood" style={{ fontSize: 20, background: !value ? "color-mix(in srgb, var(--gold) 15%, transparent)" : "none", border: `1px solid ${!value ? "var(--border-gold)" : "transparent"}`, borderRadius: 8, padding: "4px 2px", cursor: "pointer" }}>🤍</button>
        {ALL_MOODS.map(m => (
          <button key={m.emoji + m.label} onClick={() => { onSelect(m.emoji); onClose(); }} title={m.label}
            style={{ fontSize: 20, background: value === m.emoji ? "color-mix(in srgb, var(--gold) 15%, transparent)" : "none", border: `1px solid ${value === m.emoji ? "var(--border-gold)" : "transparent"}`, borderRadius: 8, padding: "4px 2px", cursor: "pointer", transition: "transform 0.1s" }}
            onMouseEnter={e => (e.currentTarget.style.transform = "scale(1.2)")}
            onMouseLeave={e => (e.currentTarget.style.transform = "scale(1)")}
          >{m.emoji}</button>
        ))}
      </div>
    </div>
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

  const [showMoodMenu, setShowMoodMenu] = useState(false);
  const [showMyNoteEditor, setShowMyNoteEditor] = useState(false);
  const [showPlusMenu, setShowPlusMenu] = useState(false);
  const [showLoveMenu, setShowLoveMenu] = useState(false);
  const [showGamesMenu, setShowGamesMenu] = useState(false);

  // Notes
  const [myNote, setMyNote] = useState("");
  const [theirNote, setTheirNote] = useState("");
  const [savingNote, setSavingNote] = useState(false);
  const [noteSaved, setNoteSaved] = useState(false);

  const [, navigate] = useLocation();
  const otherUnreadRef = useRef(0);
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const { isOnline, lastSeen } = useUserPresence(other?.uid);
  const { otherIsTyping, setTyping, clearTyping } = useTypingIndicator(chatId, user?.uid, other?.uid);

  // Chat metadata + other user fetch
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

  // Messages listener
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

  // Notes listeners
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
      await restAddDoc(`chats/${chatId}/messages`, { ...msgData, senderId: user.uid, createdAt: now, edited: false });
      const newUnread = otherUnreadRef.current + 1;
      otherUnreadRef.current = newUnread;
      const snippet = typeof msgData.text === "string" ? msgData.text.slice(0, 50) : "📎 Attachment";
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
      if (replyTo) { msgData.replyTo = replyTo.id; msgData.replyText = replyTo.text.slice(0, 80); }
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
    if (e.target.value) setTyping(); else clearTyping();
  };

  // Silent delete (unsend) — no system message, no placeholder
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
      await restUpdateDoc(`chats/${chatId}/messages`, editingMsg.id, { text: editText.trim(), edited: true });
      setEditingMsg(null); setEditText("");
    } catch (err) { console.error("[Elaris] editMessage error:", err); }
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
      await restUpdateDoc(`chats/${chatId}/messages`, msgId, { reactions: { ...current, [emoji]: uids } });
    } catch (err) { console.error("[Elaris] toggleReaction error:", err); }
  };

  const pinMessage = async (msg: Message) => {
    if (!chatId) return;
    setActiveMenu(null);
    try {
      if (pinnedMsg && pinnedMsg.id !== msg.id) {
        await restUpdateDoc(`chats/${chatId}/messages`, pinnedMsg.id, { pinned: false });
      }
      await restUpdateDoc(`chats/${chatId}/messages`, msg.id, { pinned: !msg.pinned });
    } catch (err) { console.error("[Elaris] pinMessage error:", err); }
  };

  const saveSavedMessage = async (msg: Message) => {
    if (!user || !chatId) return;
    setActiveMenu(null);
    try {
      await restSetDoc(`users/${user.uid}/saved`, msg.id, {
        text: msg.text, from: other?.displayName || "Unknown",
        savedAt: new Date().toISOString(), isNote: false,
      });
      setSaveFeedback(msg.id);
      setTimeout(() => setSaveFeedback(null), 2000);
    } catch (err) { console.error("[Elaris] saveMessage error:", err); }
  };

  const startReply = useCallback((msg: Message) => {
    setReplyTo(msg);
    setActiveMenu(null);
    inputRef.current?.focus();
  }, []);

  const setMood = async (emoji: string) => {
    if (!chatId || !user) return;
    try {
      await restUpdateDoc("chats", chatId, { [`mood_${user.uid}`]: emoji });
    } catch (err) { console.error(err); }
  };

  // Save my note silently — NO system message sent
  const saveNote = async () => {
    if (!chatId || !user || !other?.uid) return;
    setSavingNote(true);
    try {
      const noteId = `${user.uid}_for_${other.uid}`;
      await restSetDoc(`chats/${chatId}/notes`, noteId, {
        text: myNote.trim(),
        writerUid: user.uid,
        forUid: other.uid,
        updatedAt: new Date().toISOString(),
      });
      setNoteSaved(true);
      setTimeout(() => setNoteSaved(false), 2500);
    } catch (err) { console.error(err); } finally { setSavingNote(false); }
  };

  const sendSpecial = async (type: string, text: string, extra: any = {}) => {
    setShowPlusMenu(false); setShowLoveMenu(false); setShowGamesMenu(false);
    await sendRawMessage({ type, text, ...extra });
  };

  const TRUTH_PROMPTS = [
    "What is your biggest fear?", "What is a secret you've never told anyone?",
    "What was your most embarrassing moment?", "What do you love most about me?",
    "What was your first impression of me?",
  ];
  const DARE_PROMPTS = [
    "Send a voice note singing a song", "Send a funny selfie right now",
    "Tell me one thing you've never told anyone", "Do 10 pushups and send a video",
    "Say something sweet about me right now",
  ];

  const filtered = showSearch && searchQuery
    ? messages.filter(m => m.text?.toLowerCase().includes(searchQuery.toLowerCase()))
    : messages;

  // Filter out noteUpdate system messages from the visible chat
  const visibleMessages = filtered.filter(m => m.type !== "noteUpdate");

  if (!chatId) return null;

  const myCurrentMood = chatMeta?.[`mood_${user?.uid}`] || "";
  const theirCurrentMood = chatMeta?.[`mood_${other?.uid}`] || "";

  return (
    <LayoutSidebar>
      <div style={{ display: "flex", flexDirection: "column", height: "100%", position: "relative" }}>

        {/* ── Header ─────────────────────────────────────────────────────── */}
        <div style={{
          display: "flex", alignItems: "center", gap: 10, padding: "10px 14px",
          borderBottom: "1px solid var(--border-subtle)", flexShrink: 0,
          background: "color-mix(in srgb, var(--bg-primary) 85%, transparent)", backdropFilter: "blur(16px)",
        }}>
          <button onClick={() => navigate("/")} style={{ background: "none", border: "none", cursor: "pointer", color: "var(--text-secondary)", padding: 4, display: "flex", borderRadius: 8 }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M19 12H5M12 5l-7 7 7 7" /></svg>
          </button>

          {/* Their mood + avatar */}
          <div style={{ position: "relative" }}>
            {theirCurrentMood && (
              <span style={{ position: "absolute", top: -6, right: -6, fontSize: 15, zIndex: 10 }}>{theirCurrentMood}</span>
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
                {other?.availability && (
                  <span style={{ fontSize: 11, color: "var(--text-secondary)", borderLeft: "1px solid var(--border-subtle)", paddingLeft: 6, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {other.availability} {other.availabilityText}
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Action icons */}
          <div style={{ display: "flex", alignItems: "center", gap: 2 }}>
            {/* Search */}
            <button onClick={() => { setShowSearch(s => !s); setSearchQuery(""); setShowMyNoteEditor(false); }} style={{ background: "none", border: "none", cursor: "pointer", padding: 6, borderRadius: 8, color: showSearch ? "var(--gold)" : "var(--text-secondary)" }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="8" /><path d="m21 21-4.35-4.35" /></svg>
            </button>
            {/* My Note editor pencil */}
            <button onClick={() => { setShowMyNoteEditor(s => !s); setShowSearch(false); }} style={{ background: "none", border: "none", cursor: "pointer", padding: 6, borderRadius: 8, color: showMyNoteEditor ? "var(--gold)" : "var(--text-secondary)" }} title="My Note">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7" />
                <path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z" />
              </svg>
            </button>
            {/* Mood */}
            <div style={{ position: "relative" }}>
              <button onClick={() => setShowMoodMenu(!showMoodMenu)} style={{ background: "none", border: "none", cursor: "pointer", padding: 6, fontSize: 18 }} title="Your mood">
                {myCurrentMood || "🤍"}
              </button>
              {showMoodMenu && (
                <MoodPickerPopover
                  value={myCurrentMood}
                  onSelect={emoji => setMood(emoji)}
                  onClear={() => setMood("")}
                  onClose={() => setShowMoodMenu(false)}
                />
              )}
            </div>
          </div>
        </div>

        {/* ── Search bar ──────────────────────────────────────────────────── */}
        {showSearch && (
          <div style={{ padding: "8px 14px", borderBottom: "1px solid var(--border-subtle)", flexShrink: 0, background: "color-mix(in srgb, var(--bg-primary) 60%, transparent)" }}>
            <input className="input-dark" placeholder="Search messages…" value={searchQuery} onChange={e => setSearchQuery(e.target.value)} autoFocus style={{ padding: "8px 14px", fontSize: 13 }} />
          </div>
        )}

        {/* ── My Note editor panel ─────────────────────────────────────────── */}
        {showMyNoteEditor && (
          <div style={{ padding: "14px 14px", borderBottom: "1px solid var(--border-gold)", background: "color-mix(in srgb, var(--gold) 4%, transparent)", flexShrink: 0 }}>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 10, alignItems: "center" }}>
              <div>
                <h3 style={{ fontSize: 13, color: "var(--gold)", fontWeight: 600 }}>✏️ My Note for {other?.displayName}</h3>
                <p style={{ fontSize: 11, color: "var(--text-secondary)", marginTop: 2 }}>They see this instantly when you save</p>
              </div>
              <button onClick={() => setShowMyNoteEditor(false)} style={{ background: "none", border: "none", color: "var(--text-secondary)", cursor: "pointer" }}>✕</button>
            </div>
            <textarea
              className="input-dark"
              style={{ resize: "vertical", minHeight: 80, fontSize: 13, fontFamily: "inherit" }}
              value={myNote}
              onChange={e => setMyNote(e.target.value)}
              placeholder="Write something private for them…"
              maxLength={500}
            />
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 8 }}>
              <button onClick={saveNote} disabled={savingNote} className="btn-gold" style={{ padding: "8px 20px", fontSize: 13, width: "auto" }}>
                {savingNote ? "Saving…" : "Save Note"}
              </button>
              {noteSaved && <span style={{ fontSize: 12, color: "var(--gold)", animation: "fadeIn 0.3s ease" }}>✓ Saved silently</span>}
              <span style={{ marginLeft: "auto", fontSize: 11, color: "var(--text-secondary)" }}>{myNote.length}/500</span>
            </div>
          </div>
        )}

        {/* ── Their Note banner (read-only, shows at top of chat) ──────────── */}
        {theirNote && !showMyNoteEditor && !showSearch && (
          <div style={{
            padding: "10px 14px", borderBottom: "1px solid var(--border-gold)",
            background: "color-mix(in srgb, var(--gold) 4%, transparent)", flexShrink: 0,
            display: "flex", alignItems: "flex-start", gap: 10,
          }}>
            <span style={{ fontSize: 16, flexShrink: 0 }}>📖</span>
            <div style={{ flex: 1, minWidth: 0 }}>
              <p style={{ fontSize: 11, color: "var(--gold)", fontWeight: 600, marginBottom: 3 }}>
                {other?.displayName}'s note for you
              </p>
              <p style={{ fontSize: 13, color: "var(--text-primary)", lineHeight: 1.5, whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
                {theirNote}
              </p>
            </div>
          </div>
        )}

        {/* ── Pinned message ──────────────────────────────────────────────── */}
        {pinnedMsg && !showSearch && !showMyNoteEditor && (
          <div style={{ padding: "7px 14px", borderBottom: "1px solid color-mix(in srgb, var(--gold) 12%, transparent)", background: "color-mix(in srgb, var(--gold) 4%, transparent)", flexShrink: 0, display: "flex", alignItems: "center", gap: 10 }}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--gold)" strokeWidth="2"><line x1="12" y1="17" x2="12" y2="22" /><path d="M5 17H19V13L17 11V6H7V11L5 13V17Z" /></svg>
            <span style={{ fontSize: 12, color: "var(--text-secondary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", flex: 1 }}>
              <span style={{ color: "var(--gold)", marginRight: 4 }}>Pinned:</span>{pinnedMsg.text}
            </span>
          </div>
        )}

        {/* ── Messages list ───────────────────────────────────────────────── */}
        <div
          style={{ flex: 1, overflowY: "auto", padding: "14px 12px", overscrollBehavior: "contain" }}
          onClick={() => { setActiveMenu(null); setShowReactionPicker(null); setShowPlusMenu(false); setShowLoveMenu(false); setShowGamesMenu(false); setShowMoodMenu(false); }}
        >
          {loading ? (
            <div style={{ display: "flex", justifyContent: "center", marginTop: 32 }}>
              <div style={{ width: 24, height: 24, border: "2px solid color-mix(in srgb, var(--gold) 15%, transparent)", borderTop: "2px solid var(--gold)", borderRadius: "50%", animation: "spin 0.8s linear infinite" }} />
              <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
            </div>
          ) : visibleMessages.length === 0 ? (
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", paddingTop: 60, color: "var(--text-secondary)" }}>
              <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" style={{ marginBottom: 12, opacity: 0.3 }}>
                <path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z" />
              </svg>
              <p style={{ fontSize: 14 }}>{showSearch ? "No messages match" : "No messages yet — say hello! 👋"}</p>
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
              {visibleMessages.map((msg, idx) => {
                const isMine = msg.senderId === user?.uid;
                const reactions = msg.reactions || {};
                const prevMsg = visibleMessages[idx - 1];
                const showSender = !prevMsg || prevMsg.senderId !== msg.senderId;

                // ── Special: morning / night ──────────────────────────────
                if (msg.type === "morning" || msg.type === "night" || msg.type === "afternoon" || msg.type === "sweetdreams") {
                  const icons: Record<string, string> = { morning: "☀️", night: "🌙", afternoon: "🌸", sweetdreams: "✨" };
                  return (
                    <div key={msg.id} style={{ display: "flex", justifyContent: "center", margin: "14px 0" }}>
                      <div style={{
                        padding: "14px 22px", borderRadius: 22, fontSize: 14, textAlign: "center",
                        background: msg.type === "morning" ? "linear-gradient(135deg, color-mix(in srgb, #fad6a5 10%, transparent), color-mix(in srgb, var(--gold) 5%, transparent))" : "linear-gradient(135deg, color-mix(in srgb, var(--gold) 10%, transparent), color-mix(in srgb, var(--bg-primary) 80%, transparent))",
                        border: "1px solid var(--border-gold)", color: "var(--text-primary)",
                      }}>
                        <div style={{ fontSize: 30, marginBottom: 8 }}>{icons[msg.type] || "💫"}</div>
                        <p style={{ fontSize: 14 }}>{msg.text}</p>
                      </div>
                    </div>
                  );
                }

                // ── Special: love action ──────────────────────────────────
                if (msg.type === "loveAction") {
                  const actionIcons: Record<string, string> = { hug: "🤗", kiss: "😘", hands: "🫶", rose: "🌹", chocolate: "🍫", coffee: "☕", gift: "🎁", loveyou: "❤️", missyou: "🥺" };
                  return (
                    <div key={msg.id} style={{ display: "flex", justifyContent: "center", margin: "14px 0" }}>
                      <div className="glass" style={{ padding: "16px 24px", borderRadius: 24, fontSize: 14, textAlign: "center", borderColor: "var(--border-gold)", color: "var(--text-primary)", minWidth: 180 }}>
                        <div style={{ fontSize: 38, marginBottom: 8, animation: "pulseBig 2s infinite ease-in-out" }}>
                          {actionIcons[msg.action || ""] || "❤️"}
                        </div>
                        <p style={{ fontSize: 14 }}>{msg.text}</p>
                      </div>
                    </div>
                  );
                }

                // ── Special: game ─────────────────────────────────────────
                if (msg.type === "game") {
                  return (
                    <div key={msg.id} style={{ display: "flex", justifyContent: "center", margin: "14px 0", width: "100%" }}>
                      <div className="glass-gold" style={{ padding: "18px", borderRadius: 20, width: "100%", maxWidth: 300, textAlign: "center" }}>
                        <div style={{ fontSize: 11, color: "var(--gold)", textTransform: "uppercase" as const, fontWeight: 700, letterSpacing: "0.05em", marginBottom: 10 }}>
                          {msg.game?.replace(/_/g, " ")}
                        </div>
                        <div style={{ fontSize: 15, color: "var(--text-primary)", fontWeight: 500, marginBottom: 14, lineHeight: 1.55 }}>{msg.prompt || msg.text}</div>
                        {msg.game === "truth_or_dare" && (
                          <div style={{ display: "flex", gap: 8, justifyContent: "center" }}>
                            <button className="btn-ghost" style={{ padding: "6px 16px", borderRadius: 12 }} onClick={() => sendSpecial("game", `Truth: ${TRUTH_PROMPTS[Math.floor(Math.random() * TRUTH_PROMPTS.length)]}`, { game: "truth_or_dare" })}>Truth</button>
                            <button className="btn-gold" style={{ padding: "6px 16px", borderRadius: 12, width: "auto" }} onClick={() => sendSpecial("game", `Dare: ${DARE_PROMPTS[Math.floor(Math.random() * DARE_PROMPTS.length)]}`, { game: "truth_or_dare" })}>Dare</button>
                          </div>
                        )}
                        {(msg.game === "would_you_rather" || msg.game === "this_or_that") && (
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
                        {msg.game === "coin_flip" && (
                          <div style={{ display: "flex", gap: 8, justifyContent: "center" }}>
                            <button className="btn-ghost" style={{ padding: "6px 16px", borderRadius: 12 }} onClick={() => sendSpecial("game", `🪙 ${Math.random() > 0.5 ? "HEADS!" : "TAILS!"}`, { game: "coin_flip" })}>Flip!</button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                }

                // ── Standard message ──────────────────────────────────────
                return (
                  <div
                    key={msg.id}
                    style={{ display: "flex", flexDirection: "column", alignItems: isMine ? "flex-end" : "flex-start", marginTop: showSender && idx > 0 ? 8 : 0 }}
                    className="fade-in"
                  >
                    {msg.replyText && (
                      <div style={{ fontSize: 11, color: "var(--text-secondary)", background: "var(--bg-card)", borderLeft: "2px solid var(--gold)", padding: "3px 10px", borderRadius: "4px 8px 8px 4px", marginBottom: 3, maxWidth: "70%", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        ↩ {msg.replyText}
                      </div>
                    )}

                    <div style={{ display: "flex", alignItems: "flex-end", gap: 6, maxWidth: "78%" }}>
                      {!isMine && showSender && <Avatar src={other?.avatar} name={other?.displayName || "?"} size={26} />}
                      {!isMine && !showSender && <div style={{ width: 26 }} />}

                      {isMine && (
                        <button onClick={e => { e.stopPropagation(); setActiveMenu(activeMenu === msg.id ? null : msg.id); setShowReactionPicker(null); }}
                          style={{ background: "none", border: "none", cursor: "pointer", color: "var(--text-secondary)", padding: "4px 2px", opacity: activeMenu === msg.id ? 1 : 0.4, flexShrink: 0 }}>
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5" r="2" /><circle cx="12" cy="12" r="2" /><circle cx="12" cy="19" r="2" /></svg>
                        </button>
                      )}

                      <div className={isMine ? "bubble-sent" : "bubble-recv"} style={{ position: "relative" }}>
                        {msg.pinned && <span style={{ fontSize: 9, marginBottom: 2, display: "block", opacity: 0.6 }}>📌</span>}
                        <span style={{ fontSize: 14, lineHeight: 1.55 }}>{msg.text}</span>
                        <div style={{ fontSize: 10, marginTop: 3, opacity: 0.55, textAlign: "right", display: "flex", alignItems: "center", justifyContent: "flex-end", gap: 4 }}>
                          {msg.edited && <span>edited</span>}
                          <span>{formatTime(msg.createdAt)}</span>
                          {isMine && <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><polyline points="20 6 9 17 4 12" /></svg>}
                        </div>
                      </div>

                      {!isMine && (
                        <button onClick={e => { e.stopPropagation(); setActiveMenu(activeMenu === msg.id ? null : msg.id); setShowReactionPicker(null); }}
                          style={{ background: "none", border: "none", cursor: "pointer", color: "var(--text-secondary)", padding: "4px 2px", opacity: activeMenu === msg.id ? 1 : 0.4, flexShrink: 0 }}>
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5" r="2" /><circle cx="12" cy="12" r="2" /><circle cx="12" cy="19" r="2" /></svg>
                        </button>
                      )}
                    </div>

                    {/* Reactions display */}
                    {Object.entries(reactions).some(([, uids]) => (uids as string[]).length > 0) && (
                      <div style={{ display: "flex", gap: 4, marginTop: 3, flexWrap: "wrap" }}>
                        {Object.entries(reactions).filter(([, uids]) => (uids as string[]).length > 0).map(([emoji, uids]) => (
                          <button key={emoji} onClick={e => { e.stopPropagation(); toggleReaction(msg.id, emoji); }}
                            style={{ background: (uids as string[]).includes(user?.uid || "") ? "color-mix(in srgb, var(--gold) 15%, transparent)" : "var(--bg-card)", border: `1px solid ${(uids as string[]).includes(user?.uid || "") ? "var(--border-gold)" : "color-mix(in srgb, white 10%, transparent)"}`, borderRadius: 999, padding: "2px 7px", fontSize: 12, cursor: "pointer", display: "flex", alignItems: "center", gap: 4 }}>
                            {emoji} <span style={{ color: "var(--text-secondary)", fontSize: 11 }}>{(uids as string[]).length}</span>
                          </button>
                        ))}
                      </div>
                    )}

                    {saveFeedback === msg.id && <p style={{ fontSize: 10, color: "var(--gold)", marginTop: 2 }}>Saved ✓</p>}

                    {/* Context menu */}
                    {activeMenu === msg.id && (
                      <div style={{ display: "flex", gap: 5, marginTop: 6, padding: "6px 8px", background: "var(--bg-secondary)", border: "1px solid var(--border-gold)", borderRadius: 12, flexWrap: "wrap", zIndex: 10 }} onClick={e => e.stopPropagation()}>
                        <ActionChip icon="↩" label="Reply" onClick={() => startReply(msg)} />
                        <ActionChip icon={<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="12" y1="17" x2="12" y2="22" /><path d="M5 17H19V13L17 11V6H7V11L5 13V17Z" /></svg>} label={msg.pinned ? "Unpin" : "Pin"} onClick={() => pinMessage(msg)} />
                        <ActionChip icon={<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M19 21l-7-5-7 5V5a2 2 0 012-2h10a2 2 0 012 2z" /></svg>} label="Save" onClick={() => saveSavedMessage(msg)} />
                        <ActionChip icon="😊" label="React" onClick={() => { setShowReactionPicker(showReactionPicker === msg.id ? null : msg.id); setActiveMenu(null); }} />
                        {isMine && <ActionChip icon={<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7" /><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z" /></svg>} label="Edit" onClick={() => { setEditingMsg(msg); setEditText(msg.text); setActiveMenu(null); }} />}
                        {isMine && <ActionChip icon={<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#f87171" strokeWidth="2"><polyline points="3 6 5 6 21 6" /><path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6" /></svg>} label="Unsend" labelStyle={{ color: "#f87171" }} onClick={() => deleteMessage(msg.id)} />}
                      </div>
                    )}

                    {/* Reaction picker */}
                    {showReactionPicker === msg.id && (
                      <div style={{ display: "flex", gap: 3, marginTop: 6, padding: "6px 10px", background: "var(--bg-secondary)", border: "1px solid var(--border-gold)", borderRadius: 12, flexWrap: "wrap", maxWidth: 280 }} onClick={e => e.stopPropagation()}>
                        {REACTIONS.map(e => (
                          <button key={e} onClick={() => toggleReaction(msg.id, e)}
                            style={{ background: "none", border: "none", cursor: "pointer", fontSize: 20, padding: "2px 3px", borderRadius: 6, transition: "transform 0.1s" }}
                            onMouseEnter={el => { (el.currentTarget as HTMLButtonElement).style.transform = "scale(1.3)"; }}
                            onMouseLeave={el => { (el.currentTarget as HTMLButtonElement).style.transform = "scale(1)"; }}>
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

        {/* ── Edit bar ────────────────────────────────────────────────────── */}
        {editingMsg && (
          <div style={{ padding: "10px 14px", background: "color-mix(in srgb, var(--gold) 6%, transparent)", borderTop: "1px solid var(--border-gold)", flexShrink: 0 }}>
            <div style={{ fontSize: 11, color: "var(--gold)", marginBottom: 6, display: "flex", alignItems: "center", gap: 6 }}>
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7" /><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z" /></svg>
              Editing message
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <input className="input-dark" style={{ flex: 1, padding: "9px 12px", fontSize: 13 }} value={editText} onChange={e => setEditText(e.target.value)} onKeyDown={e => { if (e.key === "Enter") saveEdit(); if (e.key === "Escape") setEditingMsg(null); }} autoFocus />
              <button className="btn-gold" style={{ width: "auto", padding: "9px 18px", borderRadius: 10, fontSize: 13 }} onClick={saveEdit}>Save</button>
              <button className="btn-ghost" style={{ padding: "9px 12px", borderRadius: 10, fontSize: 13 }} onClick={() => setEditingMsg(null)}>✕</button>
            </div>
          </div>
        )}

        {/* ── Reply bar ───────────────────────────────────────────────────── */}
        {replyTo && !editingMsg && (
          <div style={{ padding: "8px 14px", background: "color-mix(in srgb, var(--gold) 4%, transparent)", borderTop: "1px solid color-mix(in srgb, var(--gold) 12%, transparent)", flexShrink: 0, display: "flex", alignItems: "center", gap: 10 }}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--gold)" strokeWidth="2"><path d="M9 14l-4-4 4-4M5 10h11a4 4 0 010 8h-1" /></svg>
            <div style={{ flex: 1, fontSize: 12, color: "var(--text-secondary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{replyTo.text}</div>
            <button onClick={() => setReplyTo(null)} style={{ background: "none", border: "none", cursor: "pointer", color: "var(--text-secondary)", padding: 4 }}>✕</button>
          </div>
        )}

        {/* ── Input bar ───────────────────────────────────────────────────── */}
        <div style={{
          padding: "10px 12px", borderTop: "1px solid var(--border-subtle)",
          display: "flex", gap: 8, alignItems: "center", flexShrink: 0,
          background: "color-mix(in srgb, var(--bg-primary) 92%, transparent)", backdropFilter: "blur(16px)", position: "relative",
        }}>
          {/* Plus menu */}
          <div style={{ position: "relative" }}>
            <button onClick={() => { setShowPlusMenu(!showPlusMenu); setShowLoveMenu(false); setShowGamesMenu(false); }}
              style={{ background: "none", border: "none", cursor: "pointer", padding: 6, borderRadius: 8, color: showPlusMenu ? "var(--gold)" : "var(--text-secondary)", flexShrink: 0 }}>
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>
            </button>

            {/* Plus main menu */}
            {showPlusMenu && (
              <div style={{ position: "absolute", bottom: "100%", left: 0, marginBottom: 10, background: "var(--bg-secondary)", border: "1px solid var(--border-gold)", borderRadius: 16, padding: "8px", display: "flex", flexDirection: "column", gap: 2, zIndex: 100, minWidth: 210, boxShadow: "0 8px 32px rgba(0,0,0,0.5)" }}>
                {[
                  { type: "morning", emoji: "☀️", label: "Good Morning", msg: `☀️ ${userProfile?.displayName} wishes you a wonderful morning! 🌅` },
                  { type: "night", emoji: "🌙", label: "Good Night", msg: `🌙 ${userProfile?.displayName} is going to sleep. Good night! 💕` },
                  { type: "afternoon", emoji: "🌸", label: "Good Afternoon", msg: `🌸 ${userProfile?.displayName} says good afternoon! Hope your day is beautiful 🌸` },
                  { type: "sweetdreams", emoji: "✨", label: "Sweet Dreams", msg: `✨ Sweet dreams, my love. ${userProfile?.displayName} is thinking of you 💫` },
                ].map(item => (
                  <button key={item.type} onClick={() => sendSpecial(item.type, item.msg)}
                    style={{ display: "flex", alignItems: "center", gap: 10, padding: "9px 12px", background: "none", border: "none", cursor: "pointer", color: "var(--text-primary)", fontSize: 14, textAlign: "left" as const, borderRadius: 8 }}
                    onMouseEnter={e => e.currentTarget.style.background = "var(--bg-card)"}
                    onMouseLeave={e => e.currentTarget.style.background = "none"}>
                    <span style={{ fontSize: 18 }}>{item.emoji}</span> {item.label}
                  </button>
                ))}
                <div style={{ height: 1, background: "var(--border-subtle)", margin: "4px 0" }} />
                <button onClick={() => { setShowPlusMenu(false); setShowLoveMenu(true); }}
                  style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "9px 12px", background: "none", border: "none", cursor: "pointer", color: "var(--text-primary)", fontSize: 14, textAlign: "left" as const, borderRadius: 8 }}
                  onMouseEnter={e => e.currentTarget.style.background = "var(--bg-card)"}
                  onMouseLeave={e => e.currentTarget.style.background = "none"}>
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}><span style={{ fontSize: 18 }}>❤️</span> Send Love</div>
                  <span style={{ fontSize: 12, opacity: 0.5 }}>▶</span>
                </button>
                <button onClick={() => { setShowPlusMenu(false); setShowGamesMenu(true); }}
                  style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "9px 12px", background: "none", border: "none", cursor: "pointer", color: "var(--text-primary)", fontSize: 14, textAlign: "left" as const, borderRadius: 8 }}
                  onMouseEnter={e => e.currentTarget.style.background = "var(--bg-card)"}
                  onMouseLeave={e => e.currentTarget.style.background = "none"}>
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}><span style={{ fontSize: 18 }}>🎲</span> Games</div>
                  <span style={{ fontSize: 12, opacity: 0.5 }}>▶</span>
                </button>
              </div>
            )}

            {/* Love menu */}
            {showLoveMenu && (
              <div style={{ position: "absolute", bottom: "100%", left: 0, marginBottom: 10, background: "var(--bg-secondary)", border: "1px solid var(--border-gold)", borderRadius: 16, padding: "8px", display: "flex", flexDirection: "column", gap: 2, zIndex: 100, minWidth: 220, boxShadow: "0 8px 32px rgba(0,0,0,0.5)" }}>
                <button onClick={() => setShowLoveMenu(false)} style={{ fontSize: 11, color: "var(--text-secondary)", textAlign: "left" as const, padding: "4px 12px", background: "none", border: "none", cursor: "pointer", marginBottom: 2 }}>← Back</button>
                {[
                  { id: "hug", emoji: "🤗", text: "Hug", msg: `🤗 ${userProfile?.displayName} sent you a warm hug!` },
                  { id: "kiss", emoji: "😘", text: "Kiss", msg: `😘 ${userProfile?.displayName} blew you a kiss!` },
                  { id: "hands", emoji: "🫶", text: "Hold Hands", msg: `🫶 ${userProfile?.displayName} wants to hold your hand!` },
                  { id: "rose", emoji: "🌹", text: "Give a Rose", msg: `🌹 ${userProfile?.displayName} sent you a beautiful rose!` },
                  { id: "chocolate", emoji: "🍫", text: "Chocolate", msg: `🍫 ${userProfile?.displayName} brought you chocolate!` },
                  { id: "coffee", emoji: "☕", text: "Coffee Date", msg: `☕ ${userProfile?.displayName} wants to share a coffee with you!` },
                  { id: "gift", emoji: "🎁", text: "Surprise Gift", msg: `🎁 ${userProfile?.displayName} sent you a surprise gift!` },
                  { id: "loveyou", emoji: "❤️", text: "Love You", msg: `❤️ ${userProfile?.displayName} loves you so much!` },
                  { id: "missyou", emoji: "🥺", text: "Miss You", msg: `🥺 ${userProfile?.displayName} is missing you right now…` },
                ].map(action => (
                  <button key={action.id} onClick={() => sendSpecial("loveAction", action.msg, { action: action.id })}
                    style={{ display: "flex", alignItems: "center", gap: 10, padding: "9px 12px", background: "none", border: "none", cursor: "pointer", color: "var(--text-primary)", fontSize: 14, textAlign: "left" as const, borderRadius: 8 }}
                    onMouseEnter={e => e.currentTarget.style.background = "var(--bg-card)"}
                    onMouseLeave={e => e.currentTarget.style.background = "none"}>
                    <span style={{ fontSize: 18 }}>{action.emoji}</span> {action.text}
                  </button>
                ))}
              </div>
            )}

            {/* Games menu */}
            {showGamesMenu && (
              <div style={{ position: "absolute", bottom: "100%", left: 0, marginBottom: 10, background: "var(--bg-secondary)", border: "1px solid var(--border-gold)", borderRadius: 16, padding: "8px", display: "flex", flexDirection: "column", gap: 2, zIndex: 100, minWidth: 230, boxShadow: "0 8px 32px rgba(0,0,0,0.5)" }}>
                <button onClick={() => setShowGamesMenu(false)} style={{ fontSize: 11, color: "var(--text-secondary)", textAlign: "left" as const, padding: "4px 12px", background: "none", border: "none", cursor: "pointer", marginBottom: 2 }}>← Back</button>
                {[
                  { id: "truth_or_dare", emoji: "🎯", text: "Truth or Dare", prompt: "Pick Truth or Dare to play!" },
                  { id: "never_have_i_ever", emoji: "🙅", text: "Never Have I Ever", prompt: "Never have I ever fallen asleep thinking of you." },
                  { id: "would_you_rather", emoji: "🤔", text: "Would You Rather", prompt: "A: Always be 10 minutes late\nB: Always be 20 minutes early" },
                  { id: "this_or_that", emoji: "⚡", text: "This or That", prompt: "A: Beach vacation 🏖️\nB: Mountain cabin 🏔️" },
                  { id: "couple_quiz", emoji: "💕", text: "Couple Quiz", prompt: "Who is more likely to fall asleep during a movie?" },
                  { id: "guess_the_emoji", emoji: "🔤", text: "Guess the Emoji", prompt: "Can you guess this movie? 🧊🚢🥶" },
                  { id: "finish_sentence", emoji: "✍️", text: "Finish the Sentence", prompt: "The thing I love most about you is ___" },
                  { id: "coin_flip", emoji: "🪙", text: "Coin Flip", prompt: "Flipping a coin… who decides?" },
                ].map(game => (
                  <button key={game.id} onClick={() => sendSpecial("game", `Game: ${game.text}`, { game: game.id, prompt: game.prompt })}
                    style={{ display: "flex", alignItems: "center", gap: 10, padding: "9px 12px", background: "none", border: "none", cursor: "pointer", color: "var(--text-primary)", fontSize: 14, textAlign: "left" as const, borderRadius: 8 }}
                    onMouseEnter={e => e.currentTarget.style.background = "var(--bg-card)"}
                    onMouseLeave={e => e.currentTarget.style.background = "none"}>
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
            style={{ width: 44, height: 44, padding: 0, borderRadius: 12, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", opacity: (!text.trim() || sending) ? 0.5 : 1 }}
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

function ActionChip({ icon, label, onClick, labelStyle }: { icon: React.ReactNode; label: string; onClick: () => void; labelStyle?: React.CSSProperties }) {
  return (
    <button onClick={onClick} style={{ display: "flex", alignItems: "center", gap: 5, background: "var(--bg-card)", border: "1px solid var(--border-subtle)", borderRadius: 8, padding: "5px 10px", cursor: "pointer", fontSize: 12, color: "var(--text-secondary)", transition: "background 0.15s" }}>
      <span style={{ fontSize: 13, display: "flex", alignItems: "center" }}>{icon}</span>
      <span style={labelStyle}>{label}</span>
    </button>
  );
}
