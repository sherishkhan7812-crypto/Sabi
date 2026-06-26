import { useState, useEffect } from "react";
import { doc, onSnapshot, Timestamp } from "firebase/firestore";
import { db } from "@/lib/firebase";

interface PresenceState {
  isOnline: boolean;
  lastSeen: Timestamp | null;
}

export function useUserPresence(uid: string | undefined): PresenceState {
  const [presence, setPresence] = useState<PresenceState>({ isOnline: false, lastSeen: null });

  useEffect(() => {
    if (!uid) return;
    const unsub = onSnapshot(
      doc(db, "users", uid),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          setPresence({
            isOnline: data.isOnline === true,
            lastSeen: data.lastSeen || null,
          });
        }
      },
      (_err) => {
        // Permission denied or network error — stay at defaults, don't crash
      }
    );
    return unsub;
  }, [uid]);

  return presence;
}
