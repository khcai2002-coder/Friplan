import assert from 'node:assert/strict';
import test from 'node:test';
import type { Trip } from '../types/trip';
import { buildPublicShare } from './publicShare.ts';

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
    polls: [],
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
