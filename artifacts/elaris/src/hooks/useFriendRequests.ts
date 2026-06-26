import { useState, useEffect } from "react";
import { collection, query, where, onSnapshot } from "firebase/firestore";
import { db } from "@/lib/firebase";

export interface FriendRequest {
  id: string;
  fromUid: string;
  fromName: string;
  fromUsername: string;
  fromAvatar: string;
  toUid: string;
  toName: string;
  toUsername: string;
  toAvatar: string;
  status: "pending" | "accepted" | "declined" | "cancelled";
  createdAt: string;
}

export function useFriendRequests(uid: string | undefined) {
  const [incoming, setIncoming] = useState<FriendRequest[]>([]);
  const [outgoing, setOutgoing] = useState<FriendRequest[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!uid) {
      setLoading(false);
      return;
    }

    let resolved1 = false;
    let resolved2 = false;
    const maybeSetDone = () => {
      if (resolved1 && resolved2) setLoading(false);
    };

    const q1 = query(
      collection(db, "friendRequests"),
      where("toUid", "==", uid),
      where("status", "==", "pending")
    );
    const unsub1 = onSnapshot(
      q1,
      (snap) => {
        setIncoming(
          snap.docs.map((d) => ({ id: d.id, ...d.data() } as FriendRequest))
        );
        resolved1 = true;
        maybeSetDone();
      },
      (_err) => {
        resolved1 = true;
        maybeSetDone();
      }
    );

    const q2 = query(
      collection(db, "friendRequests"),
      where("fromUid", "==", uid),
      where("status", "==", "pending")
    );
    const unsub2 = onSnapshot(
      q2,
      (snap) => {
        setOutgoing(
          snap.docs.map((d) => ({ id: d.id, ...d.data() } as FriendRequest))
        );
        resolved2 = true;
        maybeSetDone();
      },
      (_err) => {
        resolved2 = true;
        maybeSetDone();
      }
    );

    return () => {
      unsub1();
      unsub2();
    };
  }, [uid]);

  return { incoming, outgoing, loading };
}
