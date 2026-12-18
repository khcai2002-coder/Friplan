import assert from 'node:assert/strict';
import test from 'node:test';
import type { Trip } from '../types/trip';
import { buildPublicShare } from './publicShare.ts';

test('public snapshot contains only schedule fields and currency totals', () => {
  const header = {
    title: 'Weekend', destination: 'Lisbon',
    startDate: '2027-01-02', endDate: '2027-01-03', daysCount: 2,
  };
  const stop = {
    day: 1, time: '09:00', title: 'Tram', location: 'Martim Moniz',
    category: '交通', costAmount: 5, currency: 'EUR',
  } as const;
  const later = { ...stop, day: 2, costAmount: 8 };
  const internal = {
    costName: 'Private fare',
    lat: 38.71, lng: -9.13, createdBy: 'Alex', completed: true, description: 'Private note',
  };
  const trip: Trip = {
    ...header, id: 'trip', status: 'active', countdownLabel: 'Soon',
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
    budgetSummary: [{ currency: 'EUR', total: 13 }],
  });
});
