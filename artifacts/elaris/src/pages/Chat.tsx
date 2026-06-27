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
  deletedFor?: string[];
}

interface DeleteConfirm {
  msg: Message;
  isMine: boolean;
}

const REACTIONS = ["❤️", "👍", "😂", "😮", "🔥", "👏"];
const GROUP_GAP_MS = 5 * 60 * 1000; // 5 minutes

function toDate(ts: any): Date {
  if (!ts) return new Date(0);
  return ts.toDate ? ts.toDate() : new Date(ts as string);
}

function formatTime(ts: any): string {
  const d = toDate(ts);
  if (isNaN(d.getTime())) return "";
  return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function formatDateSeparator(ts: any): string {
  const d = toDate(ts);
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
  return toDate(ts1).toDateString() === toDate(ts2).toDateString();
}

function gapMs(ts1: any, ts2: any): number {
  return Math.abs(toDate(ts2).getTime() - toDate(ts1).getTime());
}

function TypingDots() {
  return (
    <>
      <style>{`
        @keyframes typingBounce {
          0%,60%,100%{transform:translateY(0);opacity:.4}
          30%{transform:translateY(-5px);opacity:1}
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

function SeenTicks({ seen }: { seen: boolean }) {
  const c = seen ? "var(--gold)" : "rgba(255,255,255,0.4)";
  return (
    <svg width="16" height="10" viewBox="0 0 16 10" fill="none">
      <polyline points="1,5 4,8 9,2" stroke={c} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      <polyline points="6,5 9,8 14,2" stroke={c} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function SingleTick() {
  return (
    <svg width="12" height="10" viewBox="0 0 12 10" fill="none">
      <polyline points="1,5 4,8 11,1" stroke="rgba(255,255,255,0.4)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/* ─── Context menu floating bar ─── */
function BubbleMenu({
  msg, isMine,
  onReply, onCopy, onSave, onPin,
  onReact, onEdit,
  onDeleteClick,
}: {
  msg: Message; isMine: boolean;
  onReply(): void; onCopy(): void; onSave(): void; onPin(): void;
  onReact(): void; onEdit(): void;
  onDeleteClick(): void;
}) {
  return (
    <div
      style={{
        display: "flex", alignItems: "center", gap: 2, marginTop: 5,
        padding: "4px 6px",
        background: "rgba(14,14,14,0.97)", backdropFilter: "blur(16px)",
        border: "1px solid rgba(201,168,76,0.2)",
        borderRadius: 14, flexWrap: "wrap",
        boxShadow: "0 8px 32px rgba(0,0,0,0.5)",
        animation: "slideUp 0.18s cubic-bezier(0.16,1,0.3,1) both",
      }}
      onClick={e => e.stopPropagation()}
    >
      <MenuBtn icon="↩" label="Reply" onClick={onReply} />
      <MenuBtn icon={<CopyIcon />} label="Copy" onClick={onCopy} />
      <MenuBtn icon="😊" label="React" onClick={onReact} />
      <MenuBtn
        icon={
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M19 21l-7-5-7 5V5a2 2 0 012-2h10a2 2 0 012 2z" />
          </svg>
        }
        label="Save" onClick={onSave}
      />
      <MenuBtn
        icon={
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <line x1="12" y1="17" x2="12" y2="22" /><path d="M5 17H19V13L17 11V6H7V11L5 13V17Z" />
          </svg>
        }
        label={msg.pinned ? "Unpin" : "Pin"} onClick={onPin}
      />
      {isMine && (
        <MenuBtn
          icon={
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7" />
              <path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z" />
            </svg>
          }
          label="Edit" onClick={onEdit}
        />
      )}
      <MenuBtn
        icon={
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#f87171" strokeWidth="2">
            <polyline points="3 6 5 6 21 6" />
            <path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6" />
          </svg>
        }
        label="Delete" onClick={onDeleteClick} labelColor="#f87171"
      />
    </div>
  );
}

function MenuBtn({ icon, label, onClick, labelColor }: {
  icon: React.ReactNode; label: string; onClick(): void; labelColor?: string;
}) {
  return (
    <button
      onClick={onClick}
      style={{
        display: "flex", flexDirection: "column", alignItems: "center", gap: 3,
        background: "none", border: "none", cursor: "pointer",
        padding: "6px 9px", borderRadius: 10,
        color: labelColor || "var(--text-secondary)",
        transition: "background 0.12s",
        minWidth: 44,
      }}
      onMouseEnter={e => (e.currentTarget.style.background = "rgba(255,255,255,0.06)")}
      onMouseLeave={e => (e.currentTarget.style.background = "none")}
    >
      <span style={{ fontSize: 14, display: "flex", alignItems: "center" }}>{icon}</span>
      <span style={{ fontSize: 10, fontWeight: 500 }}>{label}</span>
    </button>
  );
}

function CopyIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
      <path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1" />
    </svg>
  );
}

/* ─── Delete confirmation ─── */
function DeleteConfirmPanel({
  isMine, onDeleteForMe, onDeleteForEveryone, onCancel,
}: {
  isMine: boolean;
  onDeleteForMe(): void;
  onDeleteForEveryone(): void;
  onCancel(): void;
}) {
  return (
    <div
      style={{
        display: "flex", flexDirection: "column", gap: 6, marginTop: 5,
        padding: "10px 12px",
        background: "rgba(14,14,14,0.97)", backdropFilter: "blur(16px)",
        border: "1px solid rgba(248,113,113,0.25)",
        borderRadius: 14,
        boxShadow: "0 8px 32px rgba(0,0,0,0.5)",
        animation: "slideUp 0.18s cubic-bezier(0.16,1,0.3,1) both",
        minWidth: 220,
      }}
      onClick={e => e.stopPropagation()}
    >
      <p style={{ fontSize: 12, color: "var(--text-secondary)", margin: 0, fontWeight: 500, paddingBottom: 4, borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
        Delete message?
      </p>
      <button
        onClick={onDeleteForMe}
        style={{
          background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)",
          borderRadius: 10, padding: "9px 14px", cursor: "pointer",
          color: "var(--text-primary)", fontSize: 13, fontWeight: 500, textAlign: "left",
        }}
      >
        Delete for me
        <span style={{ display: "block", fontSize: 11, color: "var(--text-secondary)", marginTop: 1 }}>
          Only removed from your view
        </span>
      </button>
      {isMine && (
        <button
          onClick={onDeleteForEveryone}
          style={{
            background: "rgba(248,113,113,0.06)", border: "1px solid rgba(248,113,113,0.2)",
            borderRadius: 10, padding: "9px 14px", cursor: "pointer",
            color: "#f87171", fontSize: 13, fontWeight: 500, textAlign: "left",
          }}
        >
          Delete for everyone
          <span style={{ display: "block", fontSize: 11, color: "rgba(248,113,113,0.7)", marginTop: 1 }}>
            Removed for both people
          </span>
        </button>
      )}
      <button
        onClick={onCancel}
        style={{
          background: "none", border: "none", cursor: "pointer",
          color: "var(--text-secondary)", fontSize: 12, padding: "4px 0",
        }}
      >
        Cancel
      </button>
    </div>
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
  const [deleteConfirm, setDeleteConfirm] = useState<DeleteConfirm | null>(null);
  const [showSearch, setShowSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [pinnedMsg, setPinnedMsg] = useState<Message | null>(null);
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);
  const [copyFeedback, setCopyFeedback] = useState<string | null>(null);
  const [, navigate] = useLocation();
  const otherUnreadRef = useRef(0);
  const otherUidRef = useRef<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const hasMarkedSeenRef = useRef(false);

  const { isOnline, lastSeen } = useUserPresence(other?.uid);
  const { otherIsTyping, setTyping, clearTyping } = useTypingIndicator(chatId, user?.uid, other?.uid);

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

  useEffect(() => {
    if (!chatId || !user) return;
    hasMarkedSeenRef.current = false;
    const q = query(collection(db, "chats", chatId, "messages"), orderBy("createdAt", "asc"));
    const unsub = onSnapshot(q, snap => {
      const msgs: Message[] = snap.docs.map(d => ({ id: d.id, ...d.data() } as Message));
      setMessages(msgs);
      setPinnedMsg(msgs.filter(m => m.pinned).at(-1) ?? null);
      setLoading(false);
      setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: "smooth" }), 60);

      if (!hasMarkedSeenRef.current && user) {
        const unseen = msgs.filter(m => m.senderId !== user.uid && !m.seenAt && !m.deletedFor?.includes(user.uid));
        if (unseen.length > 0) {
          hasMarkedSeenRef.current = true;
          const now = new Date().toISOString();
          unseen.forEach(m => restUpdateDoc(`chats/${chatId}/messages`, m.id, { seenAt: now }).catch(() => {}));
        }
      }
    }, () => setLoading(false));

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
        text: trimmed, senderId: user.uid,
        createdAt: now, edited: false, seenAt: null,
      };
      if (replyTo) { msgData.replyTo = replyTo.id; msgData.replyText = replyTo.text.slice(0, 80); }
      await restAddDoc(`chats/${chatId}/messages`, msgData);
      const newUnread = otherUnreadRef.current + 1;
      otherUnreadRef.current = newUnread;
      await restUpdateDoc("chats", chatId, {
        lastMessage: trimmed, lastAt: now,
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
    if (e.target.value) setTyping(); else clearTyping();
  };

  /* ─── Delete logic ─── */
  const deleteForMe = async (msg: Message) => {
    if (!user || !chatId) return;
    closeMenus();
    const existing = msg.deletedFor || [];
    if (existing.includes(user.uid)) return;
    try {
      await restUpdateDoc(`chats/${chatId}/messages`, msg.id, {
        deletedFor: [...existing, user.uid],
      });
    } catch (err) { console.error("[Elaris] deleteForMe error:", err); }
  };

  const deleteForEveryone = async (msgId: string) => {
    if (!chatId) return;
    closeMenus();
    try {
      await restDeleteDoc(`chats/${chatId}/messages`, msgId);
    } catch (err) { console.error("[Elaris] deleteForEveryone error:", err); }
  };

  const closeMenus = () => {
    setActiveMenu(null);
    setShowReactionPicker(null);
    setDeleteConfirm(null);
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
    const uids = [...(current[emoji] || [])];
    const idx = uids.indexOf(user.uid);
    if (idx >= 0) uids.splice(idx, 1); else uids.push(user.uid);
    setShowReactionPicker(null);
    try {
      await restUpdateDoc(`chats/${chatId}/messages`, msgId, { reactions: { ...current, [emoji]: uids } });
    } catch (err) { console.error("[Elaris] toggleReaction error:", err); }
  };

  const pinMessage = async (msg: Message) => {
    if (!chatId) return;
    closeMenus();
    try {
      if (pinnedMsg && pinnedMsg.id !== msg.id) {
        await restUpdateDoc(`chats/${chatId}/messages`, pinnedMsg.id, { pinned: false });
      }
      await restUpdateDoc(`chats/${chatId}/messages`, msg.id, { pinned: !msg.pinned });
    } catch (err) { console.error("[Elaris] pinMessage error:", err); }
  };

  const saveMessage = async (msg: Message) => {
    if (!user || !chatId) return;
    closeMenus();
    try {
      await restSetDoc(`users/${user.uid}/saved`, msg.id, {
        text: msg.text, from: other?.displayName || "Unknown",
        savedAt: new Date().toISOString(), isNote: false,
      });
      setSaveFeedback(msg.id);
      setTimeout(() => setSaveFeedback(null), 2000);
    } catch (err) { console.error("[Elaris] saveMessage error:", err); }
  };

  const copyMessage = (msg: Message) => {
    navigator.clipboard.writeText(msg.text).catch(() => {});
    closeMenus();
    setCopyFeedback(msg.id);
    setTimeout(() => setCopyFeedback(null), 1500);
  };

  const startReply = useCallback((msg: Message) => {
    setReplyTo(msg);
    closeMenus();
    inputRef.current?.focus();
  }, []);

  // Filter out messages deleted for current user
  const visible = messages.filter(m => !m.deletedFor?.includes(user?.uid || ""));
  const filtered = showSearch && searchQuery
    ? visible.filter(m => m.text.toLowerCase().includes(searchQuery.toLowerCase()))
    : visible;

  if (!chatId) return null;

  return (
    <LayoutSidebar>
      <style>{`
        @keyframes slideUp { from{opacity:0;transform:translateY(8px)} to{opacity:1;transform:translateY(0)} }
      `}</style>
      <div style={{ display: "flex", flexDirection: "column", height: "100%", position: "relative" }}>

        {/* ── Header ── */}
        <div style={{
          display: "flex", alignItems: "center", gap: 10, padding: "12px 16px",
          borderBottom: "1px solid var(--border-subtle)", flexShrink: 0,
          background: "rgba(8,8,8,0.88)", backdropFilter: "blur(20px)",
        }}>
          <button
            onClick={() => navigate("/")}
            style={{ background: "none", border: "none", cursor: "pointer", color: "var(--text-secondary)", padding: 6, display: "flex", borderRadius: 10 }}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M19 12H5M12 5l-7 7 7 7" />
            </svg>
          </button>

          <button
            onClick={() => other && navigate(`/profile/${other.uid}`)}
            style={{ background: "none", border: "none", padding: 0, cursor: other ? "pointer" : "default", display: "flex", alignItems: "center", gap: 10, flex: 1, minWidth: 0, textAlign: "left" }}
          >
            {other && <Avatar src={other.avatar} name={other.displayName} size={38} />}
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
          </button>

          <button
            onClick={() => { setShowSearch(s => !s); setSearchQuery(""); }}
            style={{ background: "none", border: "none", cursor: "pointer", padding: 7, borderRadius: 10, color: showSearch ? "var(--gold)" : "var(--text-secondary)", flexShrink: 0 }}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="11" cy="11" r="8" /><path d="m21 21-4.35-4.35" />
            </svg>
          </button>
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
            {searchQuery && (
              <p style={{ fontSize: 11, color: "var(--text-secondary)", marginTop: 4 }}>
                {filtered.length} result{filtered.length !== 1 ? "s" : ""}
              </p>
            )}
          </div>
        )}

        {/* Pinned message */}
        {pinnedMsg && !showSearch && (
          <div style={{
            padding: "7px 16px", borderBottom: "1px solid rgba(201,168,76,0.1)",
            background: "rgba(201,168,76,0.04)", flexShrink: 0,
            display: "flex", alignItems: "center", gap: 10,
          }}>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="var(--gold)" strokeWidth="2">
              <line x1="12" y1="17" x2="12" y2="22" /><path d="M5 17H19V13L17 11V6H7V11L5 13V17Z" />
            </svg>
            <span style={{ fontSize: 12, color: "var(--text-secondary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", flex: 1 }}>
              <span style={{ color: "var(--gold)", marginRight: 4 }}>Pinned:</span>{pinnedMsg.text}
            </span>
          </div>
        )}

        {/* ── Message list ── */}
        <div
          style={{ flex: 1, overflowY: "auto", padding: "10px 14px 4px", overscrollBehavior: "contain" }}
          onClick={() => closeMenus()}
        >
          {loading ? (
            <div style={{ display: "flex", justifyContent: "center", marginTop: 32 }}>
              <div style={{ width: 24, height: 24, border: "2px solid rgba(201,168,76,0.15)", borderTop: "2px solid #c9a84c", borderRadius: "50%", animation: "spin 0.8s linear infinite" }} />
              <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
            </div>
          ) : filtered.length === 0 ? (
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", paddingTop: 60, color: "var(--text-secondary)" }}>
              <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.2" style={{ marginBottom: 14, opacity: 0.25 }}>
                <path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z" />
              </svg>
              <p style={{ fontSize: 14, opacity: 0.5 }}>
                {showSearch ? "No messages match" : "No messages yet — say hello!"}
              </p>
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column" }}>
              {filtered.map((msg, idx) => {
                const isMine = msg.senderId === user?.uid;
                const reactions = msg.reactions || {};
                const prevMsg = filtered[idx - 1];
                const nextMsg = filtered[idx + 1];

                const showDate = !prevMsg || !isSameDay(prevMsg.createdAt, msg.createdAt);

                // Grouping: same sender and within GROUP_GAP_MS
                const grouped = !!prevMsg
                  && prevMsg.senderId === msg.senderId
                  && !showDate
                  && gapMs(prevMsg.createdAt, msg.createdAt) < GROUP_GAP_MS;

                const isGroupEnd = !nextMsg
                  || nextMsg.senderId !== msg.senderId
                  || gapMs(msg.createdAt, nextMsg.createdAt) >= GROUP_GAP_MS
                  || !isSameDay(msg.createdAt, nextMsg.createdAt);

                // Show a small time label when there's a big gap or day-switch
                const showTimeGap = grouped && gapMs(prevMsg!.createdAt, msg.createdAt) >= GROUP_GAP_MS;

                const isSeen = isMine && !!msg.seenAt;
                const isMenuOpen = activeMenu === msg.id;
                const isDeleteConfirm = deleteConfirm?.msg.id === msg.id;

                const bubbleClass = isMine
                  ? `bubble-sent${grouped && !isGroupEnd ? " grouped" : isGroupEnd && grouped ? " group-end" : ""}`
                  : `bubble-recv${grouped && !isGroupEnd ? " grouped" : isGroupEnd && grouped ? " group-end" : ""}`;

                return (
                  <div key={msg.id} className="msg-row" style={{ marginTop: grouped ? 2 : 10 }}>
                    {/* Date separator */}
                    {showDate && (
                      <div style={{ display: "flex", alignItems: "center", gap: 10, margin: "14px 0 10px" }}>
                        <div style={{ flex: 1, height: 1, background: "var(--border-subtle)" }} />
                        <span style={{
                          fontSize: 11, color: "var(--text-secondary)", fontWeight: 500,
                          padding: "3px 12px", background: "rgba(255,255,255,0.04)",
                          borderRadius: 20, border: "1px solid var(--border-subtle)", letterSpacing: "0.02em",
                        }}>
                          {formatDateSeparator(msg.createdAt)}
                        </span>
                        <div style={{ flex: 1, height: 1, background: "var(--border-subtle)" }} />
                      </div>
                    )}

                    {/* Time gap label (same day, big gap) */}
                    {showTimeGap && (
                      <div style={{ textAlign: "center", marginBottom: 6 }}>
                        <span style={{ fontSize: 10, color: "var(--text-secondary)", opacity: 0.6 }}>
                          {formatTime(msg.createdAt)}
                        </span>
                      </div>
                    )}

                    {/* Message row */}
                    <div style={{ display: "flex", flexDirection: "column", alignItems: isMine ? "flex-end" : "flex-start" }}>

                      {/* Reply quote */}
                      {msg.replyText && (
                        <div style={{
                          fontSize: 11, color: "var(--text-secondary)",
                          background: "rgba(255,255,255,0.04)", borderLeft: "2px solid var(--gold)",
                          padding: "4px 10px", borderRadius: "4px 10px 10px 4px",
                          marginBottom: 4, maxWidth: "70%",
                          overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
                        }}>
                          ↩ {msg.replyText}
                        </div>
                      )}

                      {/* Avatar + bubble */}
                      <div style={{ display: "flex", alignItems: "flex-end", gap: 8, maxWidth: "82%" }}>
                        {/* Receiver avatar — only on last message in group */}
                        {!isMine && (
                          isGroupEnd
                            ? <Avatar src={other?.avatar} name={other?.displayName || "?"} size={28} />
                            : <div style={{ width: 28 }} />
                        )}

                        {/* Bubble — tappable to show menu */}
                        <button
                          onClick={e => {
                            e.stopPropagation();
                            if (isDeleteConfirm) { setDeleteConfirm(null); return; }
                            setActiveMenu(isMenuOpen ? null : msg.id);
                            setShowReactionPicker(null);
                            setDeleteConfirm(null);
                          }}
                          style={{
                            cursor: "pointer", background: "none", border: "none", padding: 0,
                            textAlign: isMine ? "right" : "left", display: "block", maxWidth: "100%",
                          }}
                        >
                          <div className={bubbleClass}>
                            {msg.pinned && (
                              <span style={{ fontSize: 9, marginBottom: 2, display: "block", opacity: 0.5 }}>📌</span>
                            )}
                            <span style={{ fontSize: 14, lineHeight: 1.55, display: "block" }}>{msg.text}</span>

                            {/* Status row — only on last in group or single */}
                            {isMine && isGroupEnd && (
                              <div style={{ display: "flex", alignItems: "center", justifyContent: "flex-end", gap: 4, marginTop: 4, opacity: 0.7 }}>
                                {msg.edited && <span style={{ fontSize: 10, fontStyle: "italic" }}>edited</span>}
                                {msg.seenAt
                                  ? <SeenTicks seen={isSeen} />
                                  : <SingleTick />
                                }
                              </div>
                            )}
                          </div>
                        </button>
                      </div>

                      {/* Time shown when menu is open */}
                      {isMenuOpen && !isDeleteConfirm && (
                        <div style={{ marginTop: 3, opacity: 0.55, display: "flex", alignItems: "center", gap: 6 }}>
                          <span style={{ fontSize: 10 }}>{formatTime(msg.createdAt)}</span>
                          {msg.edited && <span style={{ fontSize: 10, fontStyle: "italic" }}>edited</span>}
                        </div>
                      )}

                      {/* Reaction bubbles */}
                      {Object.entries(reactions).some(([, uids]) => uids.length > 0) && (
                        <div style={{ display: "flex", gap: 4, marginTop: 4, flexWrap: "wrap" }}>
                          {Object.entries(reactions)
                            .filter(([, uids]) => uids.length > 0)
                            .map(([emoji, uids]) => (
                              <button
                                key={emoji}
                                onClick={e => { e.stopPropagation(); toggleReaction(msg.id, emoji); }}
                                style={{
                                  background: uids.includes(user?.uid || "") ? "rgba(201,168,76,0.15)" : "rgba(255,255,255,0.06)",
                                  border: `1px solid ${uids.includes(user?.uid || "") ? "var(--border-gold)" : "rgba(255,255,255,0.1)"}`,
                                  borderRadius: 999, padding: "2px 8px", fontSize: 12, cursor: "pointer",
                                  display: "flex", alignItems: "center", gap: 4,
                                }}
                              >
                                {emoji} <span style={{ color: "var(--text-secondary)", fontSize: 11 }}>{uids.length}</span>
                              </button>
                            ))}
                        </div>
                      )}

                      {/* Feedback */}
                      {(saveFeedback === msg.id || copyFeedback === msg.id) && (
                        <p style={{ fontSize: 10, color: "var(--gold)", marginTop: 2 }}>
                          {saveFeedback === msg.id ? "Saved ✓" : "Copied ✓"}
                        </p>
                      )}

                      {/* Context menu */}
                      {isMenuOpen && !isDeleteConfirm && (
                        <BubbleMenu
                          msg={msg} isMine={isMine}
                          onReply={() => startReply(msg)}
                          onCopy={() => copyMessage(msg)}
                          onSave={() => saveMessage(msg)}
                          onPin={() => pinMessage(msg)}
                          onReact={() => { setShowReactionPicker(msg.id); setActiveMenu(null); }}
                          onEdit={() => { setEditingMsg(msg); setEditText(msg.text); closeMenus(); }}
                          onDeleteClick={() => { setDeleteConfirm({ msg, isMine }); setActiveMenu(null); }}
                        />
                      )}

                      {/* Delete confirmation */}
                      {isDeleteConfirm && (
                        <DeleteConfirmPanel
                          isMine={isMine}
                          onDeleteForMe={() => { setDeleteConfirm(null); deleteForMe(msg); }}
                          onDeleteForEveryone={() => { setDeleteConfirm(null); deleteForEveryone(msg.id); }}
                          onCancel={() => setDeleteConfirm(null)}
                        />
                      )}

                      {/* Reaction picker */}
                      {showReactionPicker === msg.id && (
                        <div
                          style={{
                            display: "flex", gap: 4, marginTop: 5, padding: "6px 10px",
                            background: "rgba(14,14,14,0.97)", border: "1px solid rgba(201,168,76,0.2)",
                            borderRadius: 14, boxShadow: "0 8px 32px rgba(0,0,0,0.5)",
                            animation: "slideUp 0.18s cubic-bezier(0.16,1,0.3,1) both",
                          }}
                          onClick={e => e.stopPropagation()}
                        >
                          {REACTIONS.map(e => (
                            <button
                              key={e}
                              onClick={() => toggleReaction(msg.id, e)}
                              style={{ background: "none", border: "none", cursor: "pointer", fontSize: 22, padding: "2px 4px", borderRadius: 8, transition: "transform 0.1s" }}
                              onMouseEnter={el => { (el.currentTarget as HTMLButtonElement).style.transform = "scale(1.35)"; }}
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
                <div style={{ display: "flex", alignItems: "flex-end", gap: 8, marginTop: 8 }} className="fade-in">
                  <Avatar src={other?.avatar} name={other?.displayName || "?"} size={28} />
                  <div className="bubble-recv" style={{ display: "flex", alignItems: "center", gap: 4, padding: "10px 16px" }}>
                    <TypingDots />
                  </div>
                </div>
              )}
              <div ref={bottomRef} style={{ height: 8 }} />
            </div>
          )}
        </div>

        {/* ── Edit bar ── */}
        {editingMsg && (
          <div style={{ padding: "10px 14px", background: "rgba(201,168,76,0.05)", borderTop: "1px solid rgba(201,168,76,0.15)", flexShrink: 0 }}>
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
                onKeyDown={e => { if (e.key === "Enter") saveEdit(); if (e.key === "Escape") setEditingMsg(null); }}
                autoFocus
              />
              <button className="btn-gold" style={{ width: "auto", padding: "9px 18px", borderRadius: 10, fontSize: 13 }} onClick={saveEdit}>Save</button>
              <button className="btn-ghost" style={{ padding: "9px 12px", borderRadius: 10, fontSize: 13 }} onClick={() => setEditingMsg(null)}>✕</button>
            </div>
          </div>
        )}

        {/* ── Reply bar ── */}
        {replyTo && !editingMsg && (
          <div style={{
            padding: "8px 14px", background: "rgba(201,168,76,0.04)",
            borderTop: "1px solid rgba(201,168,76,0.1)", flexShrink: 0,
            display: "flex", alignItems: "center", gap: 10,
          }}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--gold)" strokeWidth="2">
              <path d="M9 14l-4-4 4-4M5 10h11a4 4 0 010 8h-1" />
            </svg>
            <div style={{ flex: 1, fontSize: 12, color: "var(--text-secondary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              {replyTo.text}
            </div>
            <button onClick={() => setReplyTo(null)} style={{ background: "none", border: "none", cursor: "pointer", color: "var(--text-secondary)", padding: 4 }}>✕</button>
          </div>
        )}

        {/* ── Input bar ── */}
        <div style={{
          padding: "10px 14px", borderTop: "1px solid var(--border-subtle)",
          display: "flex", gap: 10, alignItems: "center", flexShrink: 0,
          background: "rgba(8,8,8,0.95)", backdropFilter: "blur(20px)",
        }}>
          <input
            ref={inputRef}
            className="input-dark"
            style={{ flex: 1, padding: "12px 16px", fontSize: 14 }}
            placeholder="Message…"
            value={text}
            onChange={handleInputChange}
            onKeyDown={handleKeyDown}
            autoComplete="off"
          />
          <button
            className="btn-gold"
            style={{
              width: 46, height: 46, padding: 0, borderRadius: 14, flexShrink: 0,
              display: "flex", alignItems: "center", justifyContent: "center",
              opacity: (!text.trim() || sending) ? 0.45 : 1,
              transition: "opacity 0.15s, transform 0.1s",
            }}
            onClick={sendMessage}
            disabled={!text.trim() || sending}
            onMouseEnter={e => { if (text.trim()) (e.currentTarget as HTMLButtonElement).style.transform = "scale(1.06)"; }}
            onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.transform = "scale(1)"; }}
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
