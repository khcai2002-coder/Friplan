import assert from 'node:assert/strict';
import test from 'node:test';
import type { ItineraryItem } from '../types/trip';
import { currencyDecimals, formatMinor, fromMinor, parseAmountInput, parseCents, sanitizeAmountInput, toMinor } from './money.ts';
import {
  aggregateBudgetByCurrency, aggregateReceiptByCategory, formatCurrencyAmount,
} from './tripRules.ts';

function stop(currency: string, costAmount: number): ItineraryItem {
  return {
    currency, costAmount, day: 1, category: '交通', id: 's', time: '', title: '',
    location: '', description: '', lat: 0, lng: 0, createdBy: 'u',
  };
}

test('whole totals omit .00', () => {
  const [group] = aggregateBudgetByCurrency([stop('MYR', 50), stop('MYR', 120)]);
  assert.equal(formatCurrencyAmount(group.currency, group.total), 'MYR 170');
});

test('currency groups combine mixed case and keep whole yen separate', () => {
  const items = [stop('myr', 50), stop('MYR', 30), stop('JPY', 2000)];
  const groups = aggregateBudgetByCurrency(items);
  assert.deepEqual(Object.fromEntries(groups.map(g => [g.currency, g.total])), {
    MYR: 80, JPY: 2000,
  });
  assert.equal(aggregateReceiptByCategory(items, 2, 'myr').total, 80);
  assert.equal(aggregateReceiptByCategory(items, 2, 'JPY').total, 2000);
});

test('currency and category totals sum cents', () => {
  assert.equal(parseCents('12.50'), 1250);
  const receipt = aggregateReceiptByCategory([stop('EUR', 12.50), stop('EUR', 10.26)], 1);
  assert.equal(receipt.total, 22.76);
  assert.equal(receipt.categories[0].amount, 22.76);
});

test('more than two decimal places fail validation before number conversion', () => {
  assert.equal(parseCents('10.255'), null);
  assert.equal(parseCents('10.250'), null);
});

test('empty and zero costs produce no receipt rows or currency groups', () => {
  assert.equal(parseCents(''), 0);
  assert.equal(parseCents('0'), 0);
  const receipt = aggregateReceiptByCategory([stop('EUR', 0)], 2);
  assert.deepEqual(receipt.availableCurrencies, []);
  assert.deepEqual(receipt.categories, []);
  assert.deepEqual(receipt.items, []);
});

test('negative costs fail validation', () => {
  assert.equal(parseCents('-20'), null);
});

test('currency precision, legacy rounding and display agree', () => {
  for (const code of 'JPY KRW VND CLP ISK UGX PYG RWF XAF XOF XPF KMF GNF VUV DJF BIF'.split(' ')) {
    assert.equal(currencyDecimals(code), 0);
    assert.equal(toMinor(999.5, code), 1000);
    assert.equal(formatMinor(1000, code), code + ' 1,000');
  }
  for (const code of 'BHD KWD OMR JOD TND IQD LYD'.split(' ')) {
    assert.equal(currencyDecimals(code), 3);
    assert.equal(toMinor(fromMinor(12345, code), code), 12345);
    assert.equal(formatMinor(12500, code), code + ' 12.500');
  }
  assert.equal(formatMinor(1250, 'myr'), 'MYR 12.50');
  assert.equal(formatMinor(1200, 'MYR'), 'MYR 12');
});

test('typing trims fractions while parsing rejects invalid precision and overflow', () => {
  assert.equal(sanitizeAmountInput('-1a2.3.456', 'MYR'), '12.34');
  assert.equal(sanitizeAmountInput('12.34', 'JPY'), '12');
  assert.equal(sanitizeAmountInput('12.3456', 'KWD'), '12.345');
  assert.equal(parseAmountInput(' ', 'JPY'), 0);
  assert.equal(parseAmountInput('12.0', 'JPY'), null);
  assert.equal(parseAmountInput('.123', 'KWD'), 123);
  assert.equal(parseAmountInput('999999999.999', 'KWD'), 999999999999);
  for (const text of ['.', '-1', '1..2', '1.000', '1e2', '10000000000', '9007199254740993']) {
    assert.equal(parseAmountInput(text, 'MYR'), null);
  }
});
