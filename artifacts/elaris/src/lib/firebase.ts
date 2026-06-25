import { initializeApp, getApps, getApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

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

// The Firestore SDK is kept for real-time listeners (presence, typing, messages).
// All one-shot reads/writes go through firestoreRest.ts (plain HTTPS) to avoid
// gRPC-Web transport issues in proxied environments like Replit.
export const db = getFirestore(app);
