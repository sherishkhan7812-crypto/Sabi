interface OnlineDotProps {
  isOnline: boolean;
  size?: number;
}

export function OnlineDot({ isOnline, size = 10 }: OnlineDotProps) {
  if (!isOnline) return null;
  return (
    <span
      style={{
        display: "inline-block",
        width: size,
        height: size,
        borderRadius: "50%",
        background: "#22c55e",
        border: "2px solid #080808",
        boxShadow: "0 0 6px rgba(34,197,94,0.7)",
        flexShrink: 0,
      }}
    />
  );
}

export function OnlineBadge({ isOnline, lastSeen }: { isOnline: boolean; lastSeen: any }) {
  const formatLastSeen = () => {
    if (!lastSeen) return "a while ago";
    const date = lastSeen.toDate ? lastSeen.toDate() : new Date(lastSeen);
    const diff = Date.now() - date.getTime();
    if (diff < 60000) return "just now";
    if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
    if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`;
    return date.toLocaleDateString([], { month: "short", day: "numeric" });
  };

  return (
    <span
      style={{
        fontSize: 11,
        color: isOnline ? "#22c55e" : "var(--text-secondary)",
        display: "flex",
        alignItems: "center",
        gap: 4,
      }}
    >
      {isOnline ? (
        <>
          <span
            style={{
              width: 6,
              height: 6,
              borderRadius: "50%",
              background: "#22c55e",
              display: "inline-block",
              boxShadow: "0 0 4px rgba(34,197,94,0.8)",
            }}
          />
          Online
        </>
      ) : (
        `Last seen ${formatLastSeen()}`
      )}
    </span>
  );
}
