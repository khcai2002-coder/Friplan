import { getAuth } from 'firebase/auth';
import { getFirebaseApp } from './app';

export {
  createUserWithEmailAndPassword, getRedirectResult, GoogleAuthProvider,
<<<<<<< HEAD
  linkWithCredential, linkWithPopup, onAuthStateChanged, sendPasswordResetEmail,
  signInAnonymously, signInWithEmailAndPassword, signInWithPopup, signInWithRedirect,
  signOut, updateProfile, EmailAuthProvider, reauthenticateWithCredential,
  verifyBeforeUpdateEmail, updatePassword,
=======
  onAuthStateChanged, sendPasswordResetEmail, signInWithEmailAndPassword,
  signInWithPopup, signInWithRedirect, signOut, updateProfile, EmailAuthProvider,
  reauthenticateWithCredential, verifyBeforeUpdateEmail, updatePassword,
>>>>>>> origin/main
} from 'firebase/auth';

export const auth = () => getAuth(getFirebaseApp());
