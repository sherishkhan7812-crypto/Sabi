import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import {
  User,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  updateProfile,
  reauthenticateWithCredential,
  EmailAuthProvider,
  updatePassword,
} from "firebase/auth";
import { auth } from "@/lib/firebase";
import { restGetDoc, restSetDoc } from "@/lib/firestoreRest";

interface UserProfile {
  uid: string;
  username: string;
  displayName: string;
  email: string;
  bio: string;
  avatar: string;
  isPrivate: boolean;
  createdAt: any;
  friends: string[];
  savedMessages: string[];
  // Privacy
  showOnlineStatus?: boolean;
  showLastSeen?: boolean;
  readReceipts?: boolean;
  // Chat preferences
  pinnedChats?: string[];
  mutedChats?: string[];
  archivedChats?: string[];
  hiddenChats?: string[];
  hiddenPin?: string;
}

interface AuthContextType {
  user: User | null;
  userProfile: UserProfile | null;
  loading: boolean;
  register: (email: string, password: string, username: string, displayName: string) => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchProfile = async (uid: string, authUser?: User | null) => {
    try {
      const data = await restGetDoc("users", uid);
      if (data) {
        setUserProfile(data as unknown as UserProfile);
      } else if (authUser) {
        // Document not found — build a minimal profile from auth data so the UI
        // isn't broken on first load or when Firestore hasn't synced yet.
        setUserProfile({
          uid: authUser.uid,
          username: authUser.email?.split("@")[0]?.toLowerCase().replace(/[^a-z0-9_]/g, "") || "user",
          displayName: authUser.displayName || authUser.email?.split("@")[0] || "User",
          email: authUser.email || "",
          bio: "",
          avatar: authUser.photoURL || "",
          isPrivate: false,
          createdAt: authUser.metadata.creationTime || new Date().toISOString(),
          friends: [],
          savedMessages: [],
        });
      }
    } catch (err) {
      console.error("[Elaris] fetchProfile error:", err);
      // Firestore unavailable (rules / network) — construct minimal profile from
      // auth data so pages don't render empty or crash.
      if (authUser) {
        setUserProfile({
          uid: authUser.uid,
          username: authUser.email?.split("@")[0]?.toLowerCase().replace(/[^a-z0-9_]/g, "") || "user",
          displayName: authUser.displayName || authUser.email?.split("@")[0] || "User",
          email: authUser.email || "",
          bio: "",
          avatar: authUser.photoURL || "",
          isPrivate: false,
          createdAt: authUser.metadata.creationTime || new Date().toISOString(),
          friends: [],
          savedMessages: [],
        });
      }
    }
  };

  const refreshProfile = async () => {
    if (user) await fetchProfile(user.uid, user);
  };

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      if (u) {
        await fetchProfile(u.uid, u);
      } else {
        setUserProfile(null);
      }
      setLoading(false);
    });
    return unsub;
  }, []);

  const register = async (
    email: string,
    password: string,
    username: string,
    displayName: string,
  ) => {
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    await updateProfile(cred.user, { displayName });

    const now = new Date().toISOString();
    const profile: UserProfile = {
      uid: cred.user.uid,
      username: username.toLowerCase(),
      displayName,
      email,
      bio: "",
      avatar: "",
      isPrivate: false,
      createdAt: now,
      friends: [],
      savedMessages: [],
    };

    await restSetDoc("users", cred.user.uid, profile as unknown as Record<string, unknown>);
    await restSetDoc("usernames", username.toLowerCase(), { uid: cred.user.uid });
    setUserProfile(profile);
  };

  const login = async (email: string, password: string) => {
    await signInWithEmailAndPassword(auth, email, password);
  };

  const logout = async () => {
    await signOut(auth);
    setUserProfile(null);
  };

  const changePassword = async (currentPassword: string, newPassword: string) => {
    if (!auth.currentUser || !auth.currentUser.email) throw new Error("Not authenticated");
    const credential = EmailAuthProvider.credential(auth.currentUser.email, currentPassword);
    await reauthenticateWithCredential(auth.currentUser, credential);
    await updatePassword(auth.currentUser, newPassword);
  };

  return (
    <AuthContext.Provider value={{ user, userProfile, loading, register, login, logout, refreshProfile, changePassword }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
