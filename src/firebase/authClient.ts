import { getAuth } from 'firebase/auth';
import { getFirebaseApp } from './app';

export {
  createUserWithEmailAndPassword, getRedirectResult, GoogleAuthProvider,
  linkWithCredential, linkWithPopup, onAuthStateChanged, sendPasswordResetEmail,
  signInAnonymously, signInWithEmailAndPassword, signInWithPopup, signInWithRedirect,
  signOut, updateProfile, EmailAuthProvider, reauthenticateWithCredential,
  verifyBeforeUpdateEmail, updatePassword,
} from 'firebase/auth';

export const auth = () => getAuth(getFirebaseApp());
