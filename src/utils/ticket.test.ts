import assert from 'node:assert/strict';
import test from 'node:test';
import { addDemoCompanions, deleteDemoTrip, endDemoTrip } from '../data/demoTrips.ts';
import { docToTrip } from '../firebase/tripData.ts';
import type { Member, Trip } from '../types/trip';
import { buildAdoptedItem, presentPoll } from './polls.ts';
import {
  canAddCompanion, canDeleteFromTicket, canEditTicketMeta, canRemoveFromTicket, companionKey,
<<<<<<< HEAD
  datesShrinkImpact, dayCountOf, historyOrder, organizerRemovedMembers, outsideTapAction, pastCompanions, pickTripAfterHistory, pickTripAfterRemoval,
  pickDeskTrip, shortenDatesReady, ticketMember, ticketModel, ticketOrder,
=======
  datesShrinkImpact, dayCountOf, historyOrder, outsideTapAction, pastCompanions, pickTripAfterHistory, pickTripAfterRemoval,
  pickDeskTrip, shortenDatesReady, shrinkImpactChanged, ticketMember, ticketModel, ticketOrder,
>>>>>>> origin/main
} from './ticket.ts';
import { removeDemoMember } from './tripRules.ts';

const fields = {
  title: 'Spring', destination: '日本 · 京都', status: 'active',
  startDate: '2099-03-30', endDate: '2099-04-02', daysCount: 4,
};
const trip = docToTrip({ id: 'now', data: () => fields }, ['b', 'a', 'c'].map(id => ({
  id, data: () => ({ displayName: id, role: id === 'a' ? 'organizer' : 'friend' }),
})), '');
const [friend, organizer, other] = trip.members;
const ended = endDemoTrip({ ...trip, id: 'ended' });
const past = { ...trip, id: 'past', startDate: '2000-01-01', endDate: '2000-01-04' };

test('ticket formats dates and destinations, with city and country title fallbacks', () => {
  assert.deepEqual(ticketModel(trip, 'a'), {
    country: '日本', city: '京都', dateStart: '03.30', dateEnd: '04.02', days: 4, title: 'Spring',
    avatars: [organizer, friend, other], more: 0, organizer, isOrganizer: true, isHistory: false, done: false,
  });
  const blank = { ...trip, title: '  ', destination: '京都' };
  assert.equal(ticketModel(blank, 'b').title, '京都之旅');
  assert.equal(ticketModel({ ...blank, destination: '日本' }, 'b').title, '日本之旅');
  assert.equal(ticketModel(trip, 'b').isOrganizer, false);
  for (const t of [past, ended, { ...trip, isHistory: true }]) {
    assert.ok(ticketModel(t, 'b').done && ticketModel(t, 'b').isHistory);
  }
});

test('four avatars include the organizer first, then join time with stable ties', () => {
  for (const count of [4, 5, 8]) {
    const docs = [30, 20, 40, 20, 50, 60, 70, 80].slice(0, count).map((ms, i) => ({
      id: String(i), data: () => ({ role: i === 2 ? 'organizer' : 'friend', joinedAt: { toMillis: () => ms } }),
    }));
    const t = docToTrip({ id: 't', data: () => fields }, docs, '');
    const model = ticketModel(t, '0');
    assert.deepEqual(model.avatars.map(m => m.id), ['2', '1', '3', '0']);
    assert.equal(model.more, count - 4);
    assert.equal(t.members[0].id, '0');
  }
});

test('member tickets sort by start and title with stable ties, history by newest return', () => {
  const early = { ...trip, id: 'early', startDate: '2099-03-01', title: 'Z' };
  const alpha = { ...trip, id: 'alpha', title: 'A' };
  const twin = { ...alpha, id: 'twin' };
  const missing = { ...trip, id: 'missing', members: [organizer] };
  const trips = [past, trip, missing, ended, twin, endDemoTrip(missing), early, alpha];
  assert.deepEqual(ticketOrder(trips, 'b'), [early, twin, alpha, trip]);
  assert.deepEqual(historyOrder(trips, 'b'), [ended, past]);
  assert.equal(trips[0], past);
});

test('initial selection ignores finished trips, including a remembered history ticket', () => {
  const early = { ...trip, id: 'early', startDate: '2099-03-01' };
  const missing = { ...early, id: 'missing', members: [organizer] };
  assert.equal(pickTripAfterHistory([early, trip], trip.id, 'b'), trip);
  assert.equal(pickTripAfterHistory([trip, ended, early], ended.id, 'b'), early);
  assert.equal(pickTripAfterHistory([trip, early], 'deleted', 'b'), early);
  assert.equal(pickTripAfterHistory([past, ended], undefined, 'b'), undefined);
  assert.equal(pickTripAfterHistory([missing, trip], missing.id, 'b'), trip);
  assert.equal(pickTripAfterHistory([trip, early], undefined, 'b'), early);
});

test('browsing either stack keeps the desk choice, including an explicitly opened finished trip', () => {
  const early = { ...trip, id: 'early', startDate: '2099-03-01' };
  const trips = [early, trip, past, ended];
  const history = { history: true };
  const normal = { history: false };
  assert.equal(pickDeskTrip(trips, 'b', trip.id, history), ended);
  assert.equal(pickDeskTrip(trips, 'b', trip.id, { ...history, frontId: past.id }), past);
  assert.equal(pickDeskTrip(trips, 'b', trip.id), trip);
  assert.equal(pickDeskTrip(trips, 'b', past.id, history), past);
  assert.equal(pickDeskTrip(trips, 'b', past.id, { ...history, frontId: ended.id }), ended);
  assert.equal(pickDeskTrip(trips, 'b', past.id, normal), early);
  assert.equal(pickDeskTrip(trips, 'b', past.id), past);
  assert.equal(pickDeskTrip(trips, 'b', early.id, { ...normal, frontId: trip.id }), trip);
  assert.equal(pickDeskTrip(trips, 'b', early.id), early);
});

test('outside taps enter a browsed ticket in either stack and close after switching back', () => {
  for (const [deskId, frontId] of [[trip.id, 'early'], [ended.id, past.id], [trip.id, ended.id]]) {
    const stack = { deskId, frontId, editing: false };
    assert.equal(outsideTapAction(stack), 'close');
    assert.equal(outsideTapAction({ ...stack, browsedId: frontId }), 'enter');
    assert.equal(outsideTapAction({ ...stack, frontId: deskId, browsedId: deskId }), 'close');
    assert.equal(outsideTapAction({ ...stack, browsedId: 'removed' }), 'close');
  }
});

test('outside taps close blank tickets and leave both edit and create forms alone', () => {
  const stack = { deskId: null, browsedId: ended.id, editing: false };
  assert.equal(outsideTapAction(stack), 'close');
  assert.equal(outsideTapAction({ ...stack, frontId: ended.id }), 'enter');
  assert.equal(outsideTapAction({ ...stack, editing: true }), 'none');
  assert.equal(outsideTapAction({ ...stack, frontId: ended.id, editing: true }), 'none');
});

test('empty stacks preserve the desk and a missing choice can only fall back to unfinished membership', () => {
  const missing = { ...ended, id: 'missing', members: [organizer] };
  assert.equal(pickDeskTrip([ended], 'b', null, { history: true }), ended);
  assert.equal(pickDeskTrip([ended], 'b', null), undefined);
  assert.equal(pickDeskTrip([ended], 'b', ended.id, { history: false }), ended);
  assert.equal(pickDeskTrip([trip], 'b', trip.id, { history: true }), trip);
  assert.equal(pickDeskTrip([ended, missing, trip], 'b', missing.id), trip);
  assert.equal(pickDeskTrip([ended, missing], 'b', missing.id), undefined);
  assert.equal(pickTripAfterRemoval([past, ended, trip], ended.id, 'b', ended.id, true), trip.id);
  assert.equal(pickTripAfterRemoval([past, ended], ended.id, 'b', ended.id, true), null);
});

test('removal selects the first remaining unfinished member ticket or leaves an empty desk', () => {
  const early = { ...trip, id: 'early', startDate: '2099-03-01' };
  const missing = { ...early, id: 'missing', members: [organizer] };
  const removed = { ...early, id: 'removed', startDate: '2099-02-01' };
  const trips = [removed, ended, missing, trip, early];
  assert.equal(pickTripAfterRemoval(trips, removed.id, 'b', removed.id, false), early.id);
  assert.equal(pickTripAfterRemoval(trips, removed.id, 'b', trip.id, false), trip.id);
  assert.equal(pickTripAfterRemoval([removed, past, ended], removed.id, 'b', removed.id, false), null);
  assert.equal(pickTripAfterRemoval([removed], removed.id, 'b', removed.id, false), null);
  assert.equal(pickTripAfterRemoval([removed, missing], removed.id, 'b', removed.id, false), null);
});

test('a snapshot that already dropped the trip can only keep history open by explicit choice', () => {
  assert.equal(pickTripAfterRemoval([ended, trip], 'gone', 'b', ended.id, false), trip.id);
  assert.equal(pickTripAfterRemoval([ended], 'gone', 'b', ended.id, false), null);
  assert.equal(pickTripAfterRemoval([ended, trip], 'gone', 'b', ended.id, true), ended.id);
});

test('only organizers edit or delete, friends can leave, either can add on active trips', () => {
  const outsider = { id: 'x' };
  for (const t of [trip, past, ended, { ...trip, isHistory: true }, { ...trip, deleting: true }]) {
    const active = t === trip;
    assert.equal(canEditTicketMeta(t, 'organizer'), active);
    assert.equal(canEditTicketMeta(t, 'friend'), false);
    assert.equal(canDeleteFromTicket(t, 'organizer'), true);
    assert.equal(canDeleteFromTicket(t, 'friend'), false);
    assert.equal(canAddCompanion(t), active);
    assert.equal(canRemoveFromTicket(organizer, t, organizer), false);
    assert.equal(canRemoveFromTicket(organizer, t, friend), active);
    assert.equal(canRemoveFromTicket(friend, t, friend), active);
    assert.equal(canRemoveFromTicket(friend, t, organizer), false);
    assert.equal(canRemoveFromTicket(friend, t, other), false);
    assert.equal(canRemoveFromTicket(outsider, t, friend), false);
    assert.equal(canRemoveFromTicket(organizer, t, outsider), false);
  }
});

test('only newly out-of-range visible stops count, including adopted polls exactly once', () => {
  const item = {
    id: 's', day: 3, time: '10:00', title: 'Tea', category: '餐饮', createdBy: 'a',
    location: 'Cafe', description: '', lat: 1, lng: 2, currency: 'JPY', costAmount: 0,
  } as const;
  const poll = presentPoll({
    ...item, id: 'p', day: 4, proposerId: 'a', proposerName: 'a', memberCount: 1, createdAt: 1,
    votes: { a: { choice: 'yes', votedAt: 1 } }, comments: [],
  }, 2);
  const hidden = [
    { ...item, id: 'late', day: 5 }, { ...item, id: 'deleted', shelved: true },
    { ...item, id: 'cancel', cancelled: true },
  ];
  const shrink = (t: Trip) => datesShrinkImpact(t, '2099-04-01', '2099-04-02');
  const t = { ...trip, items: [...hidden, item], polls: [poll] };
  assert.equal(dayCountOf('2028-02-28', '2028-03-01'), 3);
  assert.equal(dayCountOf('2099-01-01', '2099-01-01'), 1);
  assert.deepEqual(shrink(t), { newDays: 2, moved: 2, hiddenCosts: 0 });
  assert.equal(shrink({ ...t, items: [item, buildAdoptedItem(poll)] }).moved, 2);
  assert.equal(shrink({ ...t, items: [...hidden, { ...item, day: 2, restoredFrom: 'poll-p' }] }).moved, 0);
  assert.equal(datesShrinkImpact(t, '2099-05-01', '2099-05-04').moved, 0);
});

test('shortening dates counts only newly hidden standalone costs on removed days', () => {
  const cost = (id: string, day: number) => ({
    id, name: `Cost ${day}`, amountMinor: 500, currency: 'JPY', day, addedBy: 'a',
  });
  const costs = [cost('pre', 0), cost('d1', 1), cost('d2', 2), cost('d3', 3), cost('d4', 4), cost('late', 5)];
  const item = {
    id: 's', day: 3, time: '10:00', title: 'Tea', category: '餐饮', createdBy: 'a',
    location: 'Cafe', description: '', lat: 1, lng: 2, currency: 'JPY', costAmount: 0,
  } as const;
  assert.deepEqual(
    datesShrinkImpact({ ...trip, items: [], costs }, '2099-04-01', '2099-04-02'),
    { newDays: 2, moved: 0, hiddenCosts: 2 },
  );
  assert.deepEqual(
    datesShrinkImpact({ ...trip, items: [item], costs }, '2099-04-01', '2099-04-02'),
    { newDays: 2, moved: 1, hiddenCosts: 2 },
  );
  assert.deepEqual(
    datesShrinkImpact({ ...trip, items: [item], costs }, '2099-05-01', '2099-05-04'),
    { newDays: 4, moved: 0, hiddenCosts: 0 },
  );
  assert.deepEqual(
    datesShrinkImpact({ ...trip, items: [item], costs }, '2099-05-01', '2099-05-05'),
    { newDays: 5, moved: 0, hiddenCosts: 0 },
  );
});

test('companions use the latest shared names and two distinct places, excluding current and departed', () => {
  const ada = { ...friend, id: 'd', name: 'Ada' };
  const sam = { ...friend, id: 'e', name: 'Sam' };
  const current = removeDemoMember(trip, other);
  const recent = { ...trip, id: 'next', members: [...trip.members, ada] };
  const older = { ...past, destination: '法国', members: [organizer, sam, { ...ada, name: 'D' }] };
  const oldest = { ...older, id: 'old', destination: '泰国', endDate: '1999-01-01' };
  const unrelated = { ...trip, id: 'other', members: [{ ...sam, id: 'x' }] };
  const trips = [current, oldest, older, unrelated, recent, { ...recent, id: 'again' }];
  assert.deepEqual(pastCompanions(trips, current, organizer), [
    { key: 'd', id: 'd', viaTripId: 'next', name: 'Ada', avatarBg: ada.avatarBg, tripLabels: ['京都', '法国'] },
    { key: 'e', id: 'e', viaTripId: 'past', name: 'Sam', avatarBg: sam.avatarBg, tripLabels: ['法国', '泰国'] },
  ]);
});

test('deleting trips offer no companions and leave older shared trips as the source', () => {
  const current = { ...trip, members: [organizer] };
  const deleting = { ...trip, id: 'deleting', deleting: true };
  const older = { ...past, members: [organizer, friend] };
  assert.deepEqual(pastCompanions([deleting, older], current, organizer), [
    { key: friend.id, id: friend.id, viaTripId: older.id, name: friend.name, avatarBg: friend.avatarBg, tripLabels: ['京都'] },
  ]);
});

test('a new demo id still finds the same person across active and history tickets', () => {
  const shared = { ...past, members: [organizer, friend] };
  const current = { ...trip, members: [{ ...friend, role: 'organizer' as const }] };
  const added = addDemoCompanions(current, pastCompanions([shared], current, friend));
  const guest = added.members[1];
  assert.notEqual(guest.id, organizer.id);
  assert.equal(ticketMember(added, organizer.id), guest);
  assert.deepEqual(ticketOrder([added, shared], organizer.id), [added]);
  assert.deepEqual(historyOrder([added, shared], guest.id), [shared]);
  assert.equal(ticketModel(shared, guest.id).isOrganizer, true);
});

test('demo companions get new friend ids and stay excluded after removal, with a name fallback', () => {
  const guest: Member = { ...other, id: '', name: 'Guest', avatarBg: '' };
  const shared = { ...past, members: [organizer, guest] };
  const people = pastCompanions([shared], trip, organizer);
  assert.equal(people[0].key, 'Guest');
  const added = addDemoCompanions(trip, [...people, ...people]);
  const member = added.members[3];
  assert.equal(added.members.length, 4);
  assert.equal(member.role, 'friend');
  assert.ok(member.avatarBg && member.id && member.id !== people[0].key);
  assert.equal(companionKey(member), 'Guest');
  for (const t of [added, removeDemoMember(added, member)]) {
    assert.deepEqual(pastCompanions([shared], t, organizer), []);
  }
  assert.equal(trip.members.length, 3);
  assert.equal(ended.status, 'locked');
  assert.equal(ended.isHistory, true);
  assert.equal(addDemoCompanions(ended, people), ended);
  assert.deepEqual(deleteDemoTrip([trip, ended], trip.id), [ended]);
});

test('organizerRemovedMembers returns only departed entries removed by someone else, keeping rejoinAllowed and companion exclusion', () => {
  const departed = [
    { id: 'u1', name: 'Left', avatarBg: '#111', removedBy: 'u1' },
    { id: 'u2', name: 'Removed', avatarBg: '#222', removedBy: 'org' },
    { id: 'u5', name: 'Allowed', avatarBg: '#555', removedBy: 'org', rejoinAllowed: true },
    { id: 'u3', name: 'Legacy', avatarBg: '#333' },
    { id: 'u4', name: 'Blank', avatarBg: '#444', removedBy: '' },
  ];
  assert.deepEqual(organizerRemovedMembers({ departed }), [departed[1], departed[2]]);
  assert.deepEqual(organizerRemovedMembers({ departed: [] }), []);
  const shared = { ...past, members: [organizer, { ...friend, id: 'u5', name: 'Allowed' }] };
  assert.deepEqual(pastCompanions([shared], { ...trip, departed }, organizer), []);
});

test('shortening dates waits for stops, costs, and polls in real mode but not demo mode', () => {
  const ready = {
    isRealMode: true, tripId: 'now', syncedItemsId: 'now', costsSyncedId: 'now', pollSync: 'synced' as const,
  };
  assert.equal(shortenDatesReady({
    isRealMode: false, tripId: 'now', syncedItemsId: '', costsSyncedId: '', pollSync: undefined,
  }), true);
  assert.equal(shortenDatesReady({
    isRealMode: false, tripId: 'now', syncedItemsId: '', costsSyncedId: '', pollSync: 'error',
  }), true);
  assert.equal(shortenDatesReady(ready), true);
  assert.equal(shortenDatesReady({ ...ready, costsSyncedId: '' }), false);
  assert.equal(shortenDatesReady({ ...ready, costsSyncedId: 'other' }), false);
  assert.equal(shortenDatesReady({ ...ready, syncedItemsId: '' }), false);
  assert.equal(shortenDatesReady({ ...ready, syncedItemsId: 'other' }), false);
  assert.equal(shortenDatesReady({ ...ready, pollSync: undefined }), false);
  assert.equal(shortenDatesReady({ ...ready, pollSync: 'syncing' }), false);
  assert.equal(shortenDatesReady({ ...ready, pollSync: 'error' }), false);
});

test('shrinkImpactChanged re-prompts when nonzero shrink impact differs from shown counts', () => {
  assert.equal(shrinkImpactChanged({ moved: 1, hiddenCosts: 2 }, { moved: 1, hiddenCosts: 2 }), false);
  assert.equal(shrinkImpactChanged({ moved: 1, hiddenCosts: 2 }, { moved: 2, hiddenCosts: 2 }), true);
  assert.equal(shrinkImpactChanged({ moved: 2, hiddenCosts: 0 }, { moved: 1, hiddenCosts: 0 }), true);
  assert.equal(shrinkImpactChanged({ moved: 1, hiddenCosts: 2 }, { moved: 1, hiddenCosts: 3 }), true);
  assert.equal(shrinkImpactChanged({ moved: 0, hiddenCosts: 2 }, { moved: 0, hiddenCosts: 1 }), true);
  assert.equal(shrinkImpactChanged({ moved: 1, hiddenCosts: 2 }, { moved: 0, hiddenCosts: 0 }), false);
  assert.equal(shrinkImpactChanged({ moved: 0, hiddenCosts: 0 }, { moved: 0, hiddenCosts: 0 }), false);
});
