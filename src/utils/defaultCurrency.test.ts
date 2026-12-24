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

const destinations = [
  ['瑞士', 'Switzerland', 'CHF', ['CHE']],
  ['中国', 'China', 'CNY', ['CNH']],
  ['德国', 'Germany', 'EUR', ['DDM', 'DEM']],
  ['西班牙', 'Spain', 'EUR', ['ESA', 'ESP']],
  ['韩国', 'South Korea', 'KRW', ['KRH']],
] as const;

test('Chinese and English destinations use the current national currency', () => {
  for (const [zh, en, expected] of destinations) {
    assert.equal(resolveDefaultCurrency(zh, null), expected);
    assert.equal(resolveDefaultCurrency(en, null), expected);
  }
});

test('country defaults take priority over retired aliases in the currency list', () => {
  const fakeList = () => destinations.flatMap(([zh, en, , codes]) =>
    codes.map(code => ({ code, zh, en, aliases: [zh, en] }))
  );
  for (const [zh, en, expected] of destinations) {
    for (const name of [zh, en]) {
      assert.equal(resolveDefaultCurrency(name, 'ZZZ', fakeList), expected);
    }
  }
});

test('alias fallback skips currencies outside the supported list', t => {
  t.mock.method(Intl, 'supportedValuesOf', () => ['USD']);
  const fakeList = () => ['DEM', 'USD'].map(code => ({
    code, zh: '', en: '', aliases: ['Atlantis'],
  }));
  assert.equal(resolveDefaultCurrency('Atlantis', null, fakeList), 'USD');
});
