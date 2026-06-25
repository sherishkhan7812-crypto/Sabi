import { useState, useEffect } from "react";
import { useParams, useLocation } from "wouter";
import { doc, getDoc, updateDoc, serverTimestamp, setDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/contexts/AuthContext";
import { LayoutSidebar } from "@/components/Layout";

interface UserProfile {
  uid: string;
  username: string;
  displayName: string;
  bio: string;
  avatar: string;
  isPrivate: boolean;
  createdAt: any;
}

export default function Profile() {
  const { uid } = useParams<{ uid?: string }>();
  const { user, userProfile, refreshProfile } = useAuth();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [displayName, setDisplayName] = useState("");
  const [bio, setBio] = useState("");
  const [isPrivate, setIsPrivate] = useState(false);
  const [saving, setSaving] = useState(false);
  const [, navigate] = useLocation();

  const targetUid = uid || user?.uid;
  const isOwn = !uid || uid === user?.uid;

  useEffect(() => {
    const fetchProfile = async () => {
      if (!targetUid) return;
      const snap = await getDoc(doc(db, "users", targetUid));
      if (snap.exists()) {
        const data = snap.data() as UserProfile;
        setProfile(data);
        setDisplayName(data.displayName);
        setBio(data.bio || "");
        setIsPrivate(data.isPrivate);
      }
      setLoading(false);
    };
    fetchProfile();
  }, [targetUid]);

  const saveProfile = async () => {
    if (!user || !isOwn) return;
    setSaving(true);
    try {
      await updateDoc(doc(db, "users", user.uid), {
        displayName,
        bio,
        isPrivate,
      });
      await refreshProfile();
      setProfile(p => p ? { ...p, displayName, bio, isPrivate } : null);
      setEditing(false);
    } finally {
      setSaving(false);
    }
  };

  const startChat = async () => {
    if (!user || !profile) return;
    const chatId = [user.uid, profile.uid].sort().join("_");
    const chatRef = doc(db, "chats", chatId);
    const snap = await getDoc(chatRef);
    if (!snap.exists()) {
      await setDoc(chatRef, {
        members: [user.uid, profile.uid],
        lastMessage: "",
        lastAt: serverTimestamp(),
        createdAt: serverTimestamp(),
      });
    }
    navigate(`/chat/${chatId}`);
  };

  if (loading) {
    return (
      <LayoutSidebar>
        <div className="flex justify-center items-center h-full">
          <div style={{ width: 24, height: 24, border: "2px solid rgba(201,168,76,0.15)", borderTop: "2px solid #c9a84c", borderRadius: "50%", animation: "spin 0.8s linear infinite" }} />
          <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
        </div>
      </LayoutSidebar>
    );
  }

  if (!profile) {
    return (
      <LayoutSidebar>
        <div className="flex flex-col items-center justify-center h-full" style={{ color: "var(--text-secondary)" }}>
          <p>User not found</p>
        </div>
      </LayoutSidebar>
    );
  }

  return (
    <LayoutSidebar>
      <div style={{ flex: 1, overflowY: "auto" }}>
        {/* Cover */}
        <div style={{
          height: 140,
          background: "linear-gradient(135deg, rgba(201,168,76,0.15) 0%, rgba(160,120,48,0.08) 50%, rgba(8,8,8,0) 100%)",
          position: "relative",
          flexShrink: 0
        }}>
          <div style={{
            position: "absolute", inset: 0,
            backgroundImage: "radial-gradient(ellipse at 30% 50%, rgba(201,168,76,0.12) 0%, transparent 60%)"
          }} />
        </div>

        <div style={{ padding: "0 20px 24px", marginTop: -40 }}>
          {/* Avatar + actions */}
          <div className="flex items-end justify-between mb-4">
            <div
              style={{
                width: 80, height: 80,
                border: "3px solid #080808",
                borderRadius: "50%",
                background: "linear-gradient(135deg, rgba(201,168,76,0.3), rgba(201,168,76,0.1))",
                display: "flex", alignItems: "center", justifyContent: "center",
                fontSize: 28, fontWeight: 700, color: "var(--gold)"
              }}
            >
              {profile.avatar
                ? <img src={profile.avatar} alt="" style={{ width: "100%", height: "100%", borderRadius: "50%", objectFit: "cover" }} />
                : profile.displayName.charAt(0).toUpperCase()
              }
            </div>
            <div className="flex gap-2">
              {isOwn ? (
                editing ? (
                  <>
                    <button className="btn-gold" style={{ width: "auto", padding: "8px 18px", borderRadius: 10 }} onClick={saveProfile} disabled={saving}>
                      {saving ? "Saving…" : "Save"}
                    </button>
                    <button className="btn-ghost" style={{ padding: "8px 14px", borderRadius: 10 }} onClick={() => setEditing(false)}>Cancel</button>
                  </>
                ) : (
                  <button className="btn-ghost" style={{ padding: "8px 18px", borderRadius: 10 }} onClick={() => setEditing(true)}>Edit Profile</button>
                )
              ) : (
                <button className="btn-gold" style={{ width: "auto", padding: "8px 18px", borderRadius: 10 }} onClick={startChat}>Message</button>
              )}
            </div>
          </div>

          {/* Info */}
          {editing ? (
            <div className="flex flex-col gap-3">
              <div>
                <label style={{ fontSize: 11, color: "var(--text-secondary)", letterSpacing: "0.05em" }}>DISPLAY NAME</label>
                <input className="input-dark mt-1" value={displayName} onChange={e => setDisplayName(e.target.value)} />
              </div>
              <div>
                <label style={{ fontSize: 11, color: "var(--text-secondary)", letterSpacing: "0.05em" }}>BIO</label>
                <textarea
                  className="input-dark mt-1"
                  style={{ resize: "vertical", minHeight: 80, fontFamily: "inherit" }}
                  value={bio}
                  onChange={e => setBio(e.target.value)}
                  placeholder="Tell us about yourself…"
                />
              </div>
              <div className="flex items-center gap-3">
                <button
                  onClick={() => setIsPrivate(p => !p)}
                  style={{
                    width: 44, height: 24, borderRadius: 12, border: "none", cursor: "pointer",
                    background: isPrivate ? "var(--gold)" : "rgba(255,255,255,0.1)",
                    transition: "background 0.2s", position: "relative"
                  }}
                >
                  <div style={{
                    width: 18, height: 18, borderRadius: "50%", background: "#fff",
                    position: "absolute", top: 3,
                    left: isPrivate ? "calc(100% - 21px)" : 3,
                    transition: "left 0.2s"
                  }} />
                </button>
                <span style={{ fontSize: 13, color: "var(--text-secondary)" }}>Private profile</span>
              </div>
            </div>
          ) : (
            <>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 style={{ fontSize: 22, fontWeight: 700, color: "var(--text-primary)" }}>{profile.displayName}</h1>
                {profile.isPrivate && (
                  <span style={{ fontSize: 11, background: "rgba(201,168,76,0.1)", border: "1px solid var(--border-gold)", borderRadius: 999, padding: "2px 8px", color: "var(--gold)" }}>
                    Private
                  </span>
                )}
              </div>
              <p style={{ fontSize: 13, color: "var(--gold)", marginTop: 2 }}>@{profile.username}</p>
              {profile.bio && (
                <p style={{ fontSize: 14, color: "var(--text-secondary)", marginTop: 10, lineHeight: 1.6 }}>{profile.bio}</p>
              )}
            </>
          )}

          {/* Stats */}
          {!editing && (
            <div className="glass" style={{ borderRadius: 14, padding: "16px", marginTop: 20, display: "flex", justifyContent: "space-around" }}>
              {[
                { label: "Messages", value: "∞" },
                { label: "Friends", value: "—" },
                { label: "Joined", value: "2025" },
              ].map(s => (
                <div key={s.label} style={{ textAlign: "center" }}>
                  <div style={{ fontSize: 20, fontWeight: 700, color: "var(--gold)" }}>{s.value}</div>
                  <div style={{ fontSize: 11, color: "var(--text-secondary)", marginTop: 2 }}>{s.label}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </LayoutSidebar>
  );
}
