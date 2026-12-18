import test from 'node:test';
import assert from 'node:assert/strict';
import { itemDocToItem, itemFields, itemToDocData } from './itemData.ts';

test('missing stop fields default to a confirmed, unvisited stop', () => {
  assert.deepEqual(itemDocToItem({ id: 's', data: () => ({}) }), {
    id: 's', day: 1, time: '', title: '', location: '', description: '', costName: '', costAmount: 0,
    currency: 'EUR', lat: 0, lng: 0, category: '其他', completed: false,
    confirmed: true, addedBy: '', createdBy: '',
  });
});

test('stop serialization uses the signed-in author and only editable fields on update', () => {
  const fields = {
    day: 2, time: '12:00', title: 'Lunch', location: 'Cafe', description: 'Patio',
    costName: 'Lunch set', costAmount: 20, currency: 'MYR', lat: 3, lng: 101, category: '餐饮' as const,
  };
  assert.equal(itemFields({ ...fields, costName: undefined }).costName, '');
  const input = { ...fields, id: 's', createdBy: 'Sam', addedBy: 'other', isDayPrimary: true };
  assert.deepEqual(itemToDocData(input, 'u'), { ...fields, pending: false, completed: false, addedBy: 'u' });
  for (const confirmed of [true, false]) {
    const data = itemToDocData({ ...input, confirmed, completed: true }, 'u');
    assert.equal(data.pending, !confirmed);
    const item = itemDocToItem({ id: 's', data: () => data });
    assert.equal(item.costName, fields.costName);
    assert.equal(item.confirmed, confirmed);
    assert.equal(item.addedBy, 'u');
    assert.equal(item.completed, true);
    assert.deepEqual(itemFields(item), { ...fields, pending: !confirmed });
  }
});
