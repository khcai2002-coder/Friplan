import { tr, type Key } from '../i18n/translate.ts';
<<<<<<< HEAD
=======

export type ResetOutcome =
  | 'sent'
  | Extract<Key, 'auth.tooManyRequests' | 'auth.networkFailed' | 'auth.invalidEmail' | 'auth.actionFailed'>;

export function resetOutcome(code: string | undefined, online = true): ResetOutcome {
  if (!online) return 'auth.networkFailed';
  switch (code) {
    case undefined:
    case 'auth/user-not-found':
    case 'auth/user-disabled':
      return 'sent';
    case 'auth/too-many-requests':
      return 'auth.tooManyRequests';
    case 'auth/network-request-failed':
      return 'auth.networkFailed';
    case 'auth/invalid-email':
      return 'auth.invalidEmail';
    default:
      return 'auth.actionFailed';
  }
}
>>>>>>> origin/main

export type ResetOutcome =
  | 'sent'
  | Extract<Key, 'auth.tooManyRequests' | 'auth.networkFailed' | 'auth.invalidEmail' | 'auth.actionFailed'>;

export function resetOutcome(code: string | undefined, online = true): ResetOutcome {
  if (!online) return 'auth.networkFailed';
  switch (code) {
    case undefined:
    case 'auth/user-not-found':
    case 'auth/user-disabled':
      return 'sent';
    case 'auth/too-many-requests':
      return 'auth.tooManyRequests';
    case 'auth/network-request-failed':
      return 'auth.networkFailed';
    case 'auth/invalid-email':
      return 'auth.invalidEmail';
    default:
      return 'auth.actionFailed';
  }
}

export type GuestSaveOutcome =
  | 'saved'
  | Extract<
      Key,
      | 'account.saveAlreadyExists'
      | 'auth.passwordTooWeak'
      | 'auth.invalidEmail'
      | 'auth.popupClosed'
      | 'account.savePopupBlocked'
      | 'auth.requiresRecentLogin'
      | 'auth.tooManyRequests'
      | 'auth.networkFailed'
      | 'auth.userDisabled'
      | 'auth.cannotModify'
      | 'auth.actionFailed'
    >;

export function guestSaveOutcome(code: string | undefined): GuestSaveOutcome {
  switch (code) {
    case undefined:
    case 'auth/provider-already-linked':
      return 'saved';
    case 'auth/credential-already-in-use':
    case 'auth/email-already-in-use':
      return 'account.saveAlreadyExists';
    case 'auth/weak-password':
    case 'auth/password-does-not-meet-requirements':
      return 'auth.passwordTooWeak';
    case 'auth/invalid-email':
      return 'auth.invalidEmail';
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return 'auth.popupClosed';
    case 'auth/popup-blocked':
      return 'account.savePopupBlocked';
    case 'auth/requires-recent-login':
      return 'auth.requiresRecentLogin';
    case 'auth/too-many-requests':
      return 'auth.tooManyRequests';
    case 'auth/network-request-failed':
      return 'auth.networkFailed';
    case 'auth/user-disabled':
      return 'auth.userDisabled';
    case 'auth/operation-not-allowed':
    case 'auth/admin-restricted-operation':
      return 'auth.cannotModify';
    default:
      return 'auth.actionFailed';
  }
}

export type GuestSaveErrorKey = Exclude<GuestSaveOutcome, 'saved'>;

export interface GuestReloadState {
  reloaded: boolean;
  sameUser: boolean;
  isAnonymous: boolean;
  reloadErrorCode?: string;
}

function guestReloadErrorKey(code: string | undefined, defaultToNetwork: boolean): GuestSaveErrorKey {
  const mapped = guestSaveOutcome(code || (defaultToNetwork ? 'auth/network-request-failed' : ''));
  return mapped === 'saved' ? (defaultToNetwork ? 'auth.networkFailed' : 'auth.actionFailed') : mapped;
}

export function guestPreLinkOutcome(state: GuestReloadState): 'continue' | GuestSaveOutcome {
  if (!state.reloaded) return guestReloadErrorKey(state.reloadErrorCode, true);
  if (!state.sameUser) return 'auth.requiresRecentLogin';
  if (!state.isAnonymous) return 'saved';
  return 'continue';
}

export function guestAlreadyLinkedOutcome(state: GuestReloadState): GuestSaveOutcome {
  if (!state.reloaded) return guestReloadErrorKey(state.reloadErrorCode, false);
  if (!state.sameUser) return 'auth.requiresRecentLogin';
  if (state.isAnonymous) return 'auth.actionFailed';
  return 'saved';
}

export function authErrorMessage(code: string, context?: 'account' | 'guest'): string {
  if (context === 'guest') {
    switch (code) {
      case 'auth/operation-not-allowed':
      case 'auth/admin-restricted-operation': return tr('auth.guestUnavailable');
    }
  }
  if (context === 'account') {
    switch (code) {
      case 'auth/invalid-credential':
      case 'auth/wrong-password': return tr('auth.wrongCurrentPassword');
      case 'auth/email-already-in-use': return tr('auth.emailInUse');
      case 'auth/password-does-not-meet-requirements':
      case 'auth/weak-password': return tr('auth.passwordTooWeak');
      case 'auth/operation-not-allowed': return tr('auth.cannotModify');
      case 'auth/unauthorized-continue-uri': return tr('auth.invalidVerifyConfig');
    }
  }
  switch (code) {
    case 'auth/requires-recent-login': return tr('auth.requiresRecentLogin');
    case 'auth/invalid-email': return tr('auth.invalidEmail');
    case 'auth/invalid-credential':
    case 'auth/user-not-found':
    case 'auth/wrong-password': return tr('auth.invalidCredentials');
    case 'auth/email-already-in-use': return tr('auth.emailAlreadyRegistered');
    case 'auth/weak-password': return tr('auth.passwordMinSix');
    case 'auth/user-disabled': return tr('auth.userDisabled');
    case 'auth/too-many-requests': return tr('auth.tooManyRequests');
    case 'auth/network-request-failed': return tr('auth.networkFailed');
    case 'auth/popup-closed-by-user': return tr('auth.popupClosed');
    case 'auth/unauthorized-domain':
    case 'auth/operation-not-allowed': return tr('auth.loginMethodDisabled');
    default: return tr('auth.actionFailed');
  }
}
