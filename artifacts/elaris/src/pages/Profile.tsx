import { useState, useEffect } from "react";
import { useParams, useLocation } from "wouter";
import { useAuth } from "@/contexts/AuthContext";
import { restGetDoc, restUpdateDoc } from "@/lib/firestoreRest";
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

function AvatarCircle({
  src, name, size, fontSize,
}: {
  src?: string; name: string; size: number; fontSize: number;
}) {
  const initial = name?.trim().charAt(0).toUpperCase() || "?";
  return (
    <div
      style={{
        width: size, height: size, borderRadius: "50%", flexShrink: 0,
        background: src ? "transparent" : "linear-gradient(135deg, rgba(201,168,76,0.35) 0%, rgba(160,120,48,0.15) 100%)",
        border: "2.5px solid rgba(201,168,76,0.35)",
        display: "flex", alignItems: "center", justifyContent: "center",
        fontSize, fontWeight: 700, color: "var(--gold)", overflow: "hidden",
        boxShadow: "0 0 24px rgba(201,168,76,0.12)",
      }}
    >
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
  const [, navigate] = useLocation();

  const targetUid = uid || user?.uid;
  const isOwn = !uid || uid === user?.uid;

  useEffect(() => {
    setLoading(true);
    setError("");
    if (!targetUid) return;

    restGetDoc("users", targetUid)
      .then(data => {
        if (data) {
          const p = data as unknown as UserProfile;
          setProfile(p);
          setDisplayName(p.displayName ?? "");
          setBio(p.bio ?? "");
          setIsPrivate(p.isPrivate ?? false);
        } else {
          setError("User not found.");
        }
      })
      .catch(err => {
        console.error("[Elaris] Profile fetch error:", err);
        setError("Could not load profile. Please try again.");
      })
      .finally(() => setLoading(false));
  }, [targetUid]);

  const cancelEdit = () => {
    setDisplayName(profile?.displayName ?? "");
    setBio(profile?.bio ?? "");
    setIsPrivate(profile?.isPrivate ?? false);
    setSaveError("");
    setEditing(false);
  };

  const saveProfile = async () => {
    if (!user || !isOwn || !displayName.trim()) {
      setSaveError("Display name cannot be empty.");
      return;
    }
    setSaving(true);
    setSaveError("");
    try {
      await restUpdateDoc("users", user.uid, {
        displayName: displayName.trim(),
        bio: bio.trim(),
        isPrivate,
      });
      await refreshProfile();
      setProfile(p => p
        ? { ...p, displayName: displayName.trim(), bio: bio.trim(), isPrivate }
        : null
      );
      setEditing(false);
    } catch (err: any) {
      console.error("[Elaris] Save profile error:", err);
      setSaveError("Could not save changes. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  // ── Loading ──────────────────────────────────────────────────────────────
  if (loading) {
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

  if (error || !profile) {
    return (
      <LayoutSidebar>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", height: "100%", gap: 12 }}>
          <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="var(--text-secondary)" strokeWidth="1.5" style={{ opacity: 0.4 }}>
            <path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2" /><circle cx="12" cy="7" r="4" />
          </svg>
          <p style={{ color: "var(--text-secondary)", fontSize: 14 }}>{error || "User not found"}</p>
          {!isOwn && (
            <button className="btn-ghost" style={{ padding: "8px 18px", borderRadius: 10, fontSize: 13 }} onClick={() => navigate(-1 as any)}>
              Go back
            </button>
          )}
        </div>
      </LayoutSidebar>
    );
  }

  // ── Profile view / edit ──────────────────────────────────────────────────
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
        </div>

        <div style={{ padding: "0 20px 32px", marginTop: -44 }}>

          {/* Avatar + action buttons */}
          <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", marginBottom: 16 }}>
            <div style={{ position: "relative" }}>
              <AvatarCircle
                src={profile.avatar}
                name={profile.displayName}
                size={84}
                fontSize={32}
              />
              {isOwn && editing && (
                <div style={{
                  position: "absolute", bottom: 0, right: 0,
                  width: 26, height: 26, borderRadius: "50%",
                  background: "var(--gold)", border: "2px solid #080808",
                  display: "flex", alignItems: "center", justifyContent: "center",
                  cursor: "pointer",
                }}>
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#080808" strokeWidth="2.5">
                    <path d="M23 19a2 2 0 01-2 2H3a2 2 0 01-2-2V8a2 2 0 012-2h4l2-3h6l2 3h4a2 2 0 012 2z" />
                    <circle cx="12" cy="13" r="4" />
                  </svg>
                </div>
              )}
            </div>

            <div style={{ display: "flex", gap: 8 }}>
              {isOwn ? (
                editing ? (
                  <>
                    <button
                      className="btn-ghost"
                      style={{ padding: "9px 16px", borderRadius: 10, fontSize: 13 }}
                      onClick={cancelEdit}
                      disabled={saving}
                    >
                      Cancel
                    </button>
                    <button
                      className="btn-gold"
                      style={{ width: "auto", padding: "9px 20px", borderRadius: 10, fontSize: 13 }}
                      onClick={saveProfile}
                      disabled={saving}
                    >
                      {saving ? "Saving…" : "Save"}
                    </button>
                  </>
                ) : (
                  <button
                    className="btn-ghost"
                    style={{ padding: "9px 20px", borderRadius: 10, fontSize: 13 }}
                    onClick={() => setEditing(true)}
                  >
                    Edit Profile
                  </button>
                )
              ) : null}
            </div>
          </div>

          {/* Save error */}
          {saveError && (
            <div style={{ color: "#f87171", fontSize: 12, background: "rgba(248,113,113,0.08)", border: "1px solid rgba(248,113,113,0.2)", borderRadius: 8, padding: "8px 12px", marginBottom: 12 }}>
              {saveError}
            </div>
          )}

          {/* View mode */}
          {!editing ? (
            <>
              <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                <h1 style={{ fontSize: 22, fontWeight: 700, color: "var(--text-primary)" }}>
                  {profile.displayName}
                </h1>
                {profile.isPrivate && (
                  <span style={{
                    fontSize: 11, background: "rgba(201,168,76,0.1)",
                    border: "1px solid var(--border-gold)", borderRadius: 999,
                    padding: "2px 8px", color: "var(--gold)",
                  }}>
                    Private
                  </span>
                )}
              </div>
              <p style={{ fontSize: 14, color: "var(--gold)", marginTop: 3, fontWeight: 500 }}>
                @{profile.username}
              </p>
              {profile.bio ? (
                <p style={{ fontSize: 14, color: "var(--text-secondary)", marginTop: 10, lineHeight: 1.65 }}>
                  {profile.bio}
                </p>
              ) : isOwn ? (
                <p
                  style={{ fontSize: 13, color: "rgba(201,168,76,0.4)", marginTop: 10, cursor: "pointer" }}
                  onClick={() => setEditing(true)}
                >
                  + Add a bio
                </p>
              ) : null}

              {/* Stats card */}
              <div
                className="glass"
                style={{ borderRadius: 16, padding: "18px 20px", marginTop: 20, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 1 }}
              >
                <div style={{ textAlign: "center", borderRight: "1px solid var(--border-subtle)", paddingRight: 16 }}>
                  <div style={{ fontSize: 11, color: "var(--text-secondary)", letterSpacing: "0.06em", fontWeight: 600, textTransform: "uppercase", marginBottom: 6 }}>
                    Username
                  </div>
                  <div style={{ fontSize: 15, fontWeight: 600, color: "var(--gold)" }}>
                    @{profile.username}
                  </div>
                </div>
                <div style={{ textAlign: "center", paddingLeft: 16 }}>
                  <div style={{ fontSize: 11, color: "var(--text-secondary)", letterSpacing: "0.06em", fontWeight: 600, textTransform: "uppercase", marginBottom: 6 }}>
                    Joined
                  </div>
                  <div style={{ fontSize: 15, fontWeight: 600, color: "var(--gold)" }}>
                    {formatJoinDate(profile.createdAt)}
                  </div>
                </div>
              </div>

              {/* Privacy badge */}
              {isOwn && (
                <div
                  className="glass"
                  style={{ borderRadius: 14, padding: "14px 18px", marginTop: 12, display: "flex", alignItems: "center", gap: 12 }}
                >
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
                  {isOwn && (
                    <button
                      className="btn-ghost"
                      style={{ padding: "6px 12px", borderRadius: 8, fontSize: 12, flexShrink: 0 }}
                      onClick={() => setEditing(true)}
                    >
                      Change
                    </button>
                  )}
                </div>
              )}
            </>
          ) : (
            /* Edit mode */
            <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              <div>
                <label style={{ fontSize: 11, color: "var(--text-secondary)", letterSpacing: "0.06em", fontWeight: 600, textTransform: "uppercase" }}>
                  Display Name
                </label>
                <input
                  className="input-dark"
                  style={{ marginTop: 6 }}
                  value={displayName}
                  onChange={e => setDisplayName(e.target.value)}
                  placeholder="Your name"
                  maxLength={40}
                />
              </div>

              <div>
                <label style={{ fontSize: 11, color: "var(--text-secondary)", letterSpacing: "0.06em", fontWeight: 600, textTransform: "uppercase" }}>
                  Username
                </label>
                <div
                  className="input-dark"
                  style={{ marginTop: 6, color: "var(--text-secondary)", display: "flex", alignItems: "center", gap: 6, cursor: "not-allowed" }}
                >
                  <span style={{ color: "var(--gold)" }}>@</span>
                  <span>{profile.username}</span>
                  <span style={{ marginLeft: "auto", fontSize: 11 }}>Cannot change</span>
                </div>
              </div>

              <div>
                <label style={{ fontSize: 11, color: "var(--text-secondary)", letterSpacing: "0.06em", fontWeight: 600, textTransform: "uppercase" }}>
                  Bio
                </label>
                <textarea
                  className="input-dark"
                  style={{ marginTop: 6, resize: "vertical", minHeight: 88, fontFamily: "inherit", lineHeight: 1.5 }}
                  value={bio}
                  onChange={e => setBio(e.target.value)}
                  placeholder="Tell people a little about yourself…"
                  maxLength={200}
                />
                <p style={{ fontSize: 11, color: "var(--text-secondary)", textAlign: "right", marginTop: 4 }}>
                  {bio.length}/200
                </p>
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
                {/* Toggle */}
                <div style={{
                  width: 46, height: 26, borderRadius: 13,
                  background: isPrivate ? "var(--gold)" : "rgba(255,255,255,0.1)",
                  transition: "background 0.2s", position: "relative", flexShrink: 0,
                }}>
                  <div style={{
                    width: 20, height: 20, borderRadius: "50%", background: "#fff",
                    position: "absolute", top: 3,
                    left: isPrivate ? 22 : 3,
                    transition: "left 0.2s",
                    boxShadow: "0 1px 4px rgba(0,0,0,0.3)",
                  }} />
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </LayoutSidebar>
  );
}
