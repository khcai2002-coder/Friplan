import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveDefaultCurrency } from './defaultCurrency.ts';

test('last used currency takes priority over the trip country', () => {
  assert.equal(resolveDefaultCurrency('Japan', 'USD'), 'USD');
});

test('malformed and unknown stored currencies are ignored', () => {
  for (const code of ['usd', ' USD', 'US', 'ZZZ']) {
    assert.equal(resolveDefaultCurrency('Japan', code), 'JPY');
  }
});

test('destination country matches Chinese and English aliases', () => {
  for (const destination of ['日本', 'Japan', '日本 · 东京']) {
    assert.equal(resolveDefaultCurrency(destination, null), 'JPY');
  }
});

test('unknown and empty destinations fall back to MYR', () => {
  assert.equal(resolveDefaultCurrency('Atlantis', null), 'MYR');
  assert.equal(resolveDefaultCurrency('', null), 'MYR');
});
