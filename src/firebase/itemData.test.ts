import test from 'node:test';
import assert from 'node:assert/strict';
import { dayMoveFields, itemDocToItem, itemFields, itemToDocData } from './itemData.ts';

test('a move drops the old day pin without changing the destination pin or same-day edits', () => {
  const pinned = itemDocToItem({ id: 's', data: () => ({ day: 1, isDayPrimary: true }) });
  assert.deepEqual(dayMoveFields(1, 1), { day: 1 });
  assert.deepEqual(dayMoveFields(2, 1), { day: 2, isDayPrimary: false });
  const patch = itemFields({ ...pinned, day: 2 }, pinned.day);
  const moved = itemDocToItem({ id: pinned.id, data: () => ({ isDayPrimary: true, ...patch }) });
  assert.deepEqual(moved, { ...pinned, day: 2, isDayPrimary: false });
  assert.equal('isDayPrimary' in itemFields(pinned, pinned.day), false);
});

test('missing stop fields default to a confirmed, unvisited stop', () => {
  assert.deepEqual(itemDocToItem({ id: 's', data: () => ({}) }), {
    id: 's', day: 1, time: '', title: '', location: '', description: '', costName: '', costAmount: 0,
    currency: 'EUR', lat: 0, lng: 0, category: '其他', completed: false,
    isDayPrimary: false, confirmed: true, addedBy: '', createdBy: '',
  });
});

test('only pending stops retain a note of up to 120 characters', () => {
  const note = '问'.repeat(120);
  const stop = itemDocToItem({ id: 's', data: () => ({ pending: true, pendingNote: note }) });
  assert.equal(stop.pendingNote, note);
  assert.equal(itemToDocData({ ...stop, pendingNote: note + '字' }, 'u').pendingNote, note);
  assert.equal(itemFields({ ...stop, pendingNote: '订位' }).pendingNote, '订位');
  assert.equal('pendingNote' in itemFields({ ...stop, pendingNote: '' }), false);
  assert.equal('pendingNote' in itemFields({ ...stop, confirmed: true }), false);
  assert.equal(itemDocToItem({ id: 's', data: () => ({ pending: false, pendingNote: note }) }).pendingNote, undefined);
});

test('stop serialization uses the signed-in author and only editable fields on update', () => {
  const fields = {
    day: 2, time: '12:00', title: 'Lunch', location: 'Cafe', description: 'Patio',
    costName: 'Lunch set', costAmount: 20, currency: 'MYR', lat: 3, lng: 101, category: '餐饮' as const,
  };
  assert.equal(itemFields({ ...fields, costName: undefined }).costName, '');
  const input = { ...fields, id: 's', createdBy: 'Sam', addedBy: 'other', isDayPrimary: true };
  assert.equal(itemToDocData(fields, 'u').isDayPrimary, false);
  assert.deepEqual(itemToDocData(input, 'u'), { ...fields, isDayPrimary: true, pending: false, completed: false, addedBy: 'u' });
  for (const confirmed of [true, false]) {
    const data = itemToDocData({ ...input, confirmed, completed: true }, 'u');
    assert.equal(data.pending, !confirmed);
    const item = itemDocToItem({ id: 's', data: () => data });
    assert.equal(item.costName, fields.costName);
    assert.equal(item.confirmed, confirmed);
    assert.equal(item.addedBy, 'u');
    assert.equal(item.completed, true);
    assert.equal(item.isDayPrimary, true);
    const edits = { lat: 4, lng: 102, day: 3, time: '14:00', title: 'Tea' };
    const patch = itemFields({ ...item, ...edits, isDayPrimary: false });
    const updated = itemDocToItem({ id: 's', data: () => ({ ...data, ...patch }) });
    assert.deepEqual(updated, { ...item, ...edits });
    assert.deepEqual(itemFields(item), { ...fields, pending: !confirmed });
  }
});
