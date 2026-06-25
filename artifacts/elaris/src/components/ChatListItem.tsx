import { Timestamp } from "firebase/firestore";
import { useUserPresence } from "@/hooks/useUserPresence";
import { Avatar } from "@/components/Avatar";
import { OnlineDot } from "@/components/OnlineDot";

interface ChatListItemProps {
  otherUid: string;
  otherName: string;
  otherAvatar: string;
  lastMessage: string;
  lastAt: Timestamp | null;
  unread: number;
  onClick: () => void;
}

function formatTime(ts: Timestamp | null) {
  if (!ts) return "";
  const date = ts.toDate();
  const now = new Date();
  const diff = now.getTime() - date.getTime();
  if (diff < 60000) return "now";
  if (diff < 3600000) return `${Math.floor(diff / 60000)}m`;
  if (diff < 86400000) return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  return date.toLocaleDateString([], { month: "short", day: "numeric" });
}

export function ChatListItem({ otherUid, otherName, otherAvatar, lastMessage, lastAt, unread, onClick }: ChatListItemProps) {
  const { isOnline } = useUserPresence(otherUid);

  return (
    <button className="chat-item" style={{ width: "100%" }} onClick={onClick}>
      <div style={{ position: "relative", flexShrink: 0 }}>
        <Avatar src={otherAvatar} name={otherName} size={46} />
        {isOnline && (
          <span
            style={{
              position: "absolute",
              bottom: 1,
              right: 1,
              width: 11,
              height: 11,
              borderRadius: "50%",
              background: "#22c55e",
              border: "2px solid #080808",
              boxShadow: "0 0 6px rgba(34,197,94,0.7)",
            }}
          />
        )}
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div className="flex items-center justify-between">
          <span style={{ fontWeight: 600, fontSize: 14, color: "var(--text-primary)" }}>{otherName}</span>
          <span style={{ fontSize: 11, color: "var(--text-secondary)", flexShrink: 0, marginLeft: 8 }}>{formatTime(lastAt)}</span>
        </div>
        <div className="flex items-center justify-between mt-0.5">
          <span style={{ fontSize: 13, color: "var(--text-secondary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: 180 }}>
            {lastMessage || "Start a conversation"}
          </span>
          {unread > 0 && (
            <span className="badge" style={{ marginLeft: 8, flexShrink: 0 }}>{unread}</span>
          )}
        </div>
      </div>
    </button>
  );
}
