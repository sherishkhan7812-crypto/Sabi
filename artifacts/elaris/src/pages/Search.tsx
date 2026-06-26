import { useState } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/contexts/AuthContext";
import { restQuery } from "@/lib/firestoreRest";
import { Avatar } from "@/components/Avatar";
import { LayoutSidebar } from "@/components/Layout";

interface UserResult {
  id: string;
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
      const lower = val.toLowerCase();
      const docs = await restQuery(
        "users",
        [
          { field: "username", op: "GREATER_THAN_OR_EQUAL", value: lower },
          { field: "username", op: "LESS_THAN_OR_EQUAL", value: lower + "\uf8ff" },
        ],
        { orderBy: { field: "username", direction: "ASCENDING" }, limit: 20 }
      );
      const found: UserResult[] = docs
        .filter(d => d.id !== user?.uid)
        .map(d => ({ ...(d as any), uid: d.id }));
      setResults(found);
    } catch (err) {
      console.error("[Elaris] Search error:", err);
      setResults([]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <LayoutSidebar>
      <div style={{ display: "flex", flexDirection: "column", height: "100%" }}>
        {/* Header */}
        <div style={{ padding: "20px 20px 12px", borderBottom: "1px solid var(--border-subtle)", flexShrink: 0 }}>
          <h2 style={{ fontSize: 18, fontWeight: 600, color: "var(--text-primary)", marginBottom: 12 }}>Find People</h2>
          <div style={{ position: "relative" }}>
            <svg style={{ position: "absolute", left: 14, top: "50%", transform: "translateY(-50%)", color: "var(--text-secondary)" }}
              width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="11" cy="11" r="8" /><path d="m21 21-4.35-4.35" />
            </svg>
            <input
              className="input-dark"
              style={{ paddingLeft: 40 }}
              placeholder="Search by @username…"
              value={searchQuery}
              onChange={e => handleSearch(e.target.value)}
              autoFocus
              autoComplete="off"
            />
          </div>
        </div>

        <div style={{ flex: 1, overflowY: "auto", padding: 12 }}>
          {/* Loading */}
          {loading && (
            <div style={{ display: "flex", justifyContent: "center", marginTop: 32 }}>
              <div style={{ width: 24, height: 24, border: "2px solid rgba(201,168,76,0.15)", borderTop: "2px solid #c9a84c", borderRadius: "50%", animation: "spin 0.8s linear infinite" }} />
              <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
            </div>
          )}

          {/* No results */}
          {!loading && results.length === 0 && searchQuery.length > 1 && (
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", marginTop: 48, color: "var(--text-secondary)" }}>
              <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" style={{ marginBottom: 10, opacity: 0.4 }}>
                <circle cx="11" cy="11" r="8" /><path d="m21 21-4.35-4.35" />
              </svg>
              <p style={{ fontSize: 14 }}>No users found for "<strong style={{ color: "var(--text-primary)" }}>@{searchQuery}</strong>"</p>
              <p style={{ fontSize: 12, marginTop: 4, opacity: 0.6 }}>Try a different username</p>
            </div>
          )}

          {/* Results */}
          {!loading && results.length > 0 && (
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {results.map(u => (
                <div
                  key={u.uid}
                  className="glass"
                  style={{ borderRadius: 16, padding: "14px 16px", display: "flex", alignItems: "center", gap: 14, cursor: "pointer", transition: "border-color 0.15s" }}
                  onClick={() => navigate(`/profile/${u.uid}`)}
                >
                  <Avatar src={u.avatar} name={u.displayName} size={46} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                      <span style={{ fontWeight: 600, fontSize: 14, color: "var(--text-primary)" }}>{u.displayName}</span>
                      {u.isPrivate && (
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="var(--text-secondary)" strokeWidth="2">
                          <rect x="3" y="11" width="18" height="11" rx="2" /><path d="M7 11V7a5 5 0 0110 0v4" />
                        </svg>
                      )}
                    </div>
                    <div style={{ fontSize: 12, color: "var(--gold)", marginTop: 2 }}>@{u.username}</div>
                    {u.bio && (
                      <div style={{ fontSize: 12, color: "var(--text-secondary)", marginTop: 3, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {u.bio}
                      </div>
                    )}
                  </div>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--text-secondary)" strokeWidth="2" style={{ flexShrink: 0 }}>
                    <path d="M9 18l6-6-6-6" />
                  </svg>
                </div>
              ))}
            </div>
          )}

          {/* Empty state */}
          {!searchQuery && (
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", marginTop: 64, color: "var(--text-secondary)" }}>
              <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.2" style={{ marginBottom: 12, opacity: 0.3 }}>
                <circle cx="11" cy="11" r="8" /><path d="m21 21-4.35-4.35" />
              </svg>
              <p style={{ fontSize: 14, fontWeight: 500 }}>Search for people</p>
              <p style={{ fontSize: 12, marginTop: 4, opacity: 0.6 }}>Type a username to find users</p>
            </div>
          )}
        </div>
      </div>
    </LayoutSidebar>
  );
}
