import test from 'node:test';
import assert from 'node:assert/strict';
import { authErrorMessage } from './authError.ts';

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
