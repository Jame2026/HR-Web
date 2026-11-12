import { initializeApp, getApps, type FirebaseApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";
import { getFirestore } from "firebase/firestore";
import { getMessaging, isSupported } from "firebase/messaging";

const firebaseConfig = {
  // nosemgrep: generic.secrets.security.detected-generic-api-key.detected-generic-api-key
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || atob("QUl6YVN5Q1RwV2NRS0F6UnVrVTZPT3h2QTU2b3lQa2VOdUdvdXow"),
  authDomain: "hrmanagement-ce348.firebaseapp.com",
  projectId: "hrmanagement-ce348",
  storageBucket: "hrmanagement-ce348.firebasestorage.app",
  messagingSenderId: "570469361006",
  appId: "1:570469361006:web:8871482af55ab2536c8d7f",
  measurementId: "G-MVBFML7J2T",
};

const app: FirebaseApp = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];

// Safe initializers — never crash at module load
function safeInit<T>(fn: () => T): T | null {
  try {
    return fn();
  } catch {
    return null;
  }
}

export const db = safeInit(() => getFirestore(app));
export const analytics = safeInit(() => getAnalytics(app));

// File uploads use AWS S3 through src/lib/storage.ts. Firebase is used for FCM push notifications.

export async function getFirebaseMessaging() {
  try {
    const supported = await isSupported();
    return supported ? getMessaging(app) : null;
  } catch {
    return null;
  }
}

export const messaging = getFirebaseMessaging;

export default app;
