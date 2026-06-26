import { useEffect, useRef, useState, useCallback } from "react";
import { doc, onSnapshot } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { restUpdateDoc } from "@/lib/firestoreRest";

const TYPING_TIMEOUT_MS = 2500;

export function useTypingIndicator(
  chatId: string | undefined,
  myUid: string | undefined,
  otherUid: string | undefined
) {
  const [otherIsTyping, setOtherIsTyping] = useState(false);
  const typingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isTypingRef = useRef(false);

  // Real-time listener for the other user's typing status (SDK onSnapshot is fine)
  useEffect(() => {
    if (!chatId || !otherUid) return;
    const unsub = onSnapshot(
      doc(db, "chats", chatId),
      (snap) => {
        if (!snap.exists()) return;
        const data = snap.data();
        const typingAt = data[`typing_${otherUid}`];
        if (!typingAt) { setOtherIsTyping(false); return; }
        const ts = typingAt.toDate ? typingAt.toDate() : new Date(typingAt as string);
        setOtherIsTyping(Date.now() - ts.getTime() < TYPING_TIMEOUT_MS * 2);
      },
      (_err) => {
        // Permission denied or network error — silently reset
        setOtherIsTyping(false);
      }
    );
    return unsub;
  }, [chatId, otherUid]);

  const setTyping = useCallback(() => {
    if (!chatId || !myUid) return;
    if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
    if (!isTypingRef.current) {
      isTypingRef.current = true;
      restUpdateDoc("chats", chatId, {
        [`typing_${myUid}`]: new Date().toISOString(),
      }).catch(() => {});
    }
    typingTimerRef.current = setTimeout(() => {
      isTypingRef.current = false;
      restUpdateDoc("chats", chatId, { [`typing_${myUid}`]: null }).catch(() => {});
    }, TYPING_TIMEOUT_MS);
  }, [chatId, myUid]);

  const clearTyping = useCallback(() => {
    if (!chatId || !myUid) return;
    if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
    isTypingRef.current = false;
    restUpdateDoc("chats", chatId, { [`typing_${myUid}`]: null }).catch(() => {});
  }, [chatId, myUid]);

  useEffect(() => {
    return () => {
      if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
    };
  }, []);

  return { otherIsTyping, setTyping, clearTyping };
}
