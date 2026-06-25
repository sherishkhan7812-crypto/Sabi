import { initializeApp, getApps, getApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore, enableNetwork } from "firebase/firestore";

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

// Guard against Vite HMR re-running this module
const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();

export { app };
export const auth = getAuth(app);

// Firebase v12 uses HTTP fetch streams by default — no need for
// experimentalForceLongPolling (that option is deprecated in v12 and can
// actually prevent connection). getFirestore() uses the right transport.
export const db = getFirestore(app);

// Explicitly bring the client online after cold start
enableNetwork(db).catch(() => {});

// Export a ready promise for consumers that need to await before first read/write
export const firestoreReady: Promise<void> = enableNetwork(db).catch(() => {});
