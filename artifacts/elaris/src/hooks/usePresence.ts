import { useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { restUpdateDoc } from "@/lib/firestoreRest";

export function usePresence() {
  const { user } = useAuth();

  useEffect(() => {
    if (!user) return;
    const uid = user.uid;

    const setOnline = () => {
      restUpdateDoc("users", uid, {
        isOnline: true,
        lastSeen: new Date().toISOString(),
      }).catch(() => {});
    };

    const setOffline = () => {
      restUpdateDoc("users", uid, {
        isOnline: false,
        lastSeen: new Date().toISOString(),
      }).catch(() => {});
    };

    const handleVisibility = () => {
      if (document.visibilityState === "visible") setOnline();
      else setOffline();
    };

    setOnline();

    const heartbeat = setInterval(() => {
      if (document.visibilityState === "visible") setOnline();
    }, 30_000);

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
