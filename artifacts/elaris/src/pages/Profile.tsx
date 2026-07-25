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
  status?: string;
  statusText?: string;
}

const PRESET_STATUSES = [
  { emoji: "🟢", label: "Online" },
  { emoji: "🏠", label: "Home" },
  { emoji: "🔴", label: "Busy" },
  { emoji: "😴", label: "Sleeping" },
  { emoji: "📚", label: "Studying" },
  { emoji: "💼", label: "Office" },
  { emoji: "✈️", label: "Travelling" },
  { emoji: "🔕", label: "Do Not Disturb" }
];

function formatJoinDate(createdAt: any): string {
  if (!createdAt) return "Unknown";
  try {
    const d = new Date(createdAt);
    if (isNaN(d.getTime())) return "Unknown";
    return d.toLocaleDateString("en-US", { month: "long", year: "numeric" });
  } catch {
    return "Unknown";
  }
}

function AvatarCircle({ src, name, size, fontSize }: { src?: string; name: string; size: number; fontSize: number }) {
  const initial = name?.trim().charAt(0).toUpperCase() || "?";
  return (
    <div style={{
      width: size, height: size, borderRadius: "50%", flexShrink: 0,
      background: src ? "transparent" : "linear-gradient(135deg, rgba(201,168,76,0.35) 0%, rgba(160,120,48,0.15) 100%)",
      border: "2.5px solid rgba(201,168,76,0.35)",
      display: "flex", alignItems: "center", justifyContent: "center",
      fontSize, fontWeight: 700, color: "var(--gold)", overflow: "hidden",
      boxShadow: "0 0 24px rgba(201,168,76,0.12)",
    }}>
      {src
        ? <img src={src} alt={name} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
        : initial}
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
  const [status, setStatus] = useState("");
  const [statusText, setStatusText] = useState("");
  
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [startingChat, setStartingChat] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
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

    if (isOwn && userProfile) {
      const p = userProfile as unknown as UserProfile;
      setProfile(p);
      setDisplayName(p.displayName ?? "");
      setUsername(p.username ?? "");
      setBio(p.bio ?? "");
      setIsPrivate(p.isPrivate ?? false);
      setStatus(p.status ?? "");
      setStatusText(p.statusText ?? "");
      setLoading(false);
    }

    restGetDoc("users", targetUid)
      .then(async data => {
        if (data) {
          const p = data as unknown as UserProfile;
          if (isOwn && !userProfile) { // if no auth context profile yet
            setProfile(p);
            setDisplayName(p.displayName ?? "");
            setUsername(p.username ?? "");
            setBio(p.bio ?? "");
            setIsPrivate(p.isPrivate ?? false);
            setStatus(p.status ?? "");
            setStatusText(p.statusText ?? "");
          } else if (!isOwn) {
            setProfile(p);
            // Relationship check
            const myProfile = await restGetDoc("users", user.uid);
            const myFriends = (myProfile?.friends as string[]) || [];
            if (myFriends.includes(targetUid)) {
              setRelationship("friends");
            } else {
              const reqId1 = `${user.uid}_${targetUid}`;
              const reqId2 = `${targetUid}_${user.uid}`;
              const r1 = await restGetDoc("friendRequests", reqId1);
              if (r1 && r1.status === "pending") {
                setRelationship("sent");
                setRequestId(reqId1);
              } else {
                const r2 = await restGetDoc("friendRequests", reqId2);
                if (r2 && r2.status === "pending") {
                  setRelationship("received");
                  setRequestId(reqId2);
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
      .catch(err => {
        console.error("[Elaris] Profile fetch error:", err);
        if (!isOwn) setError("Could not load profile. Please try again.");
      })
      .finally(() => setLoading(false));
  }, [targetUid, user, userProfile, isOwn]);

  const cancelEdit = () => {
    if (profile) {
      setDisplayName(profile.displayName ?? "");
      setUsername(profile.username ?? "");
      setBio(profile.bio ?? "");
      setIsPrivate(profile.isPrivate ?? false);
      setStatus(profile.status ?? "");
      setStatusText(profile.statusText ?? "");
    }
    setSaveError("");
    setEditing(false);
  };

  const saveProfile = async () => {
    if (!user || !isOwn || !displayName.trim() || !username.trim()) {
      setSaveError("Name and username cannot be empty.");
      return;
    }
    setSaving(true);
    setSaveError("");
    try {
      const formattedUsername = username.toLowerCase().replace(/[^a-z0-9_]/g, "");
      if (formattedUsername !== profile?.username) {
        if (!/^[a-z0-9_]{3,20}$/.test(formattedUsername)) {
          setSaveError("Username must be 3-20 chars (letters/numbers/underscores).");
          setSaving(false);
          return;
        }
        const taken = await restDocExists("usernames", formattedUsername);
        if (taken) {
          setSaveError("Username is already taken.");
          setSaving(false);
          return;
        }
        if (profile?.username) {
          await restDeleteDoc("usernames", profile.username);
        }
        await restSetDoc("usernames", formattedUsername, { uid: user.uid });
      }

      await restUpdateDoc("users", user.uid, {
        displayName: displayName.trim(),
        username: formattedUsername,
        bio: bio.trim(),
        isPrivate,
        status,
        statusText: statusText.trim(),
      });
      await refreshProfile();
      setProfile(p => p ? { ...p, displayName: displayName.trim(), username: formattedUsername, bio: bio.trim(), isPrivate, status, statusText: statusText.trim() } : null);
      setEditing(false);
    } catch (err: any) {
      console.error("[Elaris] Save profile error:", err);
      setSaveError("Could not save changes. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const startChat = async () => {
    if (!user || !profile?.uid) return;
    setStartingChat(true);
    try {
      const chatId = [user.uid, profile.uid].sort().join("_");
      const exists = await restDocExists("chats", chatId);
      if (!exists) {
        await restSetDoc("chats", chatId, {
          members: [user.uid, profile.uid],
          lastMessage: "",
          lastAt: new Date().toISOString(),
          createdAt: new Date().toISOString(),
        });
      }
      navigate(`/chat/${chatId}`);
    } catch (err) {
      console.error("[Elaris] startChat error:", err);
    } finally {
      setStartingChat(false);
    }
  };

  const sendRequest = async () => {
    if (!user || !profile) return;
    const rid = `${user.uid}_${profile.uid}`;
    await restSetDoc("friendRequests", rid, {
      from: user.uid,
      to: profile.uid,
      status: "pending",
      createdAt: new Date().toISOString()
    });
    setRelationship("sent");
    setRequestId(rid);
  };

  const acceptRequest = async () => {
    if (!user || !profile || !requestId) return;
    await restUpdateDoc("friendRequests", requestId, { status: "accepted" });
    
    const me = await restGetDoc("users", user.uid);
    const myFriends = (me?.friends as string[]) || [];
    await restUpdateDoc("users", user.uid, { friends: [...myFriends, profile.uid] });
    
    const them = await restGetDoc("users", profile.uid);
    const theirFriends = (them?.friends as string[]) || [];
    await restUpdateDoc("users", profile.uid, { friends: [...theirFriends, user.uid] });
    
    setRelationship("friends");
    await refreshProfile();
  };

  const declineRequest = async () => {
    if (!requestId) return;
    await restUpdateDoc("friendRequests", requestId, { status: "declined" });
    setRelationship("none");
    setRequestId(null);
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
        let width = img.width;
        let height = img.height;
        if (width > height) {
          if (width > max) { height = height * (max / width); width = max; }
        } else {
          if (height > max) { width = width * (max / height); height = max; }
        }
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        ctx?.drawImage(img, 0, 0, width, height);
        
        canvas.toBlob(async (blob) => {
          if (!blob) { setUploadingImage(false); return; }
          try {
            const token = await user.getIdToken();
            const bucket = import.meta.env.VITE_FIREBASE_STORAGE_BUCKET;
            const path = `avatars/${user.uid}/profile.jpg`;
            const encodedPath = encodeURIComponent(path);
            const res = await fetch(
              `https://firebasestorage.googleapis.com/v0/b/${bucket}/o?uploadType=media&name=${encodedPath}`,
              {
                method: "POST",
                headers: { "Authorization": `Bearer ${token}`, "Content-Type": "image/jpeg" },
                body: blob
              }
            );
            if (!res.ok) throw new Error("Upload failed");
            const url = `https://firebasestorage.googleapis.com/v0/b/${bucket}/o/${encodedPath}?alt=media&t=${Date.now()}`;
            
            await restUpdateDoc("users", user.uid, { avatar: url });
            await refreshProfile();
            setProfile(p => p ? { ...p, avatar: url } : null);
          } catch (err) {
            console.error("Photo upload error:", err);
            setSaveError("Failed to upload photo");
          } finally {
            setUploadingImage(false);
          }
        }, "image/jpeg", 0.8);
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
    } catch (err) {
      console.error(err);
    } finally {
      setUploadingImage(false);
    }
  };

  const goBack = () => {
    window.history.back();
  };

  if (loading && !profile) {
    return (
      <LayoutSidebar>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "100%" }}>
          <div style={{ textAlign: "center" }}>
            <div style={{ width: 32, height: 32, border: "2px solid rgba(201,168,76,0.15)", borderTop: "2px solid #c9a84c", borderRadius: "50%", animation: "spin 0.8s linear infinite", margin: "0 auto 12px" }} />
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
          <button className="btn-ghost" style={{ padding: "8px 20px", borderRadius: 10, fontSize: 13 }} onClick={goBack}>
            Go Back
          </button>
        </div>
      </LayoutSidebar>
    );
  }

  if (!profile) return null;

  return (
    <LayoutSidebar>
      <div style={{ flex: 1, overflowY: "auto", overscrollBehavior: "contain" }}>

        {/* Cover banner */}
        <div style={{
          height: 130,
          background: "linear-gradient(135deg, rgba(201,168,76,0.18) 0%, rgba(160,120,48,0.10) 50%, rgba(8,8,8,0) 100%)",
          position: "relative", flexShrink: 0,
        }}>
          <div style={{ position: "absolute", inset: 0, backgroundImage: "radial-gradient(ellipse at 30% 50%, rgba(201,168,76,0.15) 0%, transparent 65%)" }} />
          {!isOwn && (
            <button
              onClick={goBack}
              style={{ position: "absolute", top: 14, left: 14, background: "rgba(8,8,8,0.6)", border: "1px solid var(--border-subtle)", borderRadius: 10, padding: "6px 12px", cursor: "pointer", color: "var(--text-secondary)", display: "flex", alignItems: "center", gap: 6, fontSize: 13 }}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M19 12H5M12 5l-7 7 7 7" /></svg>
              Back
            </button>
          )}
        </div>

        <div style={{ padding: "0 20px 40px", marginTop: -44 }}>

          {/* Avatar + action buttons */}
          <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", marginBottom: 16 }}>
            <div style={{ position: "relative" }}>
              <AvatarCircle src={profile.avatar} name={profile.displayName || "?"} size={84} fontSize={32} />
              {isOwn && (
                <label style={{
                  position: "absolute", bottom: -4, right: -4, background: "var(--gold)", color: "#080808",
                  width: 28, height: 28, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center",
                  cursor: "pointer", border: "2px solid #080808", opacity: uploadingImage ? 0.5 : 1
                }}>
                  {uploadingImage ? "…" : <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" /><circle cx="12" cy="13" r="4" /></svg>}
                  <input type="file" accept="image/*" hidden onChange={handlePhotoUpload} disabled={uploadingImage} />
                </label>
              )}
            </div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "flex-end" }}>
              {isOwn ? (
                editing ? (
                  <>
                    <button className="btn-ghost" style={{ padding: "9px 16px", borderRadius: 10, fontSize: 13 }} onClick={cancelEdit} disabled={saving}>
                      Cancel
                    </button>
                    <button className="btn-gold" style={{ width: "auto", padding: "9px 20px", borderRadius: 10, fontSize: 13 }} onClick={saveProfile} disabled={saving}>
                      {saving ? "Saving…" : "Save"}
                    </button>
                  </>
                ) : (
                  <button className="btn-ghost" style={{ padding: "9px 20px", borderRadius: 10, fontSize: 13 }} onClick={() => setEditing(true)}>
                    Edit Profile
                  </button>
                )
              ) : (
                <>
                  {!profile.isPrivate || relationship === "friends" ? (
                    <button
                      className="btn-gold"
                      style={{ width: "auto", padding: "9px 22px", borderRadius: 10, fontSize: 13, display: "flex", alignItems: "center", gap: 8 }}
                      onClick={startChat}
                      disabled={startingChat}
                    >
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                        <path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z" />
                      </svg>
                      {startingChat ? "Opening…" : "Message"}
                    </button>
                  ) : relationship === "sent" ? (
                    <button className="btn-ghost" style={{ padding: "9px 20px", borderRadius: 10, fontSize: 13, opacity: 0.7, cursor: "not-allowed" }} disabled>
                      Request Sent
                    </button>
                  ) : relationship === "received" ? (
                    <>
                      <button className="btn-ghost" style={{ padding: "9px 16px", borderRadius: 10, fontSize: 13 }} onClick={declineRequest}>Decline</button>
                      <button className="btn-gold" style={{ width: "auto", padding: "9px 20px", borderRadius: 10, fontSize: 13 }} onClick={acceptRequest}>Accept</button>
                    </>
                  ) : (
                    <button className="btn-gold" style={{ width: "auto", padding: "9px 20px", borderRadius: 10, fontSize: 13 }} onClick={sendRequest}>
                      Send Request
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
          {isOwn && profile.avatar && (
            <div style={{ marginTop: -12, marginBottom: 16 }}>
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

          {/* View mode */}
          {!editing ? (
            <>
              <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                <h1 style={{ fontSize: 22, fontWeight: 700, color: "var(--text-primary)", margin: 0 }}>{profile.displayName}</h1>
                {profile.isPrivate && (
                  <span style={{ fontSize: 11, background: "rgba(201,168,76,0.1)", border: "1px solid var(--border-gold)", borderRadius: 999, padding: "2px 8px", color: "var(--gold)" }}>
                    Private
                  </span>
                )}
              </div>
              <p style={{ fontSize: 14, color: "var(--gold)", marginTop: 4, fontWeight: 500 }}>
                @{profile.username}
                {profile.status && <span style={{ marginLeft: 8, color: "var(--text-primary)" }}>{profile.status} {profile.statusText}</span>}
              </p>
              {profile.bio ? (
                <p style={{ fontSize: 14, color: "var(--text-secondary)", marginTop: 12, lineHeight: 1.65 }}>{profile.bio}</p>
              ) : isOwn ? (
                <p
                  style={{ fontSize: 13, color: "rgba(201,168,76,0.4)", marginTop: 12, cursor: "pointer" }}
                  onClick={() => setEditing(true)}
                >
                  + Add a bio
                </p>
              ) : null}

              {/* Stats card */}
              <div className="glass" style={{ borderRadius: 16, padding: "18px 20px", marginTop: 20, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 0 }}>
                <div style={{ textAlign: "center", borderRight: "1px solid var(--border-subtle)", paddingRight: 16 }}>
                  <div style={{ fontSize: 11, color: "var(--text-secondary)", letterSpacing: "0.06em", fontWeight: 600, textTransform: "uppercase", marginBottom: 6 }}>Username</div>
                  <div style={{ fontSize: 15, fontWeight: 600, color: "var(--gold)" }}>@{profile.username}</div>
                </div>
                <div style={{ textAlign: "center", paddingLeft: 16 }}>
                  <div style={{ fontSize: 11, color: "var(--text-secondary)", letterSpacing: "0.06em", fontWeight: 600, textTransform: "uppercase", marginBottom: 6 }}>Joined</div>
                  <div style={{ fontSize: 15, fontWeight: 600, color: "var(--gold)" }}>{formatJoinDate(profile.createdAt)}</div>
                </div>
              </div>

              {/* Privacy card (own only) */}
              {isOwn && (
                <div className="glass" style={{ borderRadius: 14, padding: "14px 18px", marginTop: 12, display: "flex", alignItems: "center", gap: 12 }}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--gold)" strokeWidth="1.8">
                    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                  </svg>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 13, fontWeight: 600, color: "var(--text-primary)" }}>
                      {profile.isPrivate ? "Private Account" : "Public Account"}
                    </div>
                    <div style={{ fontSize: 11, color: "var(--text-secondary)", marginTop: 1 }}>
                      {profile.isPrivate ? "Only friends can see your profile" : "Anyone can find and view your profile"}
                    </div>
                  </div>
                  <button className="btn-ghost" style={{ padding: "6px 12px", borderRadius: 8, fontSize: 12, flexShrink: 0 }} onClick={() => setEditing(true)}>
                    Change
                  </button>
                </div>
              )}
            </>
          ) : (
            /* Edit mode */
            <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              <div>
                <label style={{ fontSize: 11, color: "var(--text-secondary)", letterSpacing: "0.06em", fontWeight: 600, textTransform: "uppercase" }}>Display Name</label>
                <input
                  className="input-dark"
                  style={{ marginTop: 6 }}
                  value={displayName}
                  onChange={e => setDisplayName(e.target.value)}
                  placeholder="Your name"
                  maxLength={40}
                  autoFocus
                />
              </div>
              <div>
                <label style={{ fontSize: 11, color: "var(--text-secondary)", letterSpacing: "0.06em", fontWeight: 600, textTransform: "uppercase" }}>Username</label>
                <div className="relative mt-1">
                  <span style={{ position: "absolute", left: 14, top: "50%", transform: "translateY(-50%)", color: "var(--gold)", fontSize: 14 }}>@</span>
                  <input
                    className="input-dark"
                    style={{ paddingLeft: 28 }}
                    value={username}
                    onChange={e => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""))}
                    placeholder="yourhandle"
                    maxLength={20}
                  />
                </div>
              </div>
              
              {/* Status Picker */}
              <div>
                <label style={{ fontSize: 11, color: "var(--text-secondary)", letterSpacing: "0.06em", fontWeight: 600, textTransform: "uppercase" }}>Status</label>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 6 }}>
                  {PRESET_STATUSES.map(s => (
                    <button
                      key={s.emoji}
                      onClick={() => { setStatus(s.emoji); if (!statusText || PRESET_STATUSES.some(ps => ps.label === statusText)) setStatusText(s.label); }}
                      style={{
                        padding: "6px 10px", borderRadius: 12, fontSize: 13, cursor: "pointer",
                        background: status === s.emoji ? "rgba(201,168,76,0.2)" : "rgba(255,255,255,0.05)",
                        border: `1px solid ${status === s.emoji ? "var(--gold)" : "transparent"}`,
                        color: "var(--text-primary)"
                      }}
                    >
                      {s.emoji} {s.label}
                    </button>
                  ))}
                  <button
                    onClick={() => { setStatus(""); setStatusText(""); }}
                    style={{
                      padding: "6px 10px", borderRadius: 12, fontSize: 13, cursor: "pointer",
                      background: !status ? "rgba(201,168,76,0.2)" : "rgba(255,255,255,0.05)",
                      border: `1px solid ${!status ? "var(--gold)" : "transparent"}`,
                      color: "var(--text-primary)"
                    }}
                  >
                    None
                  </button>
                </div>
                <input
                  className="input-dark"
                  style={{ marginTop: 8 }}
                  value={statusText}
                  onChange={e => setStatusText(e.target.value)}
                  placeholder="Custom status text..."
                  maxLength={60}
                />
              </div>

              <div>
                <label style={{ fontSize: 11, color: "var(--text-secondary)", letterSpacing: "0.06em", fontWeight: 600, textTransform: "uppercase" }}>Bio</label>
                <textarea
                  className="input-dark"
                  style={{ marginTop: 6, resize: "vertical", minHeight: 88, fontFamily: "inherit", lineHeight: 1.55 }}
                  value={bio}
                  onChange={e => setBio(e.target.value)}
                  placeholder="Tell people a little about yourself…"
                  maxLength={200}
                />
                <p style={{ fontSize: 11, color: "var(--text-secondary)", textAlign: "right", marginTop: 4 }}>{bio.length}/200</p>
              </div>
              <div
                className="glass"
                style={{ borderRadius: 14, padding: "14px 18px", display: "flex", alignItems: "center", justifyContent: "space-between", cursor: "pointer" }}
                onClick={() => setIsPrivate(p => !p)}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--gold)" strokeWidth="1.8">
                    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                  </svg>
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 600, color: "var(--text-primary)" }}>Private Account</div>
                    <div style={{ fontSize: 11, color: "var(--text-secondary)", marginTop: 1 }}>Only friends see your profile</div>
                  </div>
                </div>
                <div style={{ width: 46, height: 26, borderRadius: 13, background: isPrivate ? "var(--gold)" : "rgba(255,255,255,0.1)", transition: "background 0.2s", position: "relative", flexShrink: 0 }}>
                  <div style={{ width: 20, height: 20, borderRadius: "50%", background: "#fff", position: "absolute", top: 3, left: isPrivate ? 22 : 3, transition: "left 0.2s", boxShadow: "0 1px 4px rgba(0,0,0,0.3)" }} />
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </LayoutSidebar>
  );
}
