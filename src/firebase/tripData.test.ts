import test from 'node:test';
import assert from 'node:assert/strict';
import {
  docToTrip, generateInviteToken, isRemovedByOrganizer, isTripAccessLost, RemovedFromTripError,
} from './tripData.ts';

test('only missing and denied trip reads are silent', () => {
  assert.equal(isTripAccessLost('permission-denied'), true);
  assert.equal(isTripAccessLost('not-found'), true);
  assert.equal(isTripAccessLost('unavailable'), false);
  assert.equal(isTripAccessLost('unauthenticated'), false);
});

const fields = {
  title: '春游', destination: '京都', startDate: '2028-02-29', endDate: '2028-03-01',
  daysCount: 2, status: 'active',
};
const trip = { id: 't1', data: () => ({ ...fields, items: ['ignored'], organizerUid: 'u1' }) };
const members = [
  { id: 'u1', data: () => ({ displayName: 'Lin', role: 'organizer', avatarBg: '#C85A32' }) },
  { id: 'u2', data: () => ({ displayName: 'Sam', role: 'friend', inviteToken: 'private' }) },
];

test('maps the trip and member documents into an empty workspace', () => {
  assert.deepEqual(docToTrip(trip, members, 'token', new Date(2028, 1, 28, 23)), {
    ...fields, id: 't1', countdownLabel: '还有 1 天出发', inviteCode: 'token',
    isHistory: false, departed: [],
    coverImage: '', albumUrl: '', albumLabel: '', items: [], costs: [], polls: [], memos: [],
    members: [
      { id: 'u1', name: 'Lin', role: 'organizer', avatarBg: '#C85A32', mockEmail: '' },
      { id: 'u2', name: 'Sam', role: 'friend', avatarBg: '#5A7D66', mockEmail: '' },
    ],
  });
});

test('countdown includes both travel dates and respects an early lock', () => {
  const label = (date: Date) => docToTrip(trip, [], '', date).countdownLabel;
  assert.equal(label(new Date(2028, 1, 29)), '旅途中');
  assert.equal(label(new Date('2028-03-01T23:59:59Z')), '旅途中');
  assert.equal(label(new Date('2028-03-02T12:00:00Z')), '旅程已结束');
  const locked = { id: trip.id, data: () => ({ ...fields, status: 'locked' }) };
  assert.equal(docToTrip(locked, [], '', new Date(2028, 1, 1)).countdownLabel, '旅程已结束');
});

test('invite tokens are long, URL-safe and distinct', () => {
  const tokens = Array.from({ length: 100 }, generateInviteToken);
  for (const token of tokens) assert.match(token, /^[A-Za-z0-9_-]{24,}$/);
  assert.equal(new Set(tokens).size, tokens.length);
});

test('album fields accept HTTP(S) and suppress unsafe or oversized data', () => {
  const read = (albumUrl: unknown, albumLabel: unknown) =>
    docToTrip({ id: trip.id, data: () => ({ ...fields, albumUrl, albumLabel }) }, [], '');
  for (const url of ['http://example.org', 'https://example.org/'.padEnd(500, 'a')]) {
    const album = read(url, '旅行相册');
    assert.equal(album.albumUrl, url);
    assert.equal(album.albumLabel, '旅行相册');
  }
  for (const url of [42, 'javascript:alert(1)', 'https://', 'https://bad host', 'https://x/'.padEnd(501, 'a')]) {
    assert.equal(read(url, '').albumUrl, '');
  }
  for (const label of [42, 'a'.repeat(501)]) assert.equal(read('', label).albumLabel, '');
});

test('isRemovedByOrganizer distinguishes organizer removal, rejoinAllowed flag, and self-leave, failing closed on invalid data', () => {
  assert.equal(isRemovedByOrganizer(undefined, 'u2'), false);
  assert.equal(isRemovedByOrganizer({ by: 'u2' }, 'u2'), false);
  assert.equal(isRemovedByOrganizer({ by: 'u1' }, 'u2'), true);
  assert.equal(isRemovedByOrganizer({ by: 'u1', rejoinAllowed: true }, 'u2'), false);
  assert.equal(isRemovedByOrganizer({ by: 'u1', rejoinAllowed: false }, 'u2'), true);
  assert.equal(isRemovedByOrganizer({ by: 'u1', rejoinAllowed: 'true' }, 'u2'), true);
  assert.equal(isRemovedByOrganizer({ by: 'u1', rejoinAllowed: 1 }, 'u2'), true);
  assert.equal(isRemovedByOrganizer({ by: 'u1', rejoinAllowed: null }, 'u2'), true);
  assert.equal(isRemovedByOrganizer({}, 'u2'), true);
  assert.equal(isRemovedByOrganizer({ by: null }, 'u2'), true);
  assert.equal(isRemovedByOrganizer({ by: 123 }, 'u2'), true);
  assert.equal(isRemovedByOrganizer({ by: '' }, 'u2'), true);
  assert.equal(isRemovedByOrganizer({ by: '' }, ''), true);
  const error = new RemovedFromTripError();
  assert.ok(error instanceof Error);
  assert.ok(error instanceof RemovedFromTripError);
  assert.equal(error.name, 'RemovedFromTripError');
});
