import { useState, useEffect } from "react";
import { Link, useLocation } from "wouter";
import { collection, query, where, onSnapshot } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { restGetDoc, restUpdateDoc } from "@/lib/firestoreRest";
import { useAuth } from "@/contexts/AuthContext";
import { LayoutSidebar } from "@/components/Layout";
import { Avatar } from "@/components/Avatar";

interface RequestItem {
  id: string;
  from: string;
  to: string;
  status: "pending" | "accepted" | "declined";
  createdAt: string;
  user?: any;
}

export default function FriendRequests() {
  const { user, refreshProfile } = useAuth();
  const [requests, setRequests] = useState<RequestItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState<string | null>(null);
  const [, navigate] = useLocation();

  useEffect(() => {
    if (!user) return;
    const q = query(
      collection(db, "friendRequests"),
      where("to", "==", user.uid),
      where("status", "==", "pending")
    );

    const unsub = onSnapshot(q, async (snap) => {
      const items: RequestItem[] = [];
      for (const d of snap.docs) {
        const data = d.data() as Omit<RequestItem, "id" | "user">;
        const profile = await restGetDoc("users", data.from).catch(() => null);
        items.push({ id: d.id, ...data, user: profile });
      }
      // Sort by newest
      items.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      setRequests(items);
      setLoading(false);
    }, (err) => {
      console.error("[Elaris] requests onSnapshot error:", err);
      setLoading(false);
    });

    return unsub;
  }, [user]);

  const acceptRequest = async (req: RequestItem) => {
    if (!user || processing) return;
    setProcessing(req.id);
    try {
      await restUpdateDoc("friendRequests", req.id, { status: "accepted" });
      
      const me = await restGetDoc("users", user.uid);
      const myFriends = (me?.friends as string[]) || [];
      if (!myFriends.includes(req.from)) {
        await restUpdateDoc("users", user.uid, { friends: [...myFriends, req.from] });
      }

      const them = await restGetDoc("users", req.from);
      const theirFriends = (them?.friends as string[]) || [];
      if (!theirFriends.includes(user.uid)) {
        await restUpdateDoc("users", req.from, { friends: [...theirFriends, user.uid] });
      }

      await refreshProfile();
    } catch (err) {
      console.error("[Elaris] Accept request error:", err);
    } finally {
      setProcessing(null);
    }
  };

  const declineRequest = async (req: RequestItem) => {
    if (!user || processing) return;
    setProcessing(req.id);
    try {
      await restUpdateDoc("friendRequests", req.id, { status: "declined" });
    } catch (err) {
      console.error("[Elaris] Decline request error:", err);
    } finally {
      setProcessing(null);
    }
  };

  return (
    <LayoutSidebar>
      <div style={{ display: "flex", flexDirection: "column", height: "100%" }}>
        <div style={{ padding: "20px 20px 12px", borderBottom: "1px solid var(--border-subtle)", flexShrink: 0 }}>
          <h2 style={{ fontSize: 18, fontWeight: 600, color: "var(--text-primary)" }}>Friend Requests</h2>
        </div>

        <div style={{ flex: 1, overflowY: "auto", padding: "16px 12px" }}>
          {loading ? (
            <div style={{ display: "flex", justifyContent: "center", marginTop: 32 }}>
              <div style={{ width: 24, height: 24, border: "2px solid rgba(201,168,76,0.15)", borderTop: "2px solid #c9a84c", borderRadius: "50%", animation: "spin 0.8s linear infinite" }} />
            </div>
          ) : requests.length === 0 ? (
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", marginTop: 64, color: "var(--text-secondary)" }}>
              <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" style={{ marginBottom: 12, opacity: 0.4 }}>
                <path d="M18 8A6 6 0 006 8c0 7-3 9-3 9h18s-3-2-3-9" />
                <path d="M13.73 21a2 2 0 01-3.46 0" />
              </svg>
              <p style={{ fontSize: 14, fontWeight: 500 }}>No pending requests</p>
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {requests.map(req => (
                <div key={req.id} className="glass" style={{ borderRadius: 16, padding: "14px", display: "flex", alignItems: "center", gap: 12 }}>
                  <div onClick={() => navigate(`/profile/${req.from}`)} style={{ cursor: "pointer", flexShrink: 0 }}>
                    <Avatar src={req.user?.avatar} name={req.user?.displayName || "Unknown"} size={48} />
                  </div>
                  <div style={{ flex: 1, minWidth: 0, cursor: "pointer" }} onClick={() => navigate(`/profile/${req.from}`)}>
                    <div style={{ fontWeight: 600, fontSize: 14, color: "var(--text-primary)", display: "flex", alignItems: "center", gap: 6 }}>
                      {req.user?.displayName || "Unknown User"}
                      {req.user?.isPrivate && (
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="var(--text-secondary)" strokeWidth="2">
                          <rect x="3" y="11" width="18" height="11" rx="2" /><path d="M7 11V7a5 5 0 0110 0v4" />
                        </svg>
                      )}
                    </div>
                    <div style={{ fontSize: 12, color: "var(--gold)", marginTop: 2 }}>
                      {req.user?.username ? `@${req.user.username}` : ""}
                    </div>
                  </div>
                  <div style={{ display: "flex", gap: 8, flexShrink: 0 }}>
                    <button
                      onClick={() => declineRequest(req)}
                      disabled={processing === req.id}
                      className="btn-ghost"
                      style={{ padding: "8px 12px", borderRadius: 10, fontSize: 12 }}
                    >
                      Decline
                    </button>
                    <button
                      onClick={() => acceptRequest(req)}
                      disabled={processing === req.id}
                      className="btn-gold"
                      style={{ width: "auto", padding: "8px 16px", borderRadius: 10, fontSize: 12 }}
                    >
                      Accept
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </LayoutSidebar>
  );
}
