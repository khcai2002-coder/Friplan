import { getAuth } from 'firebase/auth';
import { getFirebaseApp } from './app';

export {
  createUserWithEmailAndPassword, getRedirectResult, GoogleAuthProvider,
  onAuthStateChanged, signInWithEmailAndPassword, signInWithPopup,
  signInWithRedirect, signOut, updateProfile, EmailAuthProvider,
  reauthenticateWithCredential, updateEmail, updatePassword,
} from 'firebase/auth';

export const auth = () => getAuth(getFirebaseApp());
