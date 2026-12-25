import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { User } from 'firebase/auth';
import { authErrorMessage, resetOutcome } from './authError';
import { accountCapabilities, type AccountChange } from './account';
import { useT } from '../i18n';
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

type Account = Pick<User, 'uid' | 'displayName' | 'email'> & {
  capabilities: ReturnType<typeof accountCapabilities>;
};

function account(user: User | null): Account | null {
  return user && {
    uid: user.uid, displayName: user.displayName, email: user.email,
    capabilities: accountCapabilities(user.providerData.map(provider => provider.providerId)),
  };
}

function errorCode(error: unknown) {
  return error && typeof error === 'object' && 'code' in error ? String(error.code) : '';
}

type AuthClient = typeof import('./authClient');

function useAuthState(sdk?: AuthClient) {
  const { t } = useT();
  const [user, setUser] = useState<Account | null>(null);
  const [loading, setLoading] = useState(Boolean(sdk));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!sdk) return;
    const { auth, getRedirectResult, onAuthStateChanged } = sdk;
    restoreInvite();
    const client = auth();
    getRedirectResult(client).catch(reason => setError(authErrorMessage(errorCode(reason))));
    return onAuthStateChanged(client, current => {
      setUser(account(current));
      setLoading(false);
    });
  }, [sdk]);

  async function run(action: (client: AuthClient) => Promise<unknown>) {
    if (!sdk || busy) return;
    setBusy(true);
    setError('');
    try {
      await action(sdk);
    } catch (reason) {
      setError(authErrorMessage(errorCode(reason)));
    } finally {
      setBusy(false);
    }
  }

  async function saveAccount(change: AccountChange): Promise<string> {
    const current = sdk?.auth().currentUser;
    if (!sdk || !current || current.uid !== user?.uid) return t('auth.requiresRecentLogin');
    if (busy) return t('auth.tryAgainLater');
    setBusy(true);
    try {
      if (change.kind === 'name') {
        const displayName = change.displayName.trim();
        if (!displayName || Array.from(displayName).length > 20) return t('account.displayNameLength');
        await sdk.updateProfile(current, { displayName });
        if (sdk.auth().currentUser === current) setUser(account(current));
        try {
          const { updateMemberNames } = await import('./trips');
          const { succeeded, failed } = await updateMemberNames(current.uid, displayName);
          return t('account.nameSavedSyncSummary', { succeeded, failed });
        } catch {
          return t('account.nameSavedSyncFailed');
        }
      }
      if (!current.email || !user.capabilities.canChangePassword) return t('account.cannotChangeLogin');
      const credential = sdk.EmailAuthProvider.credential(current.email, change.currentPassword);
      await sdk.reauthenticateWithCredential(current, credential);
      if (change.kind === 'email') {
        const newEmail = change.newEmail.trim();
        await sdk.verifyBeforeUpdateEmail(current, newEmail);
        return t('account.verifyEmailSent', { email: newEmail });
      }
      await sdk.updatePassword(current, change.password);
      return t('account.passwordUpdated');
    } catch (reason) {
      return authErrorMessage(errorCode(reason), 'account');
    } finally {
      setBusy(false);
    }
  }

  async function resetPassword(email: string): Promise<boolean> {
    if (!sdk || busy) return false;
    const trimmed = email.trim();
    if (!trimmed) {
      setError(t('auth.invalidEmail'));
      return false;
    }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setError(t('auth.networkFailed'));
      return false;
    }
    setBusy(true);
    setError('');
    try {
      await sdk.sendPasswordResetEmail(sdk.auth(), trimmed);
      return resetOutcome(undefined) === 'sent';
    } catch (reason) {
      const outcome = resetOutcome(errorCode(reason));
      if (outcome === 'sent') return true;
      setError(t(outcome));
      return false;
    } finally {
      setBusy(false);
    }
  }

  return {
    user, loading, busy, error, saveAccount, resetPassword,
    clearError: () => setError(''),
    signInWithGoogle: () => run(async ({ auth, GoogleAuthProvider, signInWithPopup, signInWithRedirect }) => {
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
      run(({ auth, signInWithEmailAndPassword }) => signInWithEmailAndPassword(auth(), email.trim(), password)),
    signUpWithEmail: (email: string, password: string, displayName: string) => run(async ({ auth, createUserWithEmailAndPassword, updateProfile }) => {
      const result = await createUserWithEmailAndPassword(auth(), email.trim(), password);
      try {
        await updateProfile(result.user, { displayName: displayName.trim() });
        if (auth().currentUser === result.user) setUser(account(result.user));
      } catch {
        setError(t('auth.accountCreatedNameFailed'));
      }
    }),
    signOut: () => run(({ auth, signOut }) => signOut(auth())),
  };
}

const AuthContext = createContext<ReturnType<typeof useAuthState> | null>(null);

export function AuthProvider({ children, sdk }: { children: ReactNode; sdk?: AuthClient }) {
  const value = useAuthState(sdk);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth requires AuthProvider');
  return value;
}
