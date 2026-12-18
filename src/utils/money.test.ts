import assert from 'node:assert/strict';
import test from 'node:test';
import type { ItineraryItem } from '../types/trip';
import { parseCents, splitPerPerson } from './money.ts';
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
  assert.equal(aggregateReceiptByCategory(items, 2, 'myr').perPerson, 40);
  assert.equal(aggregateReceiptByCategory(items, 2, 'JPY').perPerson, 1000);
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

for (const [members, total, expected] of [
  [4, 480, 120], [3, 100, 33.33], [2, 0.05, 0.03], [2, 0.03, 0.02],
  [1, 22.76, 22.76], [0, 22.76, 22.76],
]) {
  test(`EUR ${total} across ${members} members gives EUR ${expected} per person`, () => {
    assert.equal(splitPerPerson(total, members), expected);
    assert.equal(aggregateReceiptByCategory([stop('EUR', total)], members).perPerson, expected);
  });
}
