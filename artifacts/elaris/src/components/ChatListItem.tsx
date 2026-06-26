import { useUserPresence } from "@/hooks/useUserPresence";
import { Avatar } from "@/components/Avatar";

interface ChatListItemProps {
  otherUid: string;
  otherName: string;
  otherAvatar: string;
  lastMessage: string;
  lastAt: any; // ISO string or Firestore Timestamp or null
  unread: number;
  onClick: () => void;
}

function formatTime(ts: any): string {
  if (!ts) return "";
  // Handle both Firestore Timestamp objects and ISO date strings
  const date = ts.toDate ? ts.toDate() : new Date(ts as string);
  if (!date || isNaN(date.getTime())) return "";
  const now = new Date();
  const diff = now.getTime() - date.getTime();
  if (diff < 60000) return "now";
  if (diff < 3600000) return `${Math.floor(diff / 60000)}m`;
  if (diff < 86400000) return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  return date.toLocaleDateString([], { month: "short", day: "numeric" });
}

export function ChatListItem({
  otherUid, otherName, otherAvatar, lastMessage, lastAt, unread, onClick,
}: ChatListItemProps) {
  const { isOnline } = useUserPresence(otherUid);

  return (
    <button className="chat-item" style={{ width: "100%", textAlign: "left" }} onClick={onClick}>
      <div style={{ position: "relative", flexShrink: 0 }}>
        <Avatar src={otherAvatar} name={otherName} size={46} />
        {isOnline && (
          <span style={{
            position: "absolute", bottom: 1, right: 1,
            width: 11, height: 11, borderRadius: "50%",
            background: "#22c55e", border: "2px solid #080808",
            boxShadow: "0 0 6px rgba(34,197,94,0.7)",
          }} />
        )}
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
          <span style={{ fontWeight: 600, fontSize: 14, color: "var(--text-primary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {otherName}
          </span>
          <span style={{ fontSize: 11, color: "var(--text-secondary)", flexShrink: 0 }}>
            {formatTime(lastAt)}
          </span>
        </div>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: 2, gap: 8 }}>
          <span style={{ fontSize: 13, color: "var(--text-secondary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", flex: 1 }}>
            {lastMessage || "Start a conversation"}
          </span>
          {unread > 0 && (
            <span className="badge" style={{ flexShrink: 0 }}>{unread > 99 ? "99+" : unread}</span>
          )}
        </div>
      </div>
    </button>
  );
}
