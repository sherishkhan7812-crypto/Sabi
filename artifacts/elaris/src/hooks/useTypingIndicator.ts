import { useEffect, useRef, useState, useCallback } from "react";
import { doc, updateDoc, onSnapshot, serverTimestamp } from "firebase/firestore";
import { db } from "@/lib/firebase";

const TYPING_TIMEOUT_MS = 2000;

export function useTypingIndicator(chatId: string | undefined, myUid: string | undefined, otherUid: string | undefined) {
  const [otherIsTyping, setOtherIsTyping] = useState(false);
  const typingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isTypingRef = useRef(false);

  // Subscribe to the other user's typing status
  useEffect(() => {
    if (!chatId || !otherUid) return;
    const chatRef = doc(db, "chats", chatId);
    const unsub = onSnapshot(chatRef, (snap) => {
      if (!snap.exists()) return;
      const data = snap.data();
      const typingKey = `typing_${otherUid}`;
      const typingAt = data[typingKey];
      if (!typingAt) {
        setOtherIsTyping(false);
        return;
      }
      // Consider them typing if their timestamp is within the last 4 seconds
      const ts = typingAt.toDate ? typingAt.toDate() : new Date(typingAt);
      const isRecent = Date.now() - ts.getTime() < TYPING_TIMEOUT_MS * 2;
      setOtherIsTyping(isRecent);
    });
    return unsub;
  }, [chatId, otherUid]);

  const setTyping = useCallback(async () => {
    if (!chatId || !myUid) return;

    // Clear any pending "stop typing" timer
    if (typingTimerRef.current) clearTimeout(typingTimerRef.current);

    // Write typing status if not already marked
    if (!isTypingRef.current) {
      isTypingRef.current = true;
      const chatRef = doc(db, "chats", chatId);
      updateDoc(chatRef, {
        [`typing_${myUid}`]: serverTimestamp(),
      }).catch(() => {});
    }

    // Auto-clear after inactivity
    typingTimerRef.current = setTimeout(async () => {
      isTypingRef.current = false;
      const chatRef = doc(db, "chats", chatId);
      updateDoc(chatRef, {
        [`typing_${myUid}`]: null,
      }).catch(() => {});
    }, TYPING_TIMEOUT_MS);
  }, [chatId, myUid]);

  const clearTyping = useCallback(async () => {
    if (!chatId || !myUid) return;
    if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
    isTypingRef.current = false;
    updateDoc(doc(db, "chats", chatId), {
      [`typing_${myUid}`]: null,
    }).catch(() => {});
  }, [chatId, myUid]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
      clearTyping();
    };
  }, [clearTyping]);

  return { otherIsTyping, setTyping, clearTyping };
}
