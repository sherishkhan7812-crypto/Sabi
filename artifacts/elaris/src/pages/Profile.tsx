import { useState, useEffect } from "react";
import { useParams, useLocation } from "wouter";
import { useAuth } from "@/contexts/AuthContext";
import { restGetDoc, restUpdateDoc, restDeleteDoc, restDocExists, restSetDoc } from "@/lib/firestoreRest";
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
}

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
  const [bio, setBio] = useState("");
  const [isPrivate, setIsPrivate] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [username, setUsername] = useState("");
  const [usernameAvail, setUsernameAvail] = useState<"" | "checking" | "available" | "taken">("") ;
  const [startingChat, setStartingChat] = useState(false);
  const [, navigate] = useLocation();

  // Friend request relationship (only for other users' profiles)
  const [friendStatus, setFriendStatus] = useState<"none" | "pending_sent" | "pending_received" | "accepted">("none");
  const [friendBusy, setFriendBusy] = useState(false);
  const [friendRequestId, setFriendRequestId] = useState<string | null>(null);

  const targetUid = uid || user?.uid;
  const isOwn = !uid || uid === user?.uid;

  useEffect(() => {
    setLoading(true);
    setError("");
    setEditing(false);
    setSaveError("");

    if (!targetUid) {
      setError("Not logged in.");
      setLoading(false);
      return;
    }

    // For own profile, seed from AuthContext immediately while fetching fresh data
    if (isOwn && userProfile) {
      setProfile(userProfile as unknown as UserProfile);
      setDisplayName(userProfile.displayName ?? "");
      setUsername(userProfile.username ?? "");
      setBio(userProfile.bio ?? "");
      setIsPrivate(userProfile.isPrivate ?? false);
      setLoading(false);
    }

    restGetDoc("users", targetUid)
      .then(data => {
        if (data) {
          const p = data as unknown as UserProfile;
          setProfile(p);
          setDisplayName(p.displayName ?? "");
          setUsername(p.username ?? "");
          setBio(p.bio ?? "");
          setIsPrivate(p.isPrivate ?? false);
        } else if (isOwn && userProfile) {
          setProfile(userProfile as unknown as UserProfile);
          setDisplayName(userProfile.displayName ?? "");
          setUsername(userProfile.username ?? "");
          setBio(userProfile.bio ?? "");
          setIsPrivate(userProfile.isPrivate ?? false);
        } else if (!isOwn) {
          setError("User not found.");
        } else {
          setError("Profile not set up yet.");
        }
      })
      .catch(err => {
        console.error("[Elaris] Profile fetch error:", err);
        if (isOwn && userProfile) {
          setProfile(userProfile as unknown as UserProfile);
          setDisplayName(userProfile.displayName ?? "");
          setUsername(userProfile.username ?? "");
          setBio(userProfile.bio ?? "");
          setIsPrivate(userProfile.isPrivate ?? false);
        } else if (isOwn) {
          setError("Could not load profile — check your Firestore rules.");
        } else {
          setError("Could not load profile. Please try again.");
        }
      })
      .finally(() => setLoading(false));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [targetUid]);

  // Check friend request relationship when viewing another user's profile
  useEffect(() => {
    if (isOwn || !targetUid || !user?.uid) return;
    const myRequestId = `${user.uid}_${targetUid}`;
    const theirRequestId = `${targetUid}_${user.uid}`;
    Promise.all([
      restGetDoc("friendRequests", myRequestId),
      restGetDoc("friendRequests", theirRequestId),
    ]).then(([mine, theirs]) => {
      const mineStatus = (mine as any)?.status;
      const theirsStatus = (theirs as any)?.status;
      if (mineStatus === "accepted" || theirsStatus === "accepted") {
        setFriendStatus("accepted");
        setFriendRequestId(mine ? myRequestId : theirRequestId);
      } else if (mineStatus === "pending") {
        setFriendStatus("pending_sent");
        setFriendRequestId(myRequestId);
      } else if (theirsStatus === "pending") {
        setFriendStatus("pending_received");
        setFriendRequestId(theirRequestId);
      } else {
        setFriendStatus("none");
        setFriendRequestId(null);
      }
    }).catch(() => {});
  }, [isOwn, targetUid, user?.uid]);

  const sendFriendRequest = async () => {
    if (!user || !userProfile || !targetUid || !profile) return;
    setFriendBusy(true);
    try {
      const requestId = `${user.uid}_${targetUid}`;
      await restSetDoc("friendRequests", requestId, {
        fromUid: user.uid,
        fromName: userProfile.displayName || user.displayName || "",
        fromUsername: userProfile.username || "",
        fromAvatar: userProfile.avatar || user.photoURL || "",
        toUid: targetUid,
        toName: profile.displayName || "",
        toUsername: profile.username || "",
        toAvatar: profile.avatar || "",
        status: "pending",
        createdAt: new Date().toISOString(),
      });
      setFriendStatus("pending_sent");
      setFriendRequestId(requestId);
    } catch (err: any) {
      console.error("[Elaris] sendFriendRequest error:", err);
    } finally {
      setFriendBusy(false);
    }
  };

  const cancelFriendRequest = async () => {
    if (!friendRequestId) return;
    setFriendBusy(true);
    try {
      await restUpdateDoc("friendRequests", friendRequestId, { status: "cancelled" });
      setFriendStatus("none");
      setFriendRequestId(null);
    } catch (err: any) {
      console.error("[Elaris] cancelFriendRequest error:", err);
    } finally {
      setFriendBusy(false);
    }
  };

  const acceptFriendRequest = async () => {
    if (!friendRequestId) return;
    setFriendBusy(true);
    try {
      await restUpdateDoc("friendRequests", friendRequestId, { status: "accepted" });
      setFriendStatus("accepted");
    } catch (err: any) {
      console.error("[Elaris] acceptFriendRequest error:", err);
    } finally {
      setFriendBusy(false);
    }
  };

  const declineFriendRequest = async () => {
    if (!friendRequestId) return;
    setFriendBusy(true);
    try {
      await restUpdateDoc("friendRequests", friendRequestId, { status: "declined" });
      setFriendStatus("none");
      setFriendRequestId(null);
    } catch (err: any) {
      console.error("[Elaris] declineFriendRequest error:", err);
    } finally {
      setFriendBusy(false);
    }
  };

  const cancelEdit = () => {
    if (profile) {
      setDisplayName(profile.displayName ?? "");
      setUsername(profile.username ?? "");
      setBio(profile.bio ?? "");
      setIsPrivate(profile.isPrivate ?? false);
    }
    setSaveError("");
    setUsernameAvail("");
    setEditing(false);
  };

  const checkUsernameAvail = async () => {
    const newHandle = username.trim().toLowerCase();
    if (!profile) return;
    if (newHandle === (profile.username || "").toLowerCase()) {
      setUsernameAvail("");
      return;
    }
    if (!/^[a-z0-9_]{3,20}$/.test(newHandle)) {
      setUsernameAvail("");
      return;
    }
    setUsernameAvail("checking");
    try {
      const taken = await restDocExists("usernames", newHandle);
      setUsernameAvail(taken ? "taken" : "available");
    } catch {
      setUsernameAvail("");
    }
  };

  const saveProfile = async () => {
    if (!user || !isOwn || !displayName.trim()) {
      setSaveError("Display name cannot be empty.");
      return;
    }
    const newHandle = username.trim().toLowerCase();
    if (!/^[a-z0-9_]{3,20}$/.test(newHandle)) {
      setSaveError("Username must be 3–20 characters using only letters, numbers, and underscores.");
      return;
    }
    setSaving(true);
    setSaveError("");
    try {
      const oldHandle = (profile?.username || "").toLowerCase();
      const usernameChanged = newHandle !== oldHandle;

      if (usernameChanged) {
        // Check the new handle isn't already taken
        const taken = await restDocExists("usernames", newHandle);
        if (taken) {
          setSaveError(`@${newHandle} is already taken. Please choose a different username.`);
          setSaving(false);
          return;
        }
        // Remove old username index doc, create new one
        if (oldHandle) await restDeleteDoc("usernames", oldHandle);
        await restSetDoc("usernames", newHandle, { uid: user.uid });
      }

      await restUpdateDoc("users", user.uid, {
        displayName: displayName.trim(),
        bio: bio.trim(),
        isPrivate,
        ...(usernameChanged ? { username: newHandle } : {}),
      });

      await refreshProfile();
      setProfile(p =>
        p ? {
          ...p,
          displayName: displayName.trim(),
          bio: bio.trim(),
          isPrivate,
          ...(usernameChanged ? { username: newHandle } : {}),
        } : null
      );
      setUsernameAvail("");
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

  if (!profile) {
    return (
      <LayoutSidebar>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", height: "100%", gap: 14 }}>
          <svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="rgba(201,168,76,0.3)" strokeWidth="1.5">
            <path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2" /><circle cx="12" cy="7" r="4" />
          </svg>
          <p style={{ color: "var(--text-secondary)", fontSize: 14 }}>Profile unavailable</p>
          <p style={{ color: "rgba(240,234,214,0.35)", fontSize: 12, textAlign: "center", maxWidth: 280, lineHeight: 1.6 }}>
            Could not load profile data. Check your Firestore security rules in the Firebase Console and ensure read access is allowed.
          </p>
          <button className="btn-ghost" style={{ padding: "8px 20px", borderRadius: 10, fontSize: 13 }} onClick={() => window.location.reload()}>
            Retry
          </button>
        </div>
      </LayoutSidebar>
    );
  }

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
          {/* Back button for other profiles */}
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
            <AvatarCircle src={profile.avatar} name={profile.displayName || "?"} size={84} fontSize={32} />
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
                  {/* Friend request button */}
                  {friendStatus === "none" && (
                    <button
                      className="btn-ghost"
                      style={{ padding: "9px 16px", borderRadius: 10, fontSize: 13, display: "flex", alignItems: "center", gap: 6 }}
                      onClick={sendFriendRequest}
                      disabled={friendBusy}
                    >
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>
                      {friendBusy ? "…" : "Add Friend"}
                    </button>
                  )}
                  {friendStatus === "pending_sent" && (
                    <button
                      className="btn-ghost"
                      style={{ padding: "9px 16px", borderRadius: 10, fontSize: 13, color: "var(--text-secondary)", display: "flex", alignItems: "center", gap: 6 }}
                      onClick={cancelFriendRequest}
                      disabled={friendBusy}
                    >
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M12 22c5.523 0 10-4.477 10-10S17.523 2 12 2 2 6.477 2 12s4.477 10 10 10z"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>
                      {friendBusy ? "…" : "Request Sent"}
                    </button>
                  )}
                  {friendStatus === "pending_received" && (
                    <>
                      <button
                        className="btn-ghost"
                        style={{ padding: "9px 14px", borderRadius: 10, fontSize: 13, color: "#f87171", borderColor: "rgba(248,113,113,0.3)" }}
                        onClick={declineFriendRequest}
                        disabled={friendBusy}
                      >
                        {friendBusy ? "…" : "Decline"}
                      </button>
                      <button
                        className="btn-gold"
                        style={{ width: "auto", padding: "9px 16px", borderRadius: 10, fontSize: 13 }}
                        onClick={acceptFriendRequest}
                        disabled={friendBusy}
                      >
                        {friendBusy ? "…" : "Accept"}
                      </button>
                    </>
                  )}
                  {friendStatus === "accepted" && (
                    <span style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13, color: "var(--gold)", border: "1px solid var(--border-gold)", borderRadius: 10, padding: "9px 14px" }}>
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="20 6 9 17 4 12"/></svg>
                      Friends
                    </span>
                  )}
                  {/* Message button */}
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
                </>
              )}
            </div>
          </div>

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
              <p style={{ fontSize: 14, color: "var(--gold)", marginTop: 4, fontWeight: 500 }}>@{profile.username}</p>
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
                <div style={{ marginTop: 6, display: "flex", alignItems: "center", background: "rgba(255,255,255,0.04)", border: `1px solid ${usernameAvail === "taken" ? "rgba(248,113,113,0.5)" : usernameAvail === "available" ? "rgba(34,197,94,0.5)" : "var(--border-gold)"}`, borderRadius: 12, transition: "border-color 0.2s" }}>
                  <span style={{ color: "var(--gold)", paddingLeft: 14, fontSize: 15, flexShrink: 0 }}>@</span>
                  <input
                    type="text"
                    style={{ flex: 1, background: "transparent", border: "none", outline: "none", color: "var(--text-primary)", fontSize: 14, padding: "12px 10px 12px 6px", fontFamily: "inherit" }}
                    value={username}
                    onChange={e => {
                      setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""));
                      setUsernameAvail("");
                    }}
                    onBlur={checkUsernameAvail}
                    placeholder="yourhandle"
                    maxLength={20}
                    autoComplete="username"
                  />
                  {usernameAvail !== "" && (
                    <span style={{ paddingRight: 12, fontSize: 12, fontWeight: 500, flexShrink: 0, color: usernameAvail === "checking" ? "var(--text-secondary)" : usernameAvail === "available" ? "#22c55e" : "#f87171" }}>
                      {usernameAvail === "checking" ? "Checking…" : usernameAvail === "available" ? "✓ Available" : "✗ Taken"}
                    </span>
                  )}
                </div>
                <p style={{ fontSize: 11, color: "var(--text-secondary)", marginTop: 4 }}>
                  3–20 chars · letters, numbers, underscores only
                </p>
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
