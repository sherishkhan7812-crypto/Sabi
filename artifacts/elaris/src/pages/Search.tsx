import { useState } from "react";
import { useLocation } from "wouter";
import {
  collection, query, where, getDocs, orderBy,
  startAt, endAt, doc, setDoc, getDoc, serverTimestamp
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/contexts/AuthContext";
import { Avatar } from "@/components/Avatar";
import { LayoutSidebar } from "@/components/Layout";

interface UserResult {
  uid: string;
  username: string;
  displayName: string;
  avatar: string;
  bio: string;
  isPrivate: boolean;
}

export default function Search() {
  const { user } = useAuth();
  const [searchQuery, setSearchQuery] = useState("");
  const [results, setResults] = useState<UserResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [, navigate] = useLocation();

  const handleSearch = async (val: string) => {
    setSearchQuery(val);
    if (!val.trim() || val.length < 2) { setResults([]); return; }
    setLoading(true);
    try {
      const q = query(
        collection(db, "users"),
        where("username", ">=", val.toLowerCase()),
        where("username", "<=", val.toLowerCase() + "\uf8ff"),
        orderBy("username")
      );
      const snap = await getDocs(q);
      const found: UserResult[] = [];
      snap.forEach(d => {
        if (d.id !== user?.uid) {
          const data = d.data() as UserResult;
          found.push({ ...data, uid: d.id });
        }
      });
      setResults(found);
    } finally {
      setLoading(false);
    }
  };

  const startChat = async (otherUid: string) => {
    if (!user) return;
    const chatId = [user.uid, otherUid].sort().join("_");
    const chatRef = doc(db, "chats", chatId);
    const snap = await getDoc(chatRef);
    if (!snap.exists()) {
      await setDoc(chatRef, {
        members: [user.uid, otherUid],
        lastMessage: "",
        lastAt: serverTimestamp(),
        createdAt: serverTimestamp(),
      });
    }
    navigate(`/chat/${chatId}`);
  };

  return (
    <LayoutSidebar>
      <div className="flex flex-col h-full">
        <div style={{ padding: "20px 20px 12px", borderBottom: "1px solid var(--border-subtle)" }}>
          <h2 style={{ fontSize: 18, fontWeight: 600, color: "var(--text-primary)", marginBottom: 12 }}>Find People</h2>
          <div className="relative">
            <svg style={{ position: "absolute", left: 14, top: "50%", transform: "translateY(-50%)", color: "var(--text-secondary)" }} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="11" cy="11" r="8" /><path d="m21 21-4.35-4.35" />
            </svg>
            <input
              className="input-dark"
              style={{ paddingLeft: 40 }}
              placeholder="Search by username…"
              value={searchQuery}
              onChange={e => handleSearch(e.target.value)}
              autoFocus
            />
          </div>
        </div>

        <div style={{ flex: 1, overflowY: "auto", padding: "12px" }}>
          {loading ? (
            <div className="flex justify-center mt-8">
              <div style={{ width: 24, height: 24, border: "2px solid rgba(201,168,76,0.15)", borderTop: "2px solid #c9a84c", borderRadius: "50%", animation: "spin 0.8s linear infinite" }} />
              <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
            </div>
          ) : results.length === 0 && searchQuery.length > 1 ? (
            <div className="flex flex-col items-center mt-12" style={{ color: "var(--text-secondary)" }}>
              <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" style={{ marginBottom: 10, opacity: 0.4 }}>
                <circle cx="11" cy="11" r="8" /><path d="m21 21-4.35-4.35" />
              </svg>
              <p style={{ fontSize: 14 }}>No users found</p>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              {results.map(u => (
                <div
                  key={u.uid}
                  className="glass"
                  style={{ borderRadius: 14, padding: "14px 16px", display: "flex", alignItems: "center", gap: 12, cursor: "pointer" }}
                  onClick={() => startChat(u.uid)}
                >
                  <Avatar src={u.avatar} name={u.displayName} size={46} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 600, fontSize: 14, color: "var(--text-primary)" }}>{u.displayName}</div>
                    <div style={{ fontSize: 12, color: "var(--gold)", marginTop: 1 }}>@{u.username}</div>
                    {u.bio && <div style={{ fontSize: 12, color: "var(--text-secondary)", marginTop: 3, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{u.bio}</div>}
                  </div>
                  {u.isPrivate && (
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--text-secondary)" strokeWidth="2">
                      <rect x="3" y="11" width="18" height="11" rx="2" ry="2" /><path d="M7 11V7a5 5 0 0110 0v4" />
                    </svg>
                  )}
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--gold)" strokeWidth="2">
                    <path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z" />
                  </svg>
                </div>
              ))}
            </div>
          )}

          {!searchQuery && (
            <div className="flex flex-col items-center mt-16" style={{ color: "var(--text-secondary)" }}>
              <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.2" style={{ marginBottom: 12, opacity: 0.3 }}>
                <circle cx="11" cy="11" r="8" /><path d="m21 21-4.35-4.35" />
              </svg>
              <p style={{ fontSize: 14, fontWeight: 500 }}>Search for people</p>
              <p style={{ fontSize: 12, marginTop: 4, opacity: 0.6 }}>Type a username to find friends</p>
            </div>
          )}
        </div>
      </div>
    </LayoutSidebar>
  );
}
