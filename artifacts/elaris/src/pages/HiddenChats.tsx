import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { collection, query, where, onSnapshot } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { restGetDoc, restUpdateDoc } from "@/lib/firestoreRest";
import { useAuth } from "@/contexts/AuthContext";
import { LayoutSidebar } from "@/components/Layout";
import { ChatListItem } from "@/components/ChatListItem";

interface ChatPreview {
  id: string;
  otherUid: string;
  otherName: string;
  otherUsername: string;
  otherAvatar: string;
  lastMessage: string;
  lastAt: any;
  unread: number;
}

function PinPad({
  title, subtitle, onConfirm, confirmLabel = "Unlock",
}: {
  title: string; subtitle: string; onConfirm(pin: string): void; confirmLabel?: string;
}) {
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");

  const press = (d: string) => {
    if (pin.length >= 4) return;
    const next = pin + d;
    setPin(next);
    setError("");
    if (next.length === 4) {
      onConfirm(next);
      setPin("");
    }
  };

  const del = () => setPin(p => p.slice(0, -1));

  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", padding: "32px 24px", gap: 28, maxWidth: 320, margin: "0 auto" }}>
      <div style={{ textAlign: "center" }}>
        <div style={{
          width: 56, height: 56, borderRadius: 18, margin: "0 auto 16px",
          background: "rgba(201,168,76,0.1)", border: "1px solid var(--border-gold)",
          display: "flex", alignItems: "center", justifyContent: "center",
        }}>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="var(--gold)" strokeWidth="1.8">
            <rect x="3" y="11" width="18" height="11" rx="2" /><path d="M7 11V7a5 5 0 0110 0v4" />
          </svg>
        </div>
        <h2 style={{ fontSize: 20, fontWeight: 700, color: "var(--text-primary)", marginBottom: 6 }}>{title}</h2>
        <p style={{ fontSize: 13, color: "var(--text-secondary)" }}>{subtitle}</p>
      </div>

      {/* Dots */}
      <div style={{ display: "flex", gap: 16 }}>
        {[0, 1, 2, 3].map(i => (
          <div key={i} style={{
            width: 16, height: 16, borderRadius: "50%",
            background: pin.length > i ? "var(--gold)" : "rgba(255,255,255,0.12)",
            border: `1.5px solid ${pin.length > i ? "var(--gold)" : "rgba(255,255,255,0.2)"}`,
            transition: "background 0.15s, border-color 0.15s",
          }} />
        ))}
      </div>

      {error && (
        <p style={{ fontSize: 12, color: "#f87171", textAlign: "center", margin: "-8px 0" }}>{error}</p>
      )}

      {/* Keypad */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 12 }}>
        {["1","2","3","4","5","6","7","8","9","","0","⌫"].map((d, i) => {
          if (!d) return <div key={i} />;
          return (
            <button
              key={i}
              onClick={() => d === "⌫" ? del() : press(d)}
              style={{
                width: 72, height: 72, borderRadius: 18,
                background: d === "⌫" ? "rgba(248,113,113,0.06)" : "rgba(255,255,255,0.05)",
                border: `1px solid ${d === "⌫" ? "rgba(248,113,113,0.15)" : "rgba(255,255,255,0.08)"}`,
                color: d === "⌫" ? "#f87171" : "var(--text-primary)",
                fontSize: d === "⌫" ? 18 : 22, fontWeight: 500, cursor: "pointer",
                transition: "background 0.1s, transform 0.1s",
              }}
              onMouseDown={e => (e.currentTarget.style.transform = "scale(0.94)")}
              onMouseUp={e => (e.currentTarget.style.transform = "scale(1)")}
            >
              {d}
            </button>
          );
        })}
      </div>
      <p style={{ fontSize: 11, color: "var(--text-secondary)", textAlign: "center" }}>{confirmLabel}</p>
    </div>
  );
}

function SetPinFlow({ onDone }: { onDone(pin: string): void }) {
  const [step, setStep] = useState<"set" | "confirm">("set");
  const [firstPin, setFirstPin] = useState("");
  const [error, setError] = useState("");

  const handleFirst = (p: string) => { setFirstPin(p); setStep("confirm"); };
  const handleConfirm = (p: string) => {
    if (p !== firstPin) {
      setError("PINs don't match. Try again.");
      setStep("set");
      setFirstPin("");
      return;
    }
    onDone(p);
  };

  return (
    <div>
      {error && <p style={{ textAlign: "center", color: "#f87171", fontSize: 13, paddingTop: 24 }}>{error}</p>}
      {step === "set"
        ? <PinPad title="Create PIN" subtitle="Choose a 4-digit PIN to protect your hidden chats" onConfirm={handleFirst} confirmLabel="Enter PIN" />
        : <PinPad title="Confirm PIN" subtitle="Enter the same PIN again to confirm" onConfirm={handleConfirm} confirmLabel="Confirm PIN" />
      }
    </div>
  );
}

export default function HiddenChats() {
  const { user, userProfile, refreshProfile } = useAuth();
  const [, navigate] = useLocation();
  const [unlocked, setUnlocked] = useState(false);
  const [chats, setChats] = useState<ChatPreview[]>([]);
  const [loading, setLoading] = useState(true);
  const [wrongPin, setWrongPin] = useState(false);
  const [settingPin, setSettingPin] = useState(false);
  const [changingPin, setChangingPin] = useState(false);

  const hiddenPin: string = (userProfile as any)?.hiddenPin || "";
  const hiddenChatIds: string[] = (userProfile as any)?.hiddenChats || [];

  const handleUnlock = async (pin: string) => {
    if (pin === hiddenPin) { setUnlocked(true); setWrongPin(false); }
    else setWrongPin(true);
  };

  const handleSetPin = async (pin: string) => {
    if (!user) return;
    await restUpdateDoc("users", user.uid, { hiddenPin: pin });
    await refreshProfile();
    setUnlocked(true);
    setSettingPin(false);
  };

  const unhideChat = async (chatId: string) => {
    if (!user) return;
    const updated = hiddenChatIds.filter(id => id !== chatId);
    await restUpdateDoc("users", user.uid, { hiddenChats: updated });
    await refreshProfile();
  };

  useEffect(() => {
    if (!unlocked || !user) return;
    if (hiddenChatIds.length === 0) { setLoading(false); setChats([]); return; }
    const q = query(collection(db, "chats"), where("members", "array-contains", user.uid));
    const unsub = onSnapshot(q, async snap => {
      const results: ChatPreview[] = [];
      const fetchTasks = snap.docs
        .filter(d => hiddenChatIds.includes(d.id))
        .map(async d => {
          const data = d.data();
          const otherUid = (data.members as string[])?.find(m => m !== user.uid);
          if (!otherUid) return;
          const other = await restGetDoc("users", otherUid).catch(() => null);
          results.push({
            id: d.id, otherUid,
            otherName: (other?.displayName as string) || "Unknown",
            otherUsername: (other?.username as string) || "",
            otherAvatar: (other?.avatar as string) || "",
            lastMessage: (data.lastMessage as string) || "",
            lastAt: data.lastAt ?? null,
            unread: (data[`unread_${user.uid}`] as number) || 0,
          });
        });
      await Promise.all(fetchTasks);
      setChats(results);
      setLoading(false);
    }, () => setLoading(false));
    return unsub;
  }, [unlocked, user, hiddenChatIds.join(",")]);

  return (
    <LayoutSidebar>
      <div style={{ display: "flex", flexDirection: "column", height: "100%" }}>
        {/* Header */}
        <div style={{ padding: "12px 16px", borderBottom: "1px solid var(--border-subtle)", flexShrink: 0, display: "flex", alignItems: "center", gap: 10 }}>
          <button onClick={() => navigate("/")} style={{ background: "none", border: "none", cursor: "pointer", color: "var(--text-secondary)", padding: 6, borderRadius: 10, display: "flex" }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M19 12H5M12 5l-7 7 7 7" /></svg>
          </button>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--gold)" strokeWidth="2">
              <rect x="3" y="11" width="18" height="11" rx="2" /><path d="M7 11V7a5 5 0 0110 0v4" />
            </svg>
            <h2 style={{ fontSize: 17, fontWeight: 600, color: "var(--text-primary)" }}>Hidden Chats</h2>
          </div>
          {unlocked && hiddenPin && (
            <button
              onClick={() => setChangingPin(true)}
              style={{ marginLeft: "auto", background: "none", border: "none", cursor: "pointer", color: "var(--text-secondary)", fontSize: 12, padding: "6px 10px", borderRadius: 8 }}
            >
              Change PIN
            </button>
          )}
        </div>

        {/* Content */}
        <div style={{ flex: 1, overflowY: "auto" }}>
          {!hiddenPin && !unlocked ? (
            /* No PIN yet */
            settingPin ? (
              <SetPinFlow onDone={handleSetPin} />
            ) : (
              <div style={{ display: "flex", flexDirection: "column", alignItems: "center", padding: "48px 24px", gap: 20, textAlign: "center" }}>
                <div style={{ width: 64, height: 64, borderRadius: 20, background: "rgba(201,168,76,0.1)", border: "1px solid var(--border-gold)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="var(--gold)" strokeWidth="1.6">
                    <rect x="3" y="11" width="18" height="11" rx="2" /><path d="M7 11V7a5 5 0 0110 0v4" />
                  </svg>
                </div>
                <div>
                  <h3 style={{ fontSize: 18, fontWeight: 700, color: "var(--text-primary)", marginBottom: 8 }}>Set up Hidden Chats</h3>
                  <p style={{ fontSize: 13, color: "var(--text-secondary)", lineHeight: 1.6 }}>
                    Create a 4-digit PIN to protect your private conversations. Hidden chats won't appear in your main chat list.
                  </p>
                </div>
                <button className="btn-gold" style={{ width: "auto", padding: "12px 28px", borderRadius: 14 }} onClick={() => setSettingPin(true)}>
                  Set Up PIN
                </button>
              </div>
            )
          ) : !unlocked ? (
            /* PIN entry */
            <div>
              {wrongPin && (
                <p style={{ textAlign: "center", color: "#f87171", fontSize: 13, paddingTop: 20 }}>Incorrect PIN. Try again.</p>
              )}
              {changingPin ? (
                <SetPinFlow onDone={handleSetPin} />
              ) : (
                <PinPad title="Hidden Chats" subtitle="Enter your PIN to unlock" onConfirm={handleUnlock} confirmLabel="Enter PIN to unlock" />
              )}
            </div>
          ) : changingPin ? (
            <SetPinFlow onDone={handleSetPin} />
          ) : (
            /* Unlocked — show chats */
            <div>
              {loading ? (
                <div style={{ display: "flex", justifyContent: "center", marginTop: 32 }}>
                  <div style={{ width: 24, height: 24, border: "2px solid rgba(201,168,76,0.15)", borderTop: "2px solid var(--gold)", borderRadius: "50%", animation: "spin 0.8s linear infinite" }} />
                  <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
                </div>
              ) : chats.length === 0 ? (
                <div style={{ display: "flex", flexDirection: "column", alignItems: "center", paddingTop: 64, color: "var(--text-secondary)", gap: 10, textAlign: "center", padding: "64px 24px" }}>
                  <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.2" style={{ opacity: 0.3 }}>
                    <rect x="3" y="11" width="18" height="11" rx="2" /><path d="M7 11V7a5 5 0 0110 0v4" />
                  </svg>
                  <p style={{ fontSize: 14, fontWeight: 500 }}>No hidden chats yet</p>
                  <p style={{ fontSize: 12, opacity: 0.6 }}>Long-press any chat on the main screen and choose "Hide"</p>
                </div>
              ) : (
                <div style={{ padding: "8px 12px" }}>
                  <p style={{ fontSize: 11, color: "var(--text-secondary)", padding: "8px 4px 4px", letterSpacing: "0.06em", fontWeight: 600, textTransform: "uppercase" }}>
                    {chats.length} hidden chat{chats.length !== 1 ? "s" : ""}
                  </p>
                  {chats.map(chat => (
                    <div key={chat.id} style={{ position: "relative", display: "flex", alignItems: "center" }}>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <ChatListItem
                          otherUid={chat.otherUid}
                          otherName={chat.otherName}
                          otherAvatar={chat.otherAvatar}
                          lastMessage={chat.lastMessage}
                          lastAt={chat.lastAt}
                          unread={chat.unread}
                          onClick={() => navigate(`/chat/${chat.id}`)}
                        />
                      </div>
                      <button
                        onClick={() => unhideChat(chat.id)}
                        style={{
                          background: "rgba(201,168,76,0.1)", border: "1px solid var(--border-gold)",
                          borderRadius: 10, padding: "6px 12px", cursor: "pointer",
                          color: "var(--gold)", fontSize: 11, fontWeight: 600,
                          flexShrink: 0, marginRight: 8,
                        }}
                      >
                        Unhide
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </LayoutSidebar>
  );
}
