import { useState, useEffect } from "react";
import { collection, onSnapshot, orderBy, query, Timestamp } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { restAddDoc, restDeleteDoc } from "@/lib/firestoreRest";
import { useAuth } from "@/contexts/AuthContext";
import { LayoutSidebar } from "@/components/Layout";

interface SavedItem {
  id: string;
  text: string;
  from?: string;
  savedAt: any;
  isNote?: boolean;
}

export default function Saved() {
  const { user } = useAuth();
  const [items, setItems] = useState<SavedItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [noteText, setNoteText] = useState("");
  const [adding, setAdding] = useState(false);
  const [tab, setTab] = useState<"saved" | "notes">("saved");

  useEffect(() => {
    if (!user) return;
    const q = query(
      collection(db, "users", user.uid, "saved"),
      orderBy("savedAt", "desc")
    );
    const unsub = onSnapshot(q, snap => {
      setItems(snap.docs.map(d => ({ id: d.id, ...d.data() } as SavedItem)));
      setLoading(false);
    }, () => setLoading(false));
    return unsub;
  }, [user]);

  const addNote = async () => {
    if (!noteText.trim() || !user) return;
    setAdding(true);
    try {
      await restAddDoc(`users/${user.uid}/saved`, {
        text: noteText.trim(),
        savedAt: new Date().toISOString(),
        isNote: true,
      });
      setNoteText("");
    } catch (err) {
      console.error("[Elaris] addNote error:", err);
    } finally {
      setAdding(false);
    }
  };

  const deleteItem = async (id: string) => {
    if (!user) return;
    try {
      await restDeleteDoc(`users/${user.uid}/saved`, id);
    } catch (err) {
      console.error("[Elaris] deleteItem error:", err);
    }
  };

  const savedMsgs = items.filter(i => !i.isNote);
  const notes = items.filter(i => i.isNote);
  const displayed = tab === "saved" ? savedMsgs : notes;

  const formatDate = (ts: any) => {
    if (!ts) return "";
    const d = ts.toDate ? ts.toDate() : new Date(ts as string);
    if (isNaN(d.getTime())) return "";
    const diff = Date.now() - d.getTime();
    if (diff < 60000) return "just now";
    if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
    if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`;
    return d.toLocaleDateString([], { month: "short", day: "numeric" });
  };

  return (
    <LayoutSidebar>
      <div style={{ display: "flex", flexDirection: "column", height: "100%" }}>
        {/* Header */}
        <div style={{ padding: "20px 20px 0", borderBottom: "1px solid var(--border-subtle)", flexShrink: 0 }}>
          <h2 style={{ fontSize: 18, fontWeight: 600, color: "var(--text-primary)", marginBottom: 14 }}>Saved</h2>
          <div style={{ display: "flex", gap: 4, marginBottom: -1 }}>
            {(["saved", "notes"] as const).map(t => (
              <button
                key={t}
                onClick={() => setTab(t)}
                style={{
                  padding: "8px 18px", background: "none", border: "none", cursor: "pointer",
                  fontSize: 14, fontWeight: 500,
                  borderBottom: `2px solid ${tab === t ? "var(--gold)" : "transparent"}`,
                  color: tab === t ? "var(--gold)" : "var(--text-secondary)",
                  transition: "all 0.2s",
                }}
              >
                {t === "saved" ? "Saved Messages" : "My Notes"}
              </button>
            ))}
          </div>
        </div>

        {/* Note composer */}
        {tab === "notes" && (
          <div style={{ padding: "12px 16px", borderBottom: "1px solid var(--border-subtle)", flexShrink: 0 }}>
            <div style={{ display: "flex", gap: 8, alignItems: "flex-end" }}>
              <textarea
                className="input-dark"
                style={{ flex: 1, resize: "none", minHeight: 76, fontFamily: "inherit", fontSize: 13, lineHeight: 1.5 }}
                placeholder="Write a note to yourself…"
                value={noteText}
                onChange={e => setNoteText(e.target.value)}
                onKeyDown={e => {
                  if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) addNote();
                }}
              />
              <button
                className="btn-gold"
                style={{ width: "auto", padding: "0 20px", borderRadius: 12, height: 40, flexShrink: 0 }}
                onClick={addNote}
                disabled={!noteText.trim() || adding}
              >
                {adding ? "…" : "Add"}
              </button>
            </div>
            <p style={{ fontSize: 11, color: "var(--text-secondary)", marginTop: 4, opacity: 0.6 }}>
              Ctrl+Enter to add
            </p>
          </div>
        )}

        {/* List */}
        <div style={{ flex: 1, overflowY: "auto", padding: "12px 16px" }}>
          {loading ? (
            <div style={{ display: "flex", justifyContent: "center", marginTop: 32 }}>
              <div style={{ width: 24, height: 24, border: "2px solid rgba(201,168,76,0.15)", borderTop: "2px solid #c9a84c", borderRadius: "50%", animation: "spin 0.8s linear infinite" }} />
              <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
            </div>
          ) : displayed.length === 0 ? (
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", marginTop: 48, color: "var(--text-secondary)" }}>
              <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" style={{ marginBottom: 12, opacity: 0.4 }}>
                <path d="M19 21l-7-5-7 5V5a2 2 0 012-2h10a2 2 0 012 2z" />
              </svg>
              <p style={{ fontSize: 14, fontWeight: 500 }}>
                {tab === "saved" ? "No saved messages yet" : "No notes yet"}
              </p>
              <p style={{ fontSize: 12, marginTop: 4, opacity: 0.6 }}>
                {tab === "saved" ? "Save messages from any chat" : "Write your first note above"}
              </p>
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {displayed.map(item => (
                <div
                  key={item.id}
                  className="glass"
                  style={{ borderRadius: 14, padding: "14px 16px" }}
                >
                  <p style={{ fontSize: 14, color: "var(--text-primary)", lineHeight: 1.65 }}>
                    {item.text}
                  </p>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: 10 }}>
                    <div style={{ fontSize: 11, color: "var(--text-secondary)" }}>
                      {item.from && (
                        <span style={{ marginRight: 6, color: "var(--gold)" }}>{item.from}</span>
                      )}
                      {formatDate(item.savedAt)}
                    </div>
                    <button
                      onClick={() => deleteItem(item.id)}
                      style={{ background: "none", border: "none", cursor: "pointer", color: "var(--text-secondary)", padding: 4, borderRadius: 6, display: "flex", alignItems: "center" }}
                      title="Delete"
                    >
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <polyline points="3 6 5 6 21 6" />
                        <path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6" />
                        <path d="M10 11v6M14 11v6" />
                      </svg>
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
