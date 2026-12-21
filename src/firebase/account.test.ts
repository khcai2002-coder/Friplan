import test from 'node:test';
import assert from 'node:assert/strict';
import { accountCapabilities } from './account.ts';

test('Google manages credentials unless a password provider is linked', () => {
  assert.deepEqual(accountCapabilities(['google.com']), {
    canChangeName: true, canChangeEmail: false, canChangePassword: false,
  });
  for (const ids of [['password'], ['google.com', 'password']]) {
    assert.deepEqual(accountCapabilities(ids), {
      canChangeName: true, canChangeEmail: true, canChangePassword: true,
    });
  }
});
