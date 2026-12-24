import assert from 'node:assert/strict';
import test from 'node:test';
import type { Trip } from '../types/trip';
import { buildPublicShare, canShareItinerary, parseShareHash } from './publicShare.ts';

test('finished trips restrict sharing to the organizer', () => {
  for (const role of ['friend', 'organizer'] as const) {
    assert.equal(canShareItinerary({ isHistory: false }, role), true);
    assert.equal(canShareItinerary({ isHistory: true }, role), role === 'organizer');
    assert.equal(canShareItinerary({ isHistory: true, deleting: true }, role), false);
  }
});

test('share URLs identify a single published itinerary and leave join links alone', () => {
  assert.equal(parseShareHash('#/share/aB-12_c'), 'aB-12_c');
  for (const hash of ['#/share/', '#/join/aB-12_c', '#/share/a/b', '#/share/a%2Fb']) {
    assert.equal(parseShareHash(hash), undefined);
  }
});

test('public snapshot contains only the exact itinerary fields', () => {
  const header = {
    title: 'Weekend', destination: 'Lisbon',
    startDate: '2027-01-02', endDate: '2027-01-03', daysCount: 2,
  };
  const stop = {
    day: 1, time: '09:00', title: 'Tram', location: 'Martim Moniz',
    category: '交通',
  } as const;
  const later = { ...stop, day: 2 };
  const internal = {
    costName: 'Private fare', costAmount: 5, currency: 'EUR', addedBy: 'u1', pendingNote: 'Call',
    lat: 38.71, lng: -9.13, createdBy: 'Alex', completed: true, description: 'Private note',
  };
  const trip: Trip = {
    ...header, isHistory: false, departed: [], id: 'trip', status: 'active', countdownLabel: 'Soon',
    coverImage: '/private.jpg', albumUrl: '/private-album', albumLabel: 'Family',
    inviteCode: 'private-code', dailyNotes: { 1: 'Journal' },
    members: [{ id: 'u1', name: 'Alex', role: 'organizer', mockEmail: 'alex@example.invalid', avatarBg: '#333' }],
    memos: [{ id: 'm1', text: 'Personal reminder', scope: 'private', ownerId: 'u1' }],
    costs: [], polls: [],
    items: [
      { ...later, ...internal, id: 'second' },
      { ...stop, ...internal, id: 'first' },
    ],
  };

  assert.deepEqual(buildPublicShare(trip), {
    ...header,
    items: [stop, later],
  });
  assert.deepEqual(buildPublicShare(trip, [trip.items[0]]), { ...header, items: [later] });
});
