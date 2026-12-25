import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { User } from 'firebase/auth';
import { authErrorMessage, guestSaveOutcome, resetOutcome } from './authError';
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

type Account = Pick<User, 'uid' | 'displayName' | 'email' | 'isAnonymous'> & {
  capabilities: ReturnType<typeof accountCapabilities>;
};

function account(user: User | null): Account | null {
  return user && {
    uid: user.uid, displayName: user.displayName, email: user.email, isAnonymous: user.isAnonymous,
    capabilities: accountCapabilities(user.providerData.map(provider => provider.providerId), user.isAnonymous),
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

  async function run(action: (client: AuthClient) => Promise<unknown>, context?: 'guest') {
    if (!sdk || busy) return;
    setBusy(true);
    setError('');
    try {
      await action(sdk);
    } catch (reason) {
      setError(authErrorMessage(errorCode(reason), context));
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
      if (change.kind === 'saveGoogle' || change.kind === 'saveEmail') {
        if (!user.capabilities.canSave) return t('account.cannotChangeLogin');
        try {
          if (change.kind === 'saveGoogle') {
            const result = await sdk.linkWithPopup(current, new sdk.GoogleAuthProvider());
            if (sdk.auth().currentUser?.uid === current.uid) setUser(account(result.user));
            return t('account.saved');
          }
          const email = change.email.trim();
          if (!email) return t('auth.invalidEmail');
          if (Array.from(change.password).length < 8) return t('account.passwordMinLength');
          const credential = sdk.EmailAuthProvider.credential(email, change.password);
          const result = await sdk.linkWithCredential(current, credential);
          if (sdk.auth().currentUser?.uid === current.uid) setUser(account(result.user));
          return t('account.saved');
        } catch (reason) {
          const outcome = guestSaveOutcome(errorCode(reason));
          if (outcome === 'saved') {
            await current.reload().catch(() => {});
            const refreshed = sdk.auth().currentUser;
            if (refreshed && refreshed.uid === current.uid) setUser(account(refreshed));
            return t('account.saved');
          }
          return t(outcome);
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

  async function signInAsGuest(name: string) {
    if (!sdk || busy) return;
    const displayName = name.trim();
    if (!displayName || Array.from(displayName).length > 20) {
      setError(t('account.displayNameLength'));
      return;
    }
    await run(async ({ auth, signInAnonymously, updateProfile }) => {
      const result = await signInAnonymously(auth());
      try {
        await updateProfile(result.user, { displayName });
        if (auth().currentUser === result.user) setUser(account(result.user));
      } catch {
        setError(t('auth.accountCreatedNameFailed'));
      }
    }, 'guest');
  }

  return {
    user, loading, busy, error, saveAccount, resetPassword, signInAsGuest,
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
