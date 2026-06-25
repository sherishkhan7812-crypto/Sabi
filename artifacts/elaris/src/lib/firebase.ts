import { initializeApp, getApps, getApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { initializeFirestore, getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

// Guard against Vite HMR re-running this module.
// initializeFirestore must only be called once — calling it again throws.
// We track first-init by checking getApps() BEFORE initializeApp runs.
const isFirstInit = getApps().length === 0;
const app = isFirstInit ? initializeApp(firebaseConfig) : getApp();

export { app };
export const auth = getAuth(app);

// In Replit's proxied environment, WebSocket connections are unreliable.
// experimentalAutoDetectLongPolling: true makes Firestore try WebSockets
// first and automatically fall back to HTTP long-polling if they fail.
// This is the correct approach for Firebase SDK v10+ (replaces the
// deprecated experimentalForceLongPolling).
export const db = isFirstInit
  ? initializeFirestore(app, {
      experimentalAutoDetectLongPolling: true,
    })
  : getFirestore(app);
