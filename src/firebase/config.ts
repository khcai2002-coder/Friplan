import { initializeApp, type FirebaseApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { firebaseConfig, isRealMode as checkRealMode } from './mode';

export const isRealMode = checkRealMode(import.meta.env);

let app: FirebaseApp | undefined;

function getFirebaseApp() {
  if (!isRealMode) throw new Error('Firebase is unavailable in demo mode');
  return app ??= initializeApp(firebaseConfig(import.meta.env));
}

export const auth = () => getAuth(getFirebaseApp());
export const db = () => getFirestore(getFirebaseApp());
