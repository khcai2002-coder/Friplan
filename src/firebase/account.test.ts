import test from 'node:test';
import assert from 'node:assert/strict';
import { accountCapabilities } from './account.ts';

test('Google manages credentials unless a password provider is linked', () => {
  assert.deepEqual(accountCapabilities(['google.com']), {
    canChangeName: true, canChangeEmail: false, canChangePassword: false, canSave: false,
  });
  for (const ids of [['password'], ['google.com', 'password']]) {
    assert.deepEqual(accountCapabilities(ids), {
      canChangeName: true, canChangeEmail: true, canChangePassword: true, canSave: false,
    });
  }
});

test('anonymous guest accounts can change name and save, but cannot change email or password', () => {
  for (const ids of [[], ['google.com'], ['password']]) {
    assert.deepEqual(accountCapabilities(ids, true), {
      canChangeName: true, canChangeEmail: false, canChangePassword: false, canSave: true,
    });
  }
  assert.deepEqual(accountCapabilities([], false), {
    canChangeName: true, canChangeEmail: true, canChangePassword: true, canSave: false,
  });
});
