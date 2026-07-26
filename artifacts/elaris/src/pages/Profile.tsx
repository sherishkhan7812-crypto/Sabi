import { useState, useEffect } from "react";
import { useParams, useLocation } from "wouter";
import { useAuth } from "@/contexts/AuthContext";
import { restGetDoc, restUpdateDoc, restDocExists, restSetDoc, restDeleteDoc } from "@/lib/firestoreRest";
import { LayoutSidebar } from "@/components/Layout";

interface UserProfile {
  uid: string;
  username: string;
  displayName: string;
  bio: string;
  avatar: string;
  isPrivate: boolean;
  createdAt: any;
  email?: string;
  friends?: string[];
  mood?: string;
  moodLabel?: string;
  relationshipStatus?: string;
  availability?: string;
  availabilityText?: string;
}

// ── Mood System (30+ moods in categories) ────────────────────────────────────
export const MOOD_CATEGORIES = [
  {
    label: "❤️ Love",
    moods: [
      { emoji: "🥰", label: "Loved" },
      { emoji: "😘", label: "Kissing" },
      { emoji: "😍", label: "Admiring You" },
      { emoji: "🤗", label: "Need Hug" },
      { emoji: "💕", label: "Affectionate" },
      { emoji: "❤️", label: "Missing You" },
      { emoji: "💖", label: "Romantic" },
      { emoji: "🫶", label: "Want Attention" },
    ],
  },
  {
    label: "😊 Happy",
    moods: [
      { emoji: "😊", label: "Happy" },
      { emoji: "😄", label: "Excited" },
      { emoji: "🤩", label: "Amazed" },
      { emoji: "🥳", label: "Celebrating" },
      { emoji: "🎉", label: "Party Mood" },
      { emoji: "😌", label: "Peaceful" },
    ],
  },
  {
    label: "😢 Sad",
    moods: [
      { emoji: "😔", label: "Sad" },
      { emoji: "🥺", label: "Miss You" },
      { emoji: "😭", label: "Crying" },
      { emoji: "💔", label: "Heartbroken" },
      { emoji: "😞", label: "Lonely" },
    ],
  },
  {
    label: "😴 Rest",
    moods: [
      { emoji: "😴", label: "Sleeping" },
      { emoji: "🛌", label: "Resting" },
      { emoji: "🌙", label: "Going to Sleep" },
      { emoji: "☀️", label: "Just Woke Up" },
    ],
  },
  {
    label: "😡 Mood",
    moods: [
      { emoji: "😠", label: "Angry" },
      { emoji: "😤", label: "Frustrated" },
      { emoji: "🙄", label: "Annoyed" },
      { emoji: "😑", label: "Silent Mood" },
    ],
  },
  {
    label: "📚 Busy",
    moods: [
      { emoji: "📚", label: "Studying" },
      { emoji: "💼", label: "Working" },
      { emoji: "📝", label: "Focus Mode" },
      { emoji: "⏳", label: "Busy" },
      { emoji: "🚗", label: "Travelling" },
      { emoji: "🏠", label: "At Home" },
      { emoji: "🍽️", label: "Eating" },
      { emoji: "🎮", label: "Gaming" },
      { emoji: "🎬", label: "Watching Movie" },
      { emoji: "🎵", label: "Listening Music" },
    ],
  },
];

// ── Relationship Statuses ─────────────────────────────────────────────────────
export const RELATIONSHIP_STATUSES = [
  { emoji: "❤️", label: "Partner" },
  { emoji: "💍", label: "Fiancé" },
  { emoji: "💕", label: "Soulmate" },
  { emoji: "💛", label: "Best Friend" },
  { emoji: "🤝", label: "Friend" },
  { emoji: "✨", label: "Close Person" },
  { emoji: "👨‍👩‍👧", label: "Family" },
  { emoji: "💼", label: "Colleague" },
  { emoji: "😂", label: "Just Friends" },
  { emoji: "😤", label: "Fighting" },
  { emoji: "💔", label: "Break Time" },
  { emoji: "🤍", label: "Unknown" },
];

// ── Availability Statuses ─────────────────────────────────────────────────────
export const AVAILABILITY_OPTIONS = [
  { emoji: "🟢", label: "Online", color: "#22c55e" },
  { emoji: "⚪", label: "Offline", color: "#6b7280" },
  { emoji: "🌙", label: "Sleeping", color: "#6366f1" },
  { emoji: "📚", label: "Studying", color: "#f59e0b" },
  { emoji: "💼", label: "Working", color: "#3b82f6" },
  { emoji: "🚗", label: "Travelling", color: "#8b5cf6" },
  { emoji: "🏠", label: "Home", color: "#10b981" },
  { emoji: "🛍️", label: "Shopping", color: "#ec4899" },
  { emoji: "🍽️", label: "Eating", color: "#f97316" },
  { emoji: "🎮", label: "Gaming", color: "#06b6d4" },
  { emoji: "🎬", label: "Watching Movie", color: "#a855f7" },
  { emoji: "🎵", label: "Listening Music", color: "#14b8a6" },
  { emoji: "🏋️", label: "Gym", color: "#84cc16" },
  { emoji: "🙏", label: "Praying", color: "#d97706" },
  { emoji: "📞", label: "On Call", color: "#0ea5e9" },
  { emoji: "✈️", label: "Vacation", color: "#7c3aed" },
  { emoji: "🔕", label: "Do Not Disturb", color: "#ef4444" },
];

function formatJoinDate(createdAt: any): string {
  if (!createdAt) return "Unknown";
  try {
    const d = new Date(createdAt);
    if (isNaN(d.getTime())) return "Unknown";
    return d.toLocaleDateString("en-US", { month: "long", year: "numeric" });
  } catch { return "Unknown"; }
}

function AvatarCircle({ src, name, size, fontSize }: { src?: string; name: string; size: number; fontSize: number }) {
  const initial = name?.trim().charAt(0).toUpperCase() || "?";
  return (
    <div style={{
      width: size, height: size, borderRadius: "50%", flexShrink: 0,
      background: src ? "transparent" : "linear-gradient(135deg, color-mix(in srgb, var(--gold) 35%, transparent), color-mix(in srgb, var(--gold) 15%, transparent))",
      border: "2.5px solid var(--border-gold)",
      display: "flex", alignItems: "center", justifyContent: "center",
      fontSize, fontWeight: 700, color: "var(--gold)", overflow: "hidden",
      boxShadow: "0 0 24px color-mix(in srgb, var(--gold) 12%, transparent)",
    }}>
      {src ? <img src={src} alt={name} style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : initial}
    </div>
  );
}

// Mood picker overlay
function MoodPicker({ value, onChange, onClose }: { value: string; onChange: (emoji: string, label: string) => void; onClose: () => void }) {
  const [search, setSearch] = useState("");
  const flat = MOOD_CATEGORIES.flatMap(c => c.moods);
  const filtered = search ? flat.filter(m => m.label.toLowerCase().includes(search.toLowerCase()) || m.emoji.includes(search)) : null;

  return (
    <div style={{
      position: "fixed", inset: 0, background: "rgba(0,0,0,0.7)", backdropFilter: "blur(8px)",
      zIndex: 200, display: "flex", alignItems: "flex-end", justifyContent: "center",
    }} onClick={onClose}>
      <div
        style={{ background: "var(--bg-secondary)", borderRadius: "20px 20px 0 0", width: "100%", maxWidth: 480, padding: "20px 16px", maxHeight: "70vh", overflow: "hidden", display: "flex", flexDirection: "column" }}
        onClick={e => e.stopPropagation()}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
          <h3 style={{ fontSize: 16, fontWeight: 700, color: "var(--text-primary)" }}>How are you feeling?</h3>
          <button onClick={onClose} style={{ background: "none", border: "none", color: "var(--text-secondary)", cursor: "pointer", fontSize: 18 }}>✕</button>
        </div>
        <input
          className="input-dark"
          style={{ marginBottom: 12, padding: "9px 14px", fontSize: 13 }}
          placeholder="Search moods…"
          value={search}
          onChange={e => setSearch(e.target.value)}
          autoFocus
        />
        <div style={{ overflowY: "auto", flex: 1 }}>
          {/* Clear mood */}
          <button
            onClick={() => { onChange("", ""); onClose(); }}
            style={{ display: "flex", alignItems: "center", gap: 10, width: "100%", padding: "8px 12px", background: !value ? "color-mix(in srgb, var(--gold) 10%, transparent)" : "none", border: `1px solid ${!value ? "var(--border-gold)" : "transparent"}`, borderRadius: 10, cursor: "pointer", color: "var(--text-secondary)", fontSize: 14, marginBottom: 8 }}
          >
            <span style={{ fontSize: 20 }}>🤍</span> No mood
          </button>
          {filtered ? (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 6 }}>
              {filtered.map(m => (
                <button key={m.emoji + m.label} onClick={() => { onChange(m.emoji, m.label); onClose(); }}
                  style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4, padding: "10px 4px", background: value === m.emoji ? "color-mix(in srgb, var(--gold) 15%, transparent)" : "var(--bg-card)", border: `1px solid ${value === m.emoji ? "var(--border-gold)" : "transparent"}`, borderRadius: 12, cursor: "pointer" }}
                >
                  <span style={{ fontSize: 26 }}>{m.emoji}</span>
                  <span style={{ fontSize: 10, color: "var(--text-secondary)", textAlign: "center", lineHeight: 1.2 }}>{m.label}</span>
                </button>
              ))}
            </div>
          ) : (
            MOOD_CATEGORIES.map(cat => (
              <div key={cat.label} style={{ marginBottom: 16 }}>
                <p style={{ fontSize: 11, color: "var(--text-secondary)", fontWeight: 700, letterSpacing: "0.06em", marginBottom: 8, paddingLeft: 4 }}>{cat.label}</p>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 6 }}>
                  {cat.moods.map(m => (
                    <button key={m.emoji + m.label} onClick={() => { onChange(m.emoji, m.label); onClose(); }}
                      style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4, padding: "10px 4px", background: value === m.emoji ? "color-mix(in srgb, var(--gold) 15%, transparent)" : "var(--bg-card)", border: `1px solid ${value === m.emoji ? "var(--border-gold)" : "transparent"}`, borderRadius: 12, cursor: "pointer" }}
                    >
                      <span style={{ fontSize: 24 }}>{m.emoji}</span>
                      <span style={{ fontSize: 10, color: "var(--text-secondary)", textAlign: "center", lineHeight: 1.2 }}>{m.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

export default function Profile() {
  const { uid } = useParams<{ uid?: string }>();
  const { user, userProfile, refreshProfile } = useAuth();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(false);

  const [displayName, setDisplayName] = useState("");
  const [username, setUsername] = useState("");
  const [bio, setBio] = useState("");
  const [isPrivate, setIsPrivate] = useState(false);
  const [mood, setMood] = useState("");
  const [moodLabel, setMoodLabel] = useState("");
  const [relationshipStatus, setRelationshipStatus] = useState("");
  const [availability, setAvailability] = useState("");
  const [availabilityText, setAvailabilityText] = useState("");

  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [startingChat, setStartingChat] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [showMoodPicker, setShowMoodPicker] = useState(false);
  const [, navigate] = useLocation();

  const [relationship, setRelationship] = useState<"none" | "friends" | "sent" | "received">("none");
  const [requestId, setRequestId] = useState<string | null>(null);

  const targetUid = uid || user?.uid;
  const isOwn = !uid || uid === user?.uid;

  useEffect(() => {
    setLoading(true);
    setError("");
    setEditing(false);
    setSaveError("");

    if (!targetUid || !user) {
      setError("Not logged in.");
      setLoading(false);
      return;
    }

    const applyProfile = (p: UserProfile) => {
      setProfile(p);
      setDisplayName(p.displayName ?? "");
      setUsername(p.username ?? "");
      setBio(p.bio ?? "");
      setIsPrivate(p.isPrivate ?? false);
      setMood(p.mood ?? "");
      setMoodLabel(p.moodLabel ?? "");
      setRelationshipStatus(p.relationshipStatus ?? "");
      setAvailability(p.availability ?? "");
      setAvailabilityText(p.availabilityText ?? "");
    };

    if (isOwn && userProfile) {
      applyProfile(userProfile as unknown as UserProfile);
      setLoading(false);
    }

    restGetDoc("users", targetUid)
      .then(async data => {
        if (data) {
          const p = data as unknown as UserProfile;
          if (isOwn) {
            applyProfile(p);
          } else {
            setProfile(p);
            const myProfile = await restGetDoc("users", user.uid);
            const myFriends = (myProfile?.friends as string[]) || [];
            if (myFriends.includes(targetUid)) {
              setRelationship("friends");
            } else {
              const r1 = await restGetDoc("friendRequests", `${user.uid}_${targetUid}`);
              if (r1 && r1.status === "pending") {
                setRelationship("sent"); setRequestId(`${user.uid}_${targetUid}`);
              } else {
                const r2 = await restGetDoc("friendRequests", `${targetUid}_${user.uid}`);
                if (r2 && r2.status === "pending") {
                  setRelationship("received"); setRequestId(`${targetUid}_${user.uid}`);
                } else {
                  setRelationship("none");
                }
              }
            }
          }
        } else if (!isOwn) {
          setError("User not found.");
        }
      })
      .catch(err => { console.error("[Elaris] Profile fetch error:", err); if (!isOwn) setError("Could not load profile."); })
      .finally(() => setLoading(false));
  }, [targetUid, user, userProfile, isOwn]);

  const cancelEdit = () => {
    if (profile) {
      setDisplayName(profile.displayName ?? "");
      setUsername(profile.username ?? "");
      setBio(profile.bio ?? "");
      setIsPrivate(profile.isPrivate ?? false);
      setMood(profile.mood ?? "");
      setMoodLabel(profile.moodLabel ?? "");
      setRelationshipStatus(profile.relationshipStatus ?? "");
      setAvailability(profile.availability ?? "");
      setAvailabilityText(profile.availabilityText ?? "");
    }
    setSaveError(""); setEditing(false);
  };

  const saveProfile = async () => {
    if (!user || !isOwn || !displayName.trim() || !username.trim()) {
      setSaveError("Name and username cannot be empty."); return;
    }
    setSaving(true); setSaveError("");
    try {
      const formattedUsername = username.toLowerCase().replace(/[^a-z0-9_]/g, "");
      if (formattedUsername !== profile?.username) {
        if (!/^[a-z0-9_]{3,20}$/.test(formattedUsername)) {
          setSaveError("Username must be 3-20 chars (letters/numbers/underscores)."); setSaving(false); return;
        }
        const taken = await restDocExists("usernames", formattedUsername);
        if (taken) { setSaveError("Username is already taken."); setSaving(false); return; }
        if (profile?.username) await restDeleteDoc("usernames", profile.username);
        await restSetDoc("usernames", formattedUsername, { uid: user.uid });
      }

      await restUpdateDoc("users", user.uid, {
        displayName: displayName.trim(),
        username: formattedUsername,
        bio: bio.trim(),
        isPrivate,
        mood,
        moodLabel,
        relationshipStatus,
        availability,
        availabilityText: availabilityText.trim(),
      });
      await refreshProfile();
      setProfile(p => p ? { ...p, displayName: displayName.trim(), username: formattedUsername, bio: bio.trim(), isPrivate, mood, moodLabel, relationshipStatus, availability, availabilityText: availabilityText.trim() } : null);
      setEditing(false);
    } catch (err: any) {
      console.error("[Elaris] Save profile error:", err);
      setSaveError("Could not save changes. Please try again.");
    } finally { setSaving(false); }
  };

  const startChat = async () => {
    if (!user || !profile?.uid) return;
    setStartingChat(true);
    try {
      const chatId = [user.uid, profile.uid].sort().join("_");
      const exists = await restDocExists("chats", chatId);
      if (!exists) {
        await restSetDoc("chats", chatId, { members: [user.uid, profile.uid], lastMessage: "", lastAt: new Date().toISOString(), createdAt: new Date().toISOString() });
      }
      navigate(`/chat/${chatId}`);
    } catch (err) { console.error("[Elaris] startChat error:", err); } finally { setStartingChat(false); }
  };

  const sendRequest = async () => {
    if (!user || !profile) return;
    const rid = `${user.uid}_${profile.uid}`;
    await restSetDoc("friendRequests", rid, { from: user.uid, to: profile.uid, status: "pending", createdAt: new Date().toISOString() });
    setRelationship("sent"); setRequestId(rid);
  };

  const acceptRequest = async () => {
    if (!user || !profile || !requestId) return;
    await restUpdateDoc("friendRequests", requestId, { status: "accepted" });
    const me = await restGetDoc("users", user.uid);
    await restUpdateDoc("users", user.uid, { friends: [...((me?.friends as string[]) || []), profile.uid] });
    const them = await restGetDoc("users", profile.uid);
    await restUpdateDoc("users", profile.uid, { friends: [...((them?.friends as string[]) || []), user.uid] });
    setRelationship("friends"); await refreshProfile();
  };

  const declineRequest = async () => {
    if (!requestId) return;
    await restUpdateDoc("friendRequests", requestId, { status: "declined" });
    setRelationship("none"); setRequestId(null);
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    setUploadingImage(true);
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = async () => {
        const canvas = document.createElement("canvas");
        const max = 400;
        let w = img.width, h = img.height;
        if (w > h) { if (w > max) { h = h * (max / w); w = max; } } else { if (h > max) { w = w * (max / h); h = max; } }
        canvas.width = w; canvas.height = h;
        canvas.getContext("2d")?.drawImage(img, 0, 0, w, h);
        canvas.toBlob(async (blob) => {
          if (!blob) { setUploadingImage(false); return; }
          try {
            const token = await user.getIdToken();
            const bucket = import.meta.env.VITE_FIREBASE_STORAGE_BUCKET;
            const path = `avatars/${user.uid}/profile.jpg`;
            const encodedPath = encodeURIComponent(path);
            const res = await fetch(
              `https://firebasestorage.googleapis.com/v0/b/${bucket}/o?uploadType=media&name=${encodedPath}`,
              { method: "POST", headers: { "Authorization": `Bearer ${token}`, "Content-Type": "image/jpeg" }, body: blob }
            );
            if (!res.ok) throw new Error("Upload failed");
            const url = `https://firebasestorage.googleapis.com/v0/b/${bucket}/o/${encodedPath}?alt=media&t=${Date.now()}`;
            await restUpdateDoc("users", user.uid, { avatar: url });
            await refreshProfile();
            setProfile(p => p ? { ...p, avatar: url } : null);
          } catch (err) { console.error("Photo upload error:", err); setSaveError("Failed to upload photo"); } finally { setUploadingImage(false); }
        }, "image/jpeg", 0.82);
      };
      img.src = ev.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  const removePhoto = async () => {
    if (!user) return;
    setUploadingImage(true);
    try {
      await restUpdateDoc("users", user.uid, { avatar: "" });
      await refreshProfile();
      setProfile(p => p ? { ...p, avatar: "" } : null);
    } catch (err) { console.error(err); } finally { setUploadingImage(false); }
  };

  if (loading && !profile) {
    return (
      <LayoutSidebar>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "100%" }}>
          <div style={{ textAlign: "center" }}>
            <div style={{ width: 32, height: 32, border: "2px solid color-mix(in srgb, var(--gold) 15%, transparent)", borderTop: "2px solid var(--gold)", borderRadius: "50%", animation: "spin 0.8s linear infinite", margin: "0 auto 12px" }} />
            <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
            <p style={{ color: "var(--text-secondary)", fontSize: 13 }}>Loading profile…</p>
          </div>
        </div>
      </LayoutSidebar>
    );
  }

  if (error && !profile) {
    return (
      <LayoutSidebar>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", height: "100%", gap: 12 }}>
          <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="var(--text-secondary)" strokeWidth="1.5" style={{ opacity: 0.4 }}>
            <path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2" /><circle cx="12" cy="7" r="4" />
          </svg>
          <p style={{ color: "var(--text-secondary)", fontSize: 14 }}>{error}</p>
          <button className="btn-ghost" style={{ padding: "8px 20px", borderRadius: 10, fontSize: 13 }} onClick={() => window.history.back()}>Go Back</button>
        </div>
      </LayoutSidebar>
    );
  }

  if (!profile) return null;

  const relOption = RELATIONSHIP_STATUSES.find(r => r.label === profile.relationshipStatus);
  const availOption = AVAILABILITY_OPTIONS.find(a => a.label === profile.availability);

  return (
    <LayoutSidebar>
      {showMoodPicker && isOwn && (
        <MoodPicker
          value={mood}
          onChange={(emoji, label) => { setMood(emoji); setMoodLabel(label); }}
          onClose={() => setShowMoodPicker(false)}
        />
      )}

      <div style={{ flex: 1, overflowY: "auto", overscrollBehavior: "contain" }}>

        {/* Cover banner */}
        <div style={{
          height: 120,
          background: "linear-gradient(135deg, color-mix(in srgb, var(--gold) 18%, transparent) 0%, color-mix(in srgb, var(--gold) 10%, transparent) 50%, var(--bg-primary) 100%)",
          position: "relative", flexShrink: 0,
        }}>
          <div style={{ position: "absolute", inset: 0, backgroundImage: "radial-gradient(ellipse at 30% 50%, color-mix(in srgb, var(--gold) 15%, transparent) 0%, transparent 65%)" }} />
          {!isOwn && (
            <button
              onClick={() => window.history.back()}
              style={{ position: "absolute", top: 14, left: 14, background: "color-mix(in srgb, var(--bg-primary) 80%, transparent)", border: "1px solid var(--border-subtle)", borderRadius: 10, padding: "6px 12px", cursor: "pointer", color: "var(--text-secondary)", display: "flex", alignItems: "center", gap: 6, fontSize: 13 }}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M19 12H5M12 5l-7 7 7 7" /></svg>
              Back
            </button>
          )}
        </div>

        <div style={{ padding: "0 20px 48px", marginTop: -44 }}>

          {/* Avatar + action buttons */}
          <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", marginBottom: 14 }}>
            <div style={{ position: "relative" }}>
              <AvatarCircle src={profile.avatar} name={profile.displayName || "?"} size={84} fontSize={32} />
              {/* Mood ring */}
              {profile.mood && (
                <span style={{ position: "absolute", bottom: -2, right: -2, fontSize: 20, background: "var(--bg-primary)", borderRadius: "50%", width: 28, height: 28, display: "flex", alignItems: "center", justifyContent: "center", border: "1.5px solid var(--border-gold)" }}>{profile.mood}</span>
              )}
              {isOwn && (
                <label style={{
                  position: "absolute", top: -4, right: -4, background: "var(--gold)", color: "var(--bubble-sent-color, #080808)",
                  width: 28, height: 28, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center",
                  cursor: "pointer", border: "2px solid var(--bg-primary)", opacity: uploadingImage ? 0.5 : 1,
                }}>
                  {uploadingImage ? "…" : <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" /><circle cx="12" cy="13" r="4" /></svg>}
                  <input type="file" accept="image/*" hidden onChange={handlePhotoUpload} disabled={uploadingImage} />
                </label>
              )}
            </div>

            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "flex-end" }}>
              {isOwn ? (
                editing ? (
                  <>
                    <button className="btn-ghost" style={{ padding: "9px 16px", borderRadius: 10, fontSize: 13 }} onClick={cancelEdit} disabled={saving}>Cancel</button>
                    <button className="btn-gold" style={{ width: "auto", padding: "9px 20px", borderRadius: 10, fontSize: 13 }} onClick={saveProfile} disabled={saving}>{saving ? "Saving…" : "Save"}</button>
                  </>
                ) : (
                  <button className="btn-ghost" style={{ padding: "9px 20px", borderRadius: 10, fontSize: 13 }} onClick={() => setEditing(true)}>Edit Profile</button>
                )
              ) : (
                <>
                  {!profile.isPrivate || relationship === "friends" ? (
                    <button className="btn-gold" style={{ width: "auto", padding: "9px 22px", borderRadius: 10, fontSize: 13, display: "flex", alignItems: "center", gap: 8 }} onClick={startChat} disabled={startingChat}>
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z" /></svg>
                      {startingChat ? "Opening…" : "Message"}
                    </button>
                  ) : relationship === "sent" ? (
                    <button className="btn-ghost" style={{ padding: "9px 20px", borderRadius: 10, fontSize: 13, opacity: 0.7, cursor: "not-allowed" }} disabled>Request Sent</button>
                  ) : relationship === "received" ? (
                    <>
                      <button className="btn-ghost" style={{ padding: "9px 16px", borderRadius: 10, fontSize: 13 }} onClick={declineRequest}>Decline</button>
                      <button className="btn-gold" style={{ width: "auto", padding: "9px 20px", borderRadius: 10, fontSize: 13 }} onClick={acceptRequest}>Accept</button>
                    </>
                  ) : (
                    <button className="btn-gold" style={{ width: "auto", padding: "9px 20px", borderRadius: 10, fontSize: 13 }} onClick={sendRequest}>Send Request</button>
                  )}
                </>
              )}
            </div>
          </div>

          {isOwn && profile.avatar && (
            <div style={{ marginTop: -10, marginBottom: 12 }}>
              <button onClick={removePhoto} disabled={uploadingImage} style={{ fontSize: 11, color: "#f87171", background: "none", border: "none", cursor: "pointer", opacity: uploadingImage ? 0.5 : 1 }}>
                Remove photo
              </button>
            </div>
          )}

          {saveError && (
            <div style={{ color: "#f87171", fontSize: 12, background: "rgba(248,113,113,0.08)", border: "1px solid rgba(248,113,113,0.2)", borderRadius: 8, padding: "8px 12px", marginBottom: 12 }}>
              {saveError}
            </div>
          )}

          {/* ── View mode ── */}
          {!editing ? (
            <>
              <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                <h1 style={{ fontSize: 22, fontWeight: 700, color: "var(--text-primary)", margin: 0 }}>{profile.displayName}</h1>
                {profile.isPrivate && (
                  <span style={{ fontSize: 11, background: "color-mix(in srgb, var(--gold) 10%, transparent)", border: "1px solid var(--border-gold)", borderRadius: 999, padding: "2px 8px", color: "var(--gold)" }}>Private</span>
                )}
              </div>

              <p style={{ fontSize: 14, color: "var(--gold)", marginTop: 3, fontWeight: 500 }}>@{profile.username}</p>

              {/* Relationship status badge */}
              {relOption && (
                <div style={{ marginTop: 8 }}>
                  <span className="rel-badge">{relOption.emoji} {relOption.label}</span>
                </div>
              )}

              {/* Mood + Availability row */}
              {(profile.mood || profile.availability) && (
                <div style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 10, flexWrap: "wrap" }}>
                  {profile.mood && (
                    <span style={{ fontSize: 13, color: "var(--text-secondary)", display: "flex", alignItems: "center", gap: 5 }}>
                      <span style={{ fontSize: 18 }}>{profile.mood}</span> {profile.moodLabel}
                    </span>
                  )}
                  {profile.availability && (
                    <span style={{ fontSize: 13, color: "var(--text-secondary)", display: "flex", alignItems: "center", gap: 5, borderLeft: profile.mood ? "1px solid var(--border-subtle)" : "none", paddingLeft: profile.mood ? 10 : 0 }}>
                      <span>{profile.availability}</span> {profile.availabilityText || profile.availability}
                    </span>
                  )}
                </div>
              )}

              {profile.bio ? (
                <p style={{ fontSize: 14, color: "var(--text-secondary)", marginTop: 12, lineHeight: 1.65 }}>{profile.bio}</p>
              ) : isOwn ? (
                <p style={{ fontSize: 13, color: "color-mix(in srgb, var(--gold) 40%, transparent)", marginTop: 12, cursor: "pointer" }} onClick={() => setEditing(true)}>+ Add a bio</p>
              ) : null}

              {/* Stats card */}
              <div className="glass" style={{ borderRadius: 16, padding: "16px 18px", marginTop: 18, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 0 }}>
                <div style={{ textAlign: "center", borderRight: "1px solid var(--border-subtle)", paddingRight: 16 }}>
                  <div style={{ fontSize: 11, color: "var(--text-secondary)", letterSpacing: "0.06em", fontWeight: 600, textTransform: "uppercase" as const, marginBottom: 5 }}>Username</div>
                  <div style={{ fontSize: 14, fontWeight: 600, color: "var(--gold)" }}>@{profile.username}</div>
                </div>
                <div style={{ textAlign: "center", paddingLeft: 16 }}>
                  <div style={{ fontSize: 11, color: "var(--text-secondary)", letterSpacing: "0.06em", fontWeight: 600, textTransform: "uppercase" as const, marginBottom: 5 }}>Joined</div>
                  <div style={{ fontSize: 14, fontWeight: 600, color: "var(--gold)" }}>{formatJoinDate(profile.createdAt)}</div>
                </div>
              </div>

              {/* Own profile quick actions */}
              {isOwn && (
                <div style={{ marginTop: 12 }}>
                  {/* Mood quick tap */}
                  <button
                    onClick={() => setShowMoodPicker(true)}
                    className="glass"
                    style={{ width: "100%", display: "flex", alignItems: "center", gap: 12, padding: "13px 16px", borderRadius: 14, border: "none", cursor: "pointer", background: "var(--bg-card)", marginBottom: 8 }}
                  >
                    <span style={{ fontSize: 22 }}>{mood || "🤍"}</span>
                    <div style={{ flex: 1, textAlign: "left" }}>
                      <div style={{ fontSize: 13, fontWeight: 600, color: "var(--text-primary)" }}>Current Mood</div>
                      <div style={{ fontSize: 11, color: "var(--text-secondary)", marginTop: 1 }}>{moodLabel || "Tap to set your mood"}</div>
                    </div>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--text-secondary)" strokeWidth="2"><path d="M9 18l6-6-6-6" /></svg>
                  </button>

                  {/* Privacy toggle */}
                  <div
                    className="glass"
                    style={{ borderRadius: 14, padding: "13px 16px", display: "flex", alignItems: "center", justifyContent: "space-between", cursor: "pointer" }}
                    onClick={() => setEditing(true)}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--gold)" strokeWidth="1.8"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" /></svg>
                      <div>
                        <div style={{ fontSize: 13, fontWeight: 600, color: "var(--text-primary)" }}>{profile.isPrivate ? "Private Account" : "Public Account"}</div>
                        <div style={{ fontSize: 11, color: "var(--text-secondary)", marginTop: 1 }}>{profile.isPrivate ? "Only friends see you" : "Anyone can find you"}</div>
                      </div>
                    </div>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--text-secondary)" strokeWidth="2"><path d="M9 18l6-6-6-6" /></svg>
                  </div>
                </div>
              )}
            </>
          ) : (
            /* ── Edit mode ── */
            <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              {/* Mood picker button */}
              <div>
                <label style={{ fontSize: 11, color: "var(--text-secondary)", letterSpacing: "0.06em", fontWeight: 600, textTransform: "uppercase" as const }}>Mood</label>
                <button
                  type="button"
                  onClick={() => setShowMoodPicker(true)}
                  style={{ marginTop: 6, display: "flex", alignItems: "center", gap: 10, padding: "10px 14px", borderRadius: 12, width: "100%", background: "var(--input-bg)", border: "1px solid var(--border-gold)", cursor: "pointer", color: "var(--text-primary)", fontSize: 14 }}
                >
                  <span style={{ fontSize: 22 }}>{mood || "🤍"}</span>
                  <span>{moodLabel || "Select mood…"}</span>
                  <svg style={{ marginLeft: "auto" }} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--text-secondary)" strokeWidth="2"><path d="M9 18l6-6-6-6" /></svg>
                </button>
              </div>

              {/* Relationship Status */}
              <div>
                <label style={{ fontSize: 11, color: "var(--text-secondary)", letterSpacing: "0.06em", fontWeight: 600, textTransform: "uppercase" as const }}>Relationship Status</label>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 6 }}>
                  {RELATIONSHIP_STATUSES.map(r => (
                    <button
                      key={r.label}
                      onClick={() => setRelationshipStatus(relationshipStatus === r.label ? "" : r.label)}
                      style={{
                        padding: "6px 11px", borderRadius: 12, fontSize: 13, cursor: "pointer",
                        background: relationshipStatus === r.label ? "color-mix(in srgb, var(--gold) 15%, transparent)" : "var(--bg-card)",
                        border: `1px solid ${relationshipStatus === r.label ? "var(--border-gold)" : "transparent"}`,
                        color: "var(--text-primary)",
                      }}
                    >
                      {r.emoji} {r.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Availability */}
              <div>
                <label style={{ fontSize: 11, color: "var(--text-secondary)", letterSpacing: "0.06em", fontWeight: 600, textTransform: "uppercase" as const }}>Availability</label>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 6 }}>
                  {AVAILABILITY_OPTIONS.map(a => (
                    <button
                      key={a.label}
                      onClick={() => { setAvailability(availability === a.label ? "" : a.label); setAvailabilityText(a.label); }}
                      style={{
                        padding: "6px 10px", borderRadius: 12, fontSize: 13, cursor: "pointer",
                        background: availability === a.label ? "color-mix(in srgb, var(--gold) 15%, transparent)" : "var(--bg-card)",
                        border: `1px solid ${availability === a.label ? "var(--border-gold)" : "transparent"}`,
                        color: "var(--text-primary)",
                      }}
                    >
                      {a.emoji} {a.label}
                    </button>
                  ))}
                </div>
                <input
                  className="input-dark"
                  style={{ marginTop: 8 }}
                  value={availabilityText}
                  onChange={e => setAvailabilityText(e.target.value)}
                  placeholder="Custom availability text…"
                  maxLength={60}
                />
              </div>

              <div>
                <label style={{ fontSize: 11, color: "var(--text-secondary)", letterSpacing: "0.06em", fontWeight: 600, textTransform: "uppercase" as const }}>Display Name</label>
                <input className="input-dark" style={{ marginTop: 6 }} value={displayName} onChange={e => setDisplayName(e.target.value)} placeholder="Your name" maxLength={40} autoFocus />
              </div>
              <div>
                <label style={{ fontSize: 11, color: "var(--text-secondary)", letterSpacing: "0.06em", fontWeight: 600, textTransform: "uppercase" as const }}>Username</label>
                <div style={{ position: "relative", marginTop: 6 }}>
                  <span style={{ position: "absolute", left: 14, top: "50%", transform: "translateY(-50%)", color: "var(--gold)", fontSize: 14 }}>@</span>
                  <input className="input-dark" style={{ paddingLeft: 28 }} value={username} onChange={e => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""))} placeholder="yourhandle" maxLength={20} />
                </div>
              </div>
              <div>
                <label style={{ fontSize: 11, color: "var(--text-secondary)", letterSpacing: "0.06em", fontWeight: 600, textTransform: "uppercase" as const }}>Bio</label>
                <textarea className="input-dark" style={{ marginTop: 6, resize: "vertical", minHeight: 80, fontFamily: "inherit", lineHeight: 1.55 }} value={bio} onChange={e => setBio(e.target.value)} placeholder="Tell people about yourself…" maxLength={200} />
                <p style={{ fontSize: 11, color: "var(--text-secondary)", textAlign: "right", marginTop: 3 }}>{bio.length}/200</p>
              </div>
              <div
                className="glass"
                style={{ borderRadius: 14, padding: "13px 16px", display: "flex", alignItems: "center", justifyContent: "space-between", cursor: "pointer" }}
                onClick={() => setIsPrivate(p => !p)}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--gold)" strokeWidth="1.8"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" /></svg>
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 600, color: "var(--text-primary)" }}>Private Account</div>
                    <div style={{ fontSize: 11, color: "var(--text-secondary)", marginTop: 1 }}>Only friends see your profile</div>
                  </div>
                </div>
                <div style={{ width: 46, height: 26, borderRadius: 13, background: isPrivate ? "var(--gold)" : "var(--bg-card)", transition: "background 0.2s", position: "relative", flexShrink: 0, border: "1px solid var(--border-subtle)" }}>
                  <div style={{ width: 20, height: 20, borderRadius: "50%", background: "#fff", position: "absolute", top: 2, left: isPrivate ? 22 : 2, transition: "left 0.2s", boxShadow: "0 1px 4px rgba(0,0,0,0.3)" }} />
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </LayoutSidebar>
  );
}
