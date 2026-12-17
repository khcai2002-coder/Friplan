import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import {
  createUserWithEmailAndPassword, getRedirectResult, GoogleAuthProvider,
  onAuthStateChanged, signInWithEmailAndPassword, signInWithPopup,
  signInWithRedirect, signOut, updateProfile, type User,
} from 'firebase/auth';
import { auth, isRealMode } from './config';
import { authErrorMessage } from './authError';
import { parseJoinHash } from '../utils/invite';

const pendingInvite = 'friplan_pending_invite';

function restoreInvite() {
  try {
    const token = sessionStorage.getItem(pendingInvite);
    if (!token) return;
    sessionStorage.removeItem(pendingInvite);
    const hash = `#/join/${token}`;
    if (!location.hash && parseJoinHash(hash)) history.replaceState(history.state, '', hash);
  } catch {
    // Browsers with restricted storage can still use the original hash.
  }
}

type Account = Pick<User, 'uid' | 'displayName' | 'email'>;

function account(user: User | null): Account | null {
  return user && { uid: user.uid, displayName: user.displayName, email: user.email };
}

function errorCode(error: unknown) {
  return error && typeof error === 'object' && 'code' in error ? String(error.code) : '';
}

function useAuthState() {
  const [user, setUser] = useState<Account | null>(null);
  const [loading, setLoading] = useState(isRealMode);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isRealMode) return;
    restoreInvite();
    const client = auth();
    getRedirectResult(client).catch(reason => setError(authErrorMessage(errorCode(reason))));
    return onAuthStateChanged(client, current => {
      setUser(account(current));
      setLoading(false);
    });
  }, []);

  async function run(action: () => Promise<unknown>) {
    if (!isRealMode || busy) return;
    setBusy(true);
    setError('');
    try {
      await action();
    } catch (reason) {
      setError(authErrorMessage(errorCode(reason)));
    } finally {
      setBusy(false);
    }
  }

  return {
    user, loading, busy, error,
    clearError: () => setError(''),
    signInWithGoogle: () => run(async () => {
      const provider = new GoogleAuthProvider();
      try {
        await signInWithPopup(auth(), provider);
      } catch (reason) {
        if (errorCode(reason) !== 'auth/popup-blocked') throw reason;
        const token = parseJoinHash(location.hash);
        try {
          if (token) sessionStorage.setItem(pendingInvite, token);
        } catch {
          // Still try the redirect with the invite in the original URL.
        }
        await signInWithRedirect(auth(), provider).catch(redirectError => {
          restoreInvite();
          throw redirectError;
        });
      }
    }),
    signInWithEmail: (email: string, password: string) =>
      run(() => signInWithEmailAndPassword(auth(), email.trim(), password)),
    signUpWithEmail: (email: string, password: string, displayName: string) => run(async () => {
      const result = await createUserWithEmailAndPassword(auth(), email.trim(), password);
      try {
        await updateProfile(result.user, { displayName: displayName.trim() });
        if (auth().currentUser === result.user) setUser(account(result.user));
      } catch {
        setError('账号已创建，但显示名称未能保存。');
      }
    }),
    signOut: () => run(() => signOut(auth())),
  };
}

const AuthContext = createContext<ReturnType<typeof useAuthState> | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const value = useAuthState();
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth requires AuthProvider');
  return value;
}
