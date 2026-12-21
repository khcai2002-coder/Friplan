import test from 'node:test';
import assert from 'node:assert/strict';
import { authErrorMessage } from './authError.ts';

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
