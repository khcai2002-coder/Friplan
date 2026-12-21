import test from 'node:test';
import assert from 'node:assert/strict';
import { listCurrencies, prioritizeCurrencies, searchCurrencies } from './currencies.ts';

test('lists every runtime currency with Chinese and English names', () => {
  const currencies = listCurrencies();
  assert.deepEqual(currencies.map(c => c.code), Intl.supportedValuesOf('currency'));
  assert.ok(currencies.every(c => c.zh && c.en));
});

test('searches by code or either name with and without Intl support', () => {
  for (const currencies of [listCurrencies(), listCurrencies({})]) {
    for (const term of [' jPy ', '日元', 'YEN', '日本', 'japan']) {
      assert.ok(searchCurrencies(currencies, term).some(c => c.code === 'JPY'));
    }
    assert.equal(searchCurrencies(currencies, '马币')[0].code, 'MYR');
    assert.equal(searchCurrencies(currencies, 'EUR')[0].code, 'EUR');
    assert.deepEqual(searchCurrencies(currencies, '  '), currencies);
    assert.deepEqual(searchCurrencies(currencies, '???'), []);
  }
});

test('search includes countries using shared currencies and local names beyond the fallback list', () => {
  const list = listCurrencies();
  for (const [term, code] of [['France', 'EUR'], ['葡萄牙', 'EUR'], ['泰国', 'THB'], ['South Korea', 'KRW'], ['越南', 'VND'], ['USA', 'USD']]) {
    assert.ok(searchCurrencies(list, term).some(c => c.code === code), term);
  }
});

test('recent and default currencies lead the list once, keeping all other supported options', () => {
  const list = listCurrencies({});
  const ranked = prioritizeCurrencies(list, ['JPY', 'MYR', 'JPY', 'XXX', 'EUR']);
  assert.deepEqual(ranked.map(c => c.code), ['JPY', 'MYR', 'EUR', 'CNY', 'GBP', 'SGD', 'THB', 'USD']);
});
