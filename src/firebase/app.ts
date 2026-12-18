import { initializeApp, type FirebaseApp } from 'firebase/app';
import { firebaseConfig } from './mode';
import { isRealMode } from './config';

let app: FirebaseApp | undefined;

export function getFirebaseApp() {
  if (!isRealMode) throw new Error('Firebase is unavailable in demo mode');
  return app ??= initializeApp(firebaseConfig(import.meta.env));
}
