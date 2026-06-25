import { useEffect } from "react";
import { doc, updateDoc, serverTimestamp } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/contexts/AuthContext";

export function usePresence() {
  const { user } = useAuth();

  useEffect(() => {
    if (!user) return;

    const userRef = doc(db, "users", user.uid);

    const setOnline = () => {
      updateDoc(userRef, { isOnline: true, lastSeen: serverTimestamp() }).catch(() => {});
    };

    const setOffline = () => {
      updateDoc(userRef, { isOnline: false, lastSeen: serverTimestamp() }).catch(() => {});
    };

    const handleVisibility = () => {
      if (document.visibilityState === "visible") setOnline();
      else setOffline();
    };

    setOnline();

    const heartbeat = setInterval(() => {
      if (document.visibilityState === "visible") setOnline();
    }, 30000);

    window.addEventListener("beforeunload", setOffline);
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      clearInterval(heartbeat);
      window.removeEventListener("beforeunload", setOffline);
      document.removeEventListener("visibilitychange", handleVisibility);
      setOffline();
    };
  }, [user]);
}
