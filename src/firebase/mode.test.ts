import test from 'node:test';
import assert from 'node:assert/strict';
import { isRealMode } from './mode.ts';

const env = {
  VITE_FIREBASE_API_KEY: 'fake-key',
  VITE_FIREBASE_AUTH_DOMAIN: 'example.invalid',
  VITE_FIREBASE_PROJECT_ID: 'demo-project',
  VITE_FIREBASE_STORAGE_BUCKET: 'demo-bucket',
  VITE_FIREBASE_MESSAGING_SENDER_ID: '123',
  VITE_FIREBASE_APP_ID: 'fake-app',
};

test('enables real mode only with all six Firebase values', () => {
  assert.equal(isRealMode(env), true);
  assert.equal(isRealMode({}), false);
  for (const key of Object.keys(env)) {
    for (const value of [undefined, '', '   ']) {
      assert.equal(isRealMode({ ...env, [key]: value }), false, key);
    }
  }
});
