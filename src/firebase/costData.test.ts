import test from 'node:test';
import assert from 'node:assert/strict';
import { costDocToCost, costFields, costsServerConfirmed, costToDocData } from './costData.ts';

test('cost writes whitelist fields and set attribution only on creation', () => {
  const fields = { name: 'Pass', day: 0, currency: 'JPY', amountMinor: 500 };
  const input = { ...fields, name: ' Pass ', id: 'ignored', addedBy: 'other', createdAt: 1 };
  const stamp = { toMillis: () => 123 };
  const data = costToDocData(input, 'u', stamp);
  assert.deepEqual(data, { ...fields, addedBy: 'u', createdAt: stamp });
  assert.deepEqual(costFields(input), fields);
  assert.deepEqual(costDocToCost({ id: 'c', data: () => data }), { ...fields, id: 'c', addedBy: 'u', createdAt: 123 });
  assert.equal(costDocToCost({ id: 'c', data: () => ({ ...data, createdAt: null }) }).createdAt, undefined);
});

test('costsServerConfirmed requires a server snapshot without pending writes', () => {
  assert.equal(costsServerConfirmed({ fromCache: true, hasPendingWrites: false }), false);
  assert.equal(costsServerConfirmed({ fromCache: false, hasPendingWrites: true }), false);
  assert.equal(costsServerConfirmed({ fromCache: true, hasPendingWrites: true }), false);
  assert.equal(costsServerConfirmed({ fromCache: false, hasPendingWrites: false }), true);
});
