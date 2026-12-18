import test from 'node:test';
import assert from 'node:assert/strict';
import { listCurrencies, searchCurrencies } from './currencies.ts';

test('lists every runtime currency with Chinese and English names', () => {
  const currencies = listCurrencies();
  assert.deepEqual(currencies.map(c => c.code), Intl.supportedValuesOf('currency'));
  assert.ok(currencies.every(c => c.zh && c.en));
});

test('searches by code or either name with and without Intl support', () => {
  for (const currencies of [listCurrencies(), listCurrencies({})]) {
    for (const term of [' jPy ', '日元', 'YEN']) {
      assert.ok(searchCurrencies(currencies, term).some(c => c.code === 'JPY'));
    }
    assert.equal(searchCurrencies(currencies, '马币')[0].code, 'MYR');
    assert.equal(searchCurrencies(currencies, 'EUR')[0].code, 'EUR');
    assert.deepEqual(searchCurrencies(currencies, '  '), currencies);
    assert.deepEqual(searchCurrencies(currencies, '???'), []);
  }
});
