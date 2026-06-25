import { enableNetwork } from "firebase/firestore";
import { db } from "./firebase";

/**
 * Retry a Firestore operation up to `attempts` times.
 * On each "unavailable / offline" failure it re-enables the network and waits
 * before trying again.
 */
export async function withFirestoreRetry<T>(
  fn: () => Promise<T>,
  attempts = 4,
  baseDelayMs = 800,
): Promise<T> {
  let lastErr: unknown;
  for (let i = 0; i < attempts; i++) {
    try {
      if (i > 0) {
        // Re-enable the network before each retry
        await enableNetwork(db).catch(() => {});
        await new Promise((r) => setTimeout(r, baseDelayMs * Math.pow(1.5, i - 1)));
      }
      return await fn();
    } catch (err: any) {
      lastErr = err;
      const code: string = err?.code ?? "";
      const msg: string = err?.message ?? "";
      const isOffline =
        code === "unavailable" ||
        code === "failed-precondition" ||
        msg.toLowerCase().includes("offline") ||
        msg.toLowerCase().includes("unavailable");
      if (!isOffline) throw err; // Not a connectivity error — surface immediately
      console.warn(`[Elaris] Firestore attempt ${i + 1} failed (${code}): ${msg}`);
    }
  }
  throw lastErr;
}

/** Human-readable description of a Firebase/Firestore error. */
export function describeFirebaseError(err: any): string {
  const code: string = err?.code ?? "";
  const msg: string = err?.message ?? "";

  if (code === "permission-denied")
    return "Firestore access denied. Open Firebase Console → Firestore → Rules and set: allow read, write: if true;";
  if (code === "not-found")
    return "Firestore database not found. Create it in Firebase Console → Firestore Database → Create database (test mode).";
  if (code === "unavailable" || msg.toLowerCase().includes("offline"))
    return `Firestore is unreachable (code: ${code || "unavailable"}). Check your Firebase project ID and that the Firestore database exists.`;
  if (code === "unauthenticated")
    return "Firestore requires authentication for this operation.";
  // Fall back to the raw message so the exact error is always visible
  return msg || `Firebase error (${code})`;
}
