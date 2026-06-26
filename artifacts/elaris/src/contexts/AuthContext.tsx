import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import {
  User,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  updateProfile,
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
}

interface AuthContextType {
  user: User | null;
  userProfile: UserProfile | null;
  loading: boolean;
  register: (email: string, password: string, username: string, displayName: string) => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchProfile = async (uid: string) => {
    try {
      const data = await restGetDoc("users", uid);
      if (data) setUserProfile(data as unknown as UserProfile);
    } catch (err) {
      console.error("[Elaris] fetchProfile error:", err);
    }
  };

  const refreshProfile = async () => {
    if (user) await fetchProfile(user.uid);
  };

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      if (u) {
        await fetchProfile(u.uid);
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

  return (
    <AuthContext.Provider value={{ user, userProfile, loading, register, login, logout, refreshProfile }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
