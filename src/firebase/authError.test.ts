import test from 'node:test';
import assert from 'node:assert/strict';
<<<<<<< HEAD
import {
  authErrorMessage,
  guestAlreadyLinkedOutcome,
  guestPreLinkOutcome,
  guestSaveOutcome,
  resetOutcome,
} from './authError.ts';
=======
import { authErrorMessage, resetOutcome } from './authError.ts';
>>>>>>> origin/main
import { tr } from '../i18n/translate.ts';

test('account changes give specific hints without registration instructions', () => {
  const message = (code: string) => authErrorMessage('auth/' + code, 'account');
  assert.match(message('wrong-password'), /当前密码/);
  assert.equal(message('invalid-credential'), message('wrong-password'));
  assert.match(message('requires-recent-login'), /重新登录/);
  assert.match(message('weak-password'), /密码强度/);
  assert.match(message('email-already-in-use'), /已被使用/);
  assert.match(message('invalid-email'), /有效的邮箱/);
  assert.match(message('operation-not-allowed'), /暂时无法修改/);
  assert.match(message('unauthorized-continue-uri'), /验证链接/);
  assert.match(message('too-many-requests'), /尝试次数过多/);
  assert.match(message('network-request-failed'), /网络/);
});

test('login failures give the same hint for unknown accounts and wrong passwords', () => {
  for (const code of ['invalid-credential', 'wrong-password', 'user-not-found']) {
    assert.equal(authErrorMessage('auth/' + code), '邮箱或密码不正确，请重新输入。');
  }
});

test('registration errors give actionable hints and unknown codes stay private', () => {
  assert.match(authErrorMessage('auth/weak-password'), /至少需要 6 个字符/);
  assert.match(authErrorMessage('auth/email-already-in-use'), /直接登录/);
  assert.equal(authErrorMessage('auth/unknown'), '操作失败，请稍后重试。');
});

test('password reset treats success, unknown accounts and disabled accounts identically', () => {
  const email = 'friend@example.com';
  const existing = resetOutcome(undefined);
  const missing = resetOutcome('auth/user-not-found');
  const disabled = resetOutcome('auth/user-disabled');
  assert.equal(existing, 'sent');
  assert.equal(missing, 'sent');
  assert.equal(disabled, 'sent');

  const format = (outcome: ReturnType<typeof resetOutcome>) =>
    outcome === 'sent' ? tr('login.resetSent', { email }) : tr(outcome);
  assert.equal(format(existing), format(missing));
  assert.equal(format(existing), format(disabled));
  assert.ok(format(existing).includes(email));
});

test('password reset maps rate limit, network, invalid email and unknown errors to the right keys', () => {
  assert.equal(resetOutcome('auth/too-many-requests'), 'auth.tooManyRequests');
  assert.equal(resetOutcome('auth/network-request-failed'), 'auth.networkFailed');
  assert.equal(resetOutcome(undefined, false), 'auth.networkFailed');
  assert.equal(resetOutcome('auth/invalid-email'), 'auth.invalidEmail');
  assert.equal(resetOutcome(''), 'auth.actionFailed');
  assert.equal(resetOutcome('auth/internal-error'), 'auth.actionFailed');
});
<<<<<<< HEAD

test('guest sign-in maps disabled and admin-restricted codes to guestUnavailable and reuses common errors', () => {
  assert.equal(authErrorMessage('auth/operation-not-allowed', 'guest'), tr('auth.guestUnavailable'));
  assert.equal(authErrorMessage('auth/admin-restricted-operation', 'guest'), tr('auth.guestUnavailable'));
  assert.equal(authErrorMessage('auth/too-many-requests', 'guest'), tr('auth.tooManyRequests'));
  assert.equal(authErrorMessage('auth/network-request-failed', 'guest'), tr('auth.networkFailed'));
  assert.equal(authErrorMessage('auth/unknown', 'guest'), tr('auth.actionFailed'));
  // Non-guest login keeps the existing operation-not-allowed message.
  assert.equal(authErrorMessage('auth/operation-not-allowed'), tr('auth.loginMethodDisabled'));
});

test('guest account save maps linking errors and treats already-linked as saved', () => {
  assert.equal(guestSaveOutcome(undefined), 'saved');
  assert.equal(guestSaveOutcome('auth/provider-already-linked'), 'saved');
  assert.equal(guestSaveOutcome('auth/credential-already-in-use'), 'account.saveAlreadyExists');
  assert.equal(guestSaveOutcome('auth/email-already-in-use'), 'account.saveAlreadyExists');
  assert.equal(guestSaveOutcome('auth/weak-password'), 'auth.passwordTooWeak');
  assert.equal(guestSaveOutcome('auth/password-does-not-meet-requirements'), 'auth.passwordTooWeak');
  assert.equal(guestSaveOutcome('auth/invalid-email'), 'auth.invalidEmail');
  assert.equal(guestSaveOutcome('auth/popup-closed-by-user'), 'auth.popupClosed');
  assert.equal(guestSaveOutcome('auth/cancelled-popup-request'), 'auth.popupClosed');
  assert.equal(guestSaveOutcome('auth/popup-blocked'), 'account.savePopupBlocked');
  assert.equal(guestSaveOutcome('auth/requires-recent-login'), 'auth.requiresRecentLogin');
  assert.equal(guestSaveOutcome('auth/too-many-requests'), 'auth.tooManyRequests');
  assert.equal(guestSaveOutcome('auth/network-request-failed'), 'auth.networkFailed');
  assert.equal(guestSaveOutcome('auth/user-disabled'), 'auth.userDisabled');
  assert.equal(guestSaveOutcome('auth/operation-not-allowed'), 'auth.cannotModify');
  assert.equal(guestSaveOutcome('auth/admin-restricted-operation'), 'auth.cannotModify');
  assert.equal(guestSaveOutcome(''), 'auth.actionFailed');
  assert.equal(guestSaveOutcome('auth/internal-error'), 'auth.actionFailed');
});

test('guest pre-link reload stops if already saved, continues if still anonymous, and maps reload errors', () => {
  assert.equal(guestPreLinkOutcome({ reloaded: true, sameUser: true, isAnonymous: false }), 'saved');
  assert.equal(guestPreLinkOutcome({ reloaded: true, sameUser: true, isAnonymous: true }), 'continue');
  assert.equal(guestPreLinkOutcome({ reloaded: true, sameUser: false, isAnonymous: false }), 'auth.requiresRecentLogin');
  assert.equal(
    guestPreLinkOutcome({ reloaded: false, sameUser: true, isAnonymous: true, reloadErrorCode: 'auth/network-request-failed' }),
    'auth.networkFailed',
  );
  assert.equal(
    guestPreLinkOutcome({ reloaded: false, sameUser: true, isAnonymous: true, reloadErrorCode: '' }),
    'auth.networkFailed',
  );
  assert.equal(
    guestPreLinkOutcome({ reloaded: false, sameUser: true, isAnonymous: true, reloadErrorCode: 'auth/user-disabled' }),
    'auth.userDisabled',
  );
  assert.equal(
    guestPreLinkOutcome({ reloaded: false, sameUser: true, isAnonymous: true, reloadErrorCode: 'auth/too-many-requests' }),
    'auth.tooManyRequests',
  );
  assert.equal(
    guestPreLinkOutcome({ reloaded: false, sameUser: true, isAnonymous: true, reloadErrorCode: 'auth/provider-already-linked' }),
    'auth.networkFailed',
  );
});

test('already-linked recovery reports saved only when reload succeeds for the same non-anonymous user', () => {
  assert.equal(guestAlreadyLinkedOutcome({ reloaded: true, sameUser: true, isAnonymous: false }), 'saved');
  assert.equal(guestAlreadyLinkedOutcome({ reloaded: true, sameUser: true, isAnonymous: true }), 'auth.actionFailed');
  assert.equal(guestAlreadyLinkedOutcome({ reloaded: true, sameUser: false, isAnonymous: false }), 'auth.requiresRecentLogin');
  assert.equal(
    guestAlreadyLinkedOutcome({ reloaded: false, sameUser: true, isAnonymous: false, reloadErrorCode: 'auth/network-request-failed' }),
    'auth.networkFailed',
  );
  assert.equal(
    guestAlreadyLinkedOutcome({ reloaded: false, sameUser: true, isAnonymous: false, reloadErrorCode: 'auth/user-disabled' }),
    'auth.userDisabled',
  );
  assert.equal(
    guestAlreadyLinkedOutcome({ reloaded: false, sameUser: true, isAnonymous: false, reloadErrorCode: '' }),
    'auth.actionFailed',
  );
  assert.equal(
    guestAlreadyLinkedOutcome({ reloaded: false, sameUser: true, isAnonymous: false, reloadErrorCode: 'auth/internal-error' }),
    'auth.actionFailed',
  );
  assert.equal(
    guestAlreadyLinkedOutcome({ reloaded: false, sameUser: true, isAnonymous: false, reloadErrorCode: 'auth/provider-already-linked' }),
    'auth.actionFailed',
  );
});
=======
>>>>>>> origin/main
