import assert from 'node:assert/strict';
import test from 'node:test';
import { docToTrip } from '../firebase/tripData.ts';
import {
  canDeleteTrip, canEndTrip, canLeaveTrip, canManageItem, canManageMemo,
  canRemoveMember, isHistoryTrip, stopAdderLabel,
} from './tripRules.ts';

const now = new Date('2028-03-01T23:59:59Z');
const fields = { startDate: '2028-02-28', endDate: '2028-03-01', status: 'active' } as const;
const member = (id: string) => ({
  id, data: () => ({ role: id === 'a' ? 'organizer' : 'friend', displayName: id.toUpperCase(), avatarBg: '#abc' }),
});
const docs = ['a', 'b', 'c'].map(member);
const trip = docToTrip({ id: 't', data: () => fields }, docs, '', now, [member('d')]);
const [organizer, friend, other] = trip.members;

test('history starts at noon UTC the day after return', () => {
  assert.equal(isHistoryTrip(fields, new Date('2028-03-01T00:00:00Z')), false);
  assert.equal(isHistoryTrip(fields, now), false);
  assert.equal(isHistoryTrip({ ...fields, endDate: '2028-02-29' }, now), true);
  for (const [before, cutoff] of [
    ['2028-03-02T11:59:59.999Z', '2028-03-02T12:00:00.000Z'],
    ['2028-03-02T03:59:59.999-08:00', '2028-03-02T04:00:00.000-08:00'],
    ['2028-03-03T00:59:59.999+13:00', '2028-03-03T01:00:00.000+13:00'],
  ]) {
    assert.equal(isHistoryTrip(fields, new Date(before)), false);
    assert.equal(isHistoryTrip(fields, new Date(cutoff)), true);
  }
});

test('malformed dates do not trigger history and locks take effect immediately', () => {
  for (const endDate of ['', 'n/a', '2027-1-01', '2027-02-29', '2027-13-01']) {
    assert.equal(isHistoryTrip({ ...fields, endDate }, now), false);
    assert.equal(isHistoryTrip({ status: 'locked', endDate }, now), true);
  }
  const ended = docToTrip({ id: 't', data: () => ({
    ...fields, status: 'locked', endedAt: { toMillis: () => 123 }, deleting: true,
  }) }, docs, '', now);
  assert.equal(ended.isHistory, true);
  assert.equal(ended.endedAt, 123);
  assert.equal(ended.deleting, true);
  assert.equal(ended.countdownLabel, '旅程已结束');
});

test('trip history follows UTC across opposite local return-day boundaries', () => {
  const read = (time: string) => docToTrip({ id: 't', data: () => fields }, docs, '', new Date(time)).isHistory;
  assert.equal(read('2028-03-02T01:00:00+08:00'), false);
  assert.equal(read('2028-03-01T19:00:00-08:00'), false);
  assert.equal(read('2028-03-02T12:00:00Z'), true);
});

test('only the organizer can end, delete, or remove someone else, and cannot leave', () => {
  assert.equal(canEndTrip('organizer', trip), true);
  assert.equal(canEndTrip('friend', trip), false);
  assert.equal(canDeleteTrip('organizer'), true);
  assert.equal(canDeleteTrip('friend'), false);
  assert.equal(canRemoveMember(organizer, trip, friend), true);
  assert.equal(canRemoveMember(organizer, trip, organizer), false);
  assert.equal(canRemoveMember(friend, trip, organizer), false);
  assert.equal(canRemoveMember(friend, trip, other), false);
  assert.equal(canLeaveTrip(friend, trip), true);
  assert.equal(canLeaveTrip(organizer, trip), false);
  assert.equal(canLeaveTrip({ id: 'd' }, trip), false);
  for (const frozen of [{ ...trip, isHistory: true }, { ...trip, deleting: true }]) {
    assert.equal(canEndTrip('organizer', frozen), false);
    assert.equal(canRemoveMember(organizer, frozen, other), false);
    assert.equal(canLeaveTrip(friend, frozen), false);
    assert.equal(canManageItem(frozen, { addedBy: 'b' }, 'b'), false);
    assert.equal(canManageMemo(frozen, { scope: 'public', createdBy: 'd' }, 'a'), false);
  }
});

test('only confirmed departures transfer public content management, preserving attribution', () => {
  assert.deepEqual(trip.departed, [{ id: 'd', name: 'D', avatarBg: '#abc' }]);
  const item = { addedBy: 'd', createdBy: '' };
  assert.equal(stopAdderLabel(item, trip), 'D 已离开');
  assert.equal(stopAdderLabel({ ...item, addedBy: 'b' }, trip), 'B');
  assert.equal(stopAdderLabel({ createdBy: 'Demo' }, trip), 'Demo');
  for (const [author, uid, allowed] of [
    ['d', 'a', true], ['d', 'b', false], ['d', 'd', false], ['unknown', 'a', false],
    ['b', 'a', false], ['b', 'b', true], ['b', 'c', false],
  ] as const) {
    assert.equal(canManageItem(trip, { addedBy: author }, uid), allowed);
    assert.equal(canManageMemo(trip, { scope: 'public', createdBy: author }, uid), allowed);
  }
  const personal = { scope: 'private', ownerId: 'd', createdBy: 'd' } as const;
  assert.equal(canManageMemo(trip, personal, 'a'), false);
  const rejoined = { ...trip, members: [...trip.members, { ...friend, id: 'd', name: 'New' }] };
  assert.equal(stopAdderLabel(item, rejoined), 'New');
  assert.equal(canManageItem(rejoined, item, 'a'), false);
  assert.equal(canManageItem(rejoined, item, 'd'), true);
});

test('departedMembers copies string by as removedBy and carries rejoinAllowed only when strictly true', () => {
  const removed = [
    { id: 'u1', data: () => ({ displayName: 'Left', avatarBg: '#111', by: 'u1' }) },
    { id: 'u2', data: () => ({ displayName: 'Kicked', avatarBg: '#222', by: 'a' }) },
    { id: 'u3', data: () => ({ displayName: 'Allowed', avatarBg: '#333', by: 'a', rejoinAllowed: true }) },
    { id: 'u4', data: () => ({ displayName: 'FalseFlag', avatarBg: '#444', by: 'a', rejoinAllowed: false }) },
    { id: 'u5', data: () => ({ displayName: 'BadFlag', avatarBg: '#555', by: 'a', rejoinAllowed: 'true' }) },
    { id: 'u6', data: () => ({ displayName: 'Legacy', avatarBg: '#666' }) },
    { id: 'u7', data: () => ({ displayName: 'BadBy', avatarBg: '#777', by: 123 }) },
    { id: 'u8', data: () => ({ displayName: 'EmptyBy', avatarBg: '#888', by: '' }) },
  ];
  const withRemoved = docToTrip({ id: 't', data: () => fields }, docs, '', now, removed);
  assert.deepEqual(withRemoved.departed, [
    { id: 'u1', name: 'Left', avatarBg: '#111', removedBy: 'u1' },
    { id: 'u2', name: 'Kicked', avatarBg: '#222', removedBy: 'a' },
    { id: 'u3', name: 'Allowed', avatarBg: '#333', removedBy: 'a', rejoinAllowed: true },
    { id: 'u4', name: 'FalseFlag', avatarBg: '#444', removedBy: 'a' },
    { id: 'u5', name: 'BadFlag', avatarBg: '#555', removedBy: 'a' },
    { id: 'u6', name: 'Legacy', avatarBg: '#666' },
    { id: 'u7', name: 'BadBy', avatarBg: '#777' },
    { id: 'u8', name: 'EmptyBy', avatarBg: '#888' },
  ]);
  // Flagged departed members remain departed until they actually rejoin.
  assert.equal(canManageItem(withRemoved, { addedBy: 'u3' }, 'a'), true);
  assert.equal(canManageMemo(withRemoved, { scope: 'public', createdBy: 'u3' }, 'a'), true);
});
