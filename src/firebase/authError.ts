import { tr, type Key } from '../i18n/translate.ts';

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

export function authErrorMessage(code: string, context?: 'account'): string {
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
