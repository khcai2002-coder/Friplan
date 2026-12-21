import test from 'node:test';
import assert from 'node:assert/strict';
import type { MemoItem } from '../types/trip';
import {
  doneDocToUid, doneToDocData, memoDocToMemo, memoToDocData, privateMemoDocToMemo, privateMemoToDocData,
} from './memoData.ts';
import { listenForMemos } from './memoSync.ts';

const timestamp = { toMillis: () => 123 };
const snapshot = (id: string, data: Record<string, unknown> = {}) => ({ id, data: () => data });
const fields = { text: 'Pack', ownerMode: 'some' as const, ownerIds: ['b'], reminderTime: '12:00' };
const input = { ...fields, createdBy: 'fake', createdAt: 1, completed: true, derived: true, doneBy: ['b'] };

test('public writes fix authorship and omit local state, reads start without ticks', () => {
  const data = memoToDocData(input, 'a');
  assert.deepEqual(data, { ...fields, createdBy: 'a' });
  assert.deepEqual(memoDocToMemo(snapshot('m', { ...data, createdAt: timestamp, doneBy: ['b'] })), {
    ...data, id: 'm', scope: 'public', createdAt: 123, doneBy: [],
  });
  const all = { text: 'Pack', ownerMode: 'all' as const, ownerIds: [] };
  assert.deepEqual(memoToDocData(all, 'a'), { ...all, createdBy: 'a' });
  assert.equal(memoDocToMemo(snapshot('m', all)).createdAt, 0);
});

test('memo converters omit invalid reminders and retain up to 40 characters', () => {
  for (const reminderTime of [null, 42, {}, 'a'.repeat(41)]) {
    const doc = snapshot('m', { reminderTime });
    assert.equal(memoDocToMemo(doc).reminderTime, undefined);
    assert.equal(privateMemoDocToMemo(doc, 'a').reminderTime, undefined);
  }
  for (const reminderTime of ['2026-12-21T09:00', 'a'.repeat(40), 'a'.repeat(41)]) {
    const expected = reminderTime.length > 40 ? undefined : reminderTime;
    assert.equal(memoToDocData({ ...fields, reminderTime }, 'a').reminderTime, expected);
    assert.equal(privateMemoToDocData({ ...fields, reminderTime }).reminderTime, expected);
  }
});

test('tick payload contains only server time and identity comes from the document ID', () => {
  assert.deepEqual(doneToDocData(timestamp), { doneAt: timestamp });
  assert.equal(doneDocToUid(snapshot('b', { uid: 'a' })), 'b');
});

test('private memos take ownership from the path and start incomplete', () => {
  const data = privateMemoToDocData(input);
  assert.deepEqual(data, { text: 'Pack', reminderTime: '12:00', completed: false });
  assert.deepEqual(privateMemoToDocData({ text: 'Pack' }), { text: 'Pack', completed: false });
  assert.deepEqual(privateMemoDocToMemo(snapshot('p', { ...data, completed: true, createdAt: timestamp }), 'a'), {
    ...data, completed: true, id: 'p', createdAt: 123, scope: 'private', ownerId: 'a', createdBy: 'a',
  });
});

test('merge independent snapshots, retain ticks on edits and stop removed or failed streams', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  type Watch = Parameters<typeof listenForMemos>[0];
  const streams = new Map<string, { next: Parameters<Watch>[1]; fail: Parameters<Watch>[2] }>();
  let rows: MemoItem[] = [];
  const errors: string[] = [];
  const stop = listenForMemos((path, next, fail) => {
    const key = path.join('/');
    assert.ok(!streams.has(key));
    streams.set(key, { next, fail });
    return () => { streams.delete(key); };
  }, 'a', result => { rows = result; }, code => errors.push(code));

  const parents = streams.get('memos')!;
  parents.next([snapshot('m', fields), snapshot('n', fields)]);
  assert.deepEqual(rows.map(row => row.id), ['m', 'n']);
  streams.get('privateMemos/a/items')!.next([snapshot('p', { text: 'Plan', createdAt: timestamp })]);
  streams.get('memos/m/done')!.next([snapshot('b')]);
  parents.next([snapshot('m', { ...fields, text: 'Edited' })]);
  assert.equal(streams.has('memos/n/done'), false);
  assert.deepEqual(rows.map(row => row.text), ['Plan', 'Edited']);
  assert.deepEqual(rows[1].doneBy, ['b']);
  streams.get('memos/m/done')!.fail('permission-denied');
  assert.deepEqual(errors, ['permission-denied']);
  stop();
  t.mock.timers.tick(5000);
  assert.equal(streams.size, 0);
});
