import test from 'node:test';
import assert from 'node:assert/strict';
import { costDocToCost, costFields, costsServerConfirmed, costToDocData, deliverCostsSnapshot } from './costData.ts';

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

test('deliverCostsSnapshot drops pending writes while notifying pending callback', () => {
  const doc = { id: 'c1', data: () => ({ name: 'Pass', day: 2, currency: 'JPY', amountMinor: 500, addedBy: 'u', createdAt: { toMillis: () => 10 } }) };
  const received: { ids: string[]; serverConfirmed: boolean }[] = [];
  let pendingCount = 0;
  let costsSyncedId = '';
  const receive = (rows: { id: string }[], serverConfirmed: boolean) => {
    received.push({ ids: rows.map(r => r.id), serverConfirmed });
    costsSyncedId = serverConfirmed ? 'trip-1' : '';
  };
  const onPending = () => {
    pendingCount += 1;
    costsSyncedId = '';
  };

  deliverCostsSnapshot({ docs: [doc], metadata: { fromCache: true, hasPendingWrites: false } }, receive, onPending);
  assert.equal(costsSyncedId, '');
  assert.equal(pendingCount, 0);

  deliverCostsSnapshot({ docs: [doc], metadata: { fromCache: false, hasPendingWrites: false } }, receive, onPending);
  assert.equal(costsSyncedId, 'trip-1');
  assert.equal(pendingCount, 0);

  // Local pending write: snapshot rows are dropped, but pending callback clears synced state.
  deliverCostsSnapshot({ docs: [doc, { ...doc, id: 'c2' }], metadata: { fromCache: false, hasPendingWrites: true } }, receive, onPending);
  assert.equal(received.length, 2);
  assert.equal(pendingCount, 1);
  assert.equal(costsSyncedId, '');

  // Optional pending callback may be omitted without throwing.
  deliverCostsSnapshot({ docs: [doc], metadata: { fromCache: true, hasPendingWrites: true } }, receive);
  assert.equal(received.length, 2);

  // Acknowledged write restores server-confirmed state with updated rows.
  deliverCostsSnapshot({ docs: [doc, { ...doc, id: 'c2' }], metadata: { fromCache: false, hasPendingWrites: false } }, receive, onPending);
  assert.deepEqual(received[2], { ids: ['c1', 'c2'], serverConfirmed: true });
  assert.equal(costsSyncedId, 'trip-1');
});
