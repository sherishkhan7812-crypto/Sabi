import { initializeApp, getApps, getApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

/**
 * Strip surrounding quotes and trailing commas/spaces that appear when secrets
 * are pasted directly from a Firebase config snippet, e.g.:
 *   "AIzaSyXXXXXXXX",   →  AIzaSyXXXXXXXX
 *   "app.firebaseapp.com",  →  app.firebaseapp.com
 */
function cleanEnv(value: string | undefined): string {
  if (!value) return "";
  return value
    .trim()
    .replace(/^["']/, "")   // leading quote
    .replace(/["'],?$/, ""); // trailing quote + optional comma
}

const firebaseConfig = {
  apiKey:            cleanEnv(import.meta.env.VITE_FIREBASE_API_KEY),
  authDomain:        cleanEnv(import.meta.env.VITE_FIREBASE_AUTH_DOMAIN),
  projectId:         cleanEnv(import.meta.env.VITE_FIREBASE_PROJECT_ID),
  storageBucket:     cleanEnv(import.meta.env.VITE_FIREBASE_STORAGE_BUCKET),
  messagingSenderId: cleanEnv(import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID),
  appId:             cleanEnv(import.meta.env.VITE_FIREBASE_APP_ID),
};

// Log cleaned config keys (values never logged) so we can verify they loaded
console.log("[Elaris] Firebase config loaded:", {
  apiKeyPrefix:      firebaseConfig.apiKey.slice(0, 8) + "…",
  authDomain:        firebaseConfig.authDomain,
  projectId:         firebaseConfig.projectId,
  appIdPrefix:       firebaseConfig.appId.slice(0, 12) + "…",
});

// Guard against Vite HMR re-running this module
const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();

export { app };
export const auth = getAuth(app);

// The Firestore SDK is kept for real-time listeners (presence, typing, messages).
// All one-shot reads/writes go through firestoreRest.ts (plain HTTPS) to avoid
// gRPC-Web transport issues in proxied environments like Replit.
export const db = getFirestore(app);
