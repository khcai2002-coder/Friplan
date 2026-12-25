import test from 'node:test';
import assert from 'node:assert/strict';
import { guestLoginEnabled } from './guestLogin.ts';

test('guestLoginEnabled is true only for exact string 1', () => {
  assert.equal(guestLoginEnabled('1'), true);
  for (const value of [undefined, '', '0', 'true', 'TRUE', 'yes', ' 1', '1 ', '1\n', '2']) {
    assert.equal(guestLoginEnabled(value), false, String(value));
  }
});
