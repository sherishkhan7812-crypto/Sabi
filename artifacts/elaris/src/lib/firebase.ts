import { initializeApp, getApps, getApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import {
  initializeFirestore,
  getFirestore,
  enableNetwork,
} from "firebase/firestore";

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

// Guard against Vite HMR re-running this module — Firebase throws if you
// call initializeApp() on an already-initialised app name.
const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();

export { app };
export const auth = getAuth(app);

// initializeFirestore must only be called ONCE per app instance.
// On subsequent HMR reloads the app already exists, so fall back to
// getFirestore() which returns the already-configured instance.
function buildDb() {
  try {
    return initializeFirestore(app, {
      // Force HTTP long-polling instead of WebSockets — required in Replit's
      // proxied network where gRPC-web / WebSocket connections are blocked.
      experimentalForceLongPolling: true,
    });
  } catch {
    // Firestore was already initialised for this app (HMR reload).
    return getFirestore(app);
  }
}

export const db = buildDb();

// Export a promise that resolves once the Firestore client is fully online.
// Consumers can await this before issuing their first read/write to avoid
// the "client is offline" race condition on cold start.
export const firestoreReady: Promise<void> = enableNetwork(db).catch(() => {});
