import test from 'node:test';
import assert from 'node:assert/strict';
import { restoreItem, restorePollStop, revivePoll } from '../data/demoShelf.ts';
import { itemDocToItem, itemToDocData } from '../firebase/itemData.ts';
import { pollDocToPoll, pollToDocData } from '../firebase/pollData.ts';
import { docToTrip } from '../firebase/tripData.ts';
import { groupCosts } from './money.ts';
import { buildAdoptedItem, presentPoll } from './polls.ts';
import { buildPublicShare } from './publicShare.ts';
import { buildRestoredItemFields, buildRevivedPoll, isShelved, shelfGroups, visibleItems } from './shelf.ts';
import { adjacentPage, restoreDay, restoreLabel, shelfSections } from './shelfUi.ts';
import { pendingTodos } from './todos.ts';
import { dayPrimaryChanges, getMapDisplayItems, getPlannerDays, getTimelineProgress, nextCompletion, plannerRows, routeStops } from './tripRules.ts';

const trip = docToTrip({ id: 't', data: () => ({ daysCount: 2, status: 'active', endDate: '2099-01-01' }) },
  ['a', 'b'].map(id => ({ id, data: () => ({ displayName: id.toUpperCase(), role: 'friend' }) })), '');
const author = trip.members[1];
const fields = {
  day: 1, time: '10:00', title: 'Tea', description: 'Patio', location: 'Cafe', lat: 1, lng: 2,
  category: '餐饮', costAmount: 5, costName: 'Tea', currency: 'EUR',
} as const;
const item = { ...fields, id: 's', addedBy: 'a', createdBy: 'A', createdAt: 100, confirmed: false };
const poll = presentPoll({
  ...fields, id: 'p', proposerId: 'a', proposerName: 'A', createdAt: 10, memberCount: 1,
  votes: { a: { choice: 'yes', votedAt: 10 } }, comments: [],
}, 11);
const edit = {
  ...fields, kind: 'edit', byUid: 'a', byName: 'A', id: 'edit', createdAt: 12, day: 3, title: 'Tour',
  location: 'Museum', lat: 3, lng: 4, description: 'Gallery', category: '景点', costAmount: 12, costName: 'Entry',
} as const;
const cancel = { kind: 'cancel', byUid: 'a', byName: 'A', id: 'cancel', createdAt: 13 } as const;
const cancelled = { ...poll, changes: [cancel, edit] };
const outside = { ...poll, id: 'later', changes: [edit] };
const expired = presentPoll({ ...poll, id: 'old', votes: {} }, 86400010);
const rejected = presentPoll({ ...poll, votes: { a: { choice: 'no', votedAt: 10 } }, time: '9:00' }, 11);

test('only a populated shelf extends navigation past the last day', () => {
  assert.equal(adjacentPage(2, 2, false, 1), null);
  assert.equal(adjacentPage(2, 2, true, 1), 'shelf');
  assert.equal(adjacentPage('shelf', 2, true, 1), null);
  assert.equal(adjacentPage('shelf', 2, true, -1), 2);
  assert.equal(adjacentPage(1, 1, true, -1), 'all');
});

test('shelf pages omit empty sections and choose the correct day and save action', () => {
  assert.deepEqual(shelfSections(trip), []);
  const sections = shelfSections({ ...trip, items: [{ ...item, shelved: true }], polls: [cancelled, expired, outside] });
  assert.deepEqual(sections.map(s => s.heading), ['已删除', '投票没通过', '通过后取消', '不在日期内']);
  assert.deepEqual(sections.map(s => restoreLabel(s.entries[0].group)), ['恢复计划', '重新投票', '恢复计划', '恢复计划']);
  assert.deepEqual([0, 1, 2, 3, 1.5].map(day => restoreDay(day, 2)), [1, 1, 2, 1, 1]);
});

test('restore edits category and pending details without moving the place', () => {
  const t = { ...trip, items: [{ ...item, shelved: true, pendingNote: 'Call' }], polls: [cancelled] };
  const { deleted, cancelledAfterVote } = shelfGroups(t);
  for (const entry of [deleted[0], cancelledAfterVote[0]]) {
    const restored = buildRestoredItemFields(entry, {
      day: 2, category: '交通', confirmed: false, pendingNote: 'Book', location: 'Changed', costAmount: 15,
    }, 'b', 2);
    const doc = itemToDocData(restored, 'b');
    assert.equal(doc.category, '交通');
    assert.equal(doc.pendingNote, 'Book');
    assert.equal(doc.pending, true);
    assert.equal(doc.location, entry.item.location);
    assert.equal(doc.costAmount, 15);
    assert.equal(buildRestoredItemFields(entry, { confirmed: true }, 'b').pendingNote, undefined);
  }
});

test('four exclusive groups use latest changes, day then time, and original attribution', () => {
  assert.deepEqual(shelfGroups(trip), { deleted: [], voteFailed: [], cancelledAfterVote: [], outOfRange: [] });
  const groups = shelfGroups({
    ...trip, items: [{ ...item, day: 4 }, { ...item, id: 'hidden', day: 5, shelved: true }],
    polls: [expired, cancelled, outside, { ...rejected, id: 'no' }, { ...poll, id: 'loading', status: 'loading' }],
  });
  assert.deepEqual(groups.deleted.map(e => [e.key, e.adderName]), [['hidden', 'A']]);
  assert.deepEqual(groups.voteFailed.map(e => e.poll.id), ['no', 'old']);
  assert.deepEqual(groups.cancelledAfterVote.map(e => [e.originalDay, e.title, e.adderId]), [[3, 'Tour', 'a']]);
  assert.deepEqual(groups.outOfRange.map(e => e.key), ['poll-later', 's']);
});

test('hidden stops leave planner, tasks, progress, map, costs and both share inputs', () => {
  const kept = { ...item, confirmed: true };
  const hidden = [{ ...item, id: 'del', shelved: true }, { ...item, id: 'late', day: 3 }, buildAdoptedItem(cancelled)];
  const items = [...hidden, kept];
  const t = { ...trip, items };
  for (const stop of hidden) {
    assert.ok(isShelved(t, stop));
    assert.equal(dayPrimaryChanges(t, stop, 'a'), null);
    assert.equal(nextCompletion(t, stop.id), null);
  }
  assert.deepEqual(visibleItems(t), [kept]);
  assert.deepEqual(getPlannerDays(items, 2), [[kept], []]);
  assert.deepEqual(plannerRows(t, 1), [kept]);
  assert.deepEqual(plannerRows(t, 3), []);
  assert.deepEqual(getMapDisplayItems(items, 'all', 2), [kept]);
  assert.deepEqual(routeStops(items, 2), [kept]);
  assert.equal(getTimelineProgress(items, 2).totalCount, 1);
  assert.equal(groupCosts(items, i => i.currency, 2).get('EUR')?.cents, 500);
  assert.deepEqual(pendingTodos(items, t.members, 2), []);
  assert.deepEqual(buildPublicShare(t), buildPublicShare(t, [kept]));
  assert.deepEqual(buildPublicShare(t, hidden).items, []);
});

test('ordinary restoration retains identity, place, pending state and source, and validates the new day', () => {
  const stop = { ...item, shelved: true, restoredFrom: 'poll-prev', pendingNote: 'Call' };
  const data = itemToDocData(stop, 'a');
  const read = itemDocToItem({ id: stop.id, data: () => data });
  assert.equal(read.shelved, true);
  assert.equal(read.restoredFrom, stop.restoredFrom);
  for (const original of [stop, { ...stop, day: 3, shelved: false }]) {
    const t = { ...trip, items: [original] };
    const entry = shelfGroups(t)[original.shelved ? 'deleted' : 'outOfRange'][0];
    for (const day of [0, 1.5, 3]) assert.throws(() => restoreItem(t, entry, { day }, 'b'), RangeError);
    const edits = { day: 2, time: '13:00', title: 'Lunch', description: 'Inside', costAmount: 0 };
    const restored = restoreItem(t, entry, { ...edits, location: 'X', lat: 0, lng: 0 }, 'b');
    assert.deepEqual(restored.items, [{ ...original, ...edits, addedBy: 'b', createdBy: '', shelved: false, isDayPrimary: false }]);
    assert.equal(pendingTodos(restored.items)[0].createdBy, 'b');
    assert.equal(restoreItem(restored, entry, {}, 'a'), restored);
  }
});

test('poll stops restore once from the last edit, even if subsequently shelved or the trip grows', () => {
  for (const source of [cancelled, outside]) {
    const t = { ...trip, polls: [source], items: [buildAdoptedItem(source)] };
    const entry = shelfGroups(t)[source === cancelled ? 'cancelledAfterVote' : 'outOfRange'][0];
    const fields = buildRestoredItemFields(entry, { day: 1, location: 'X', lat: 0, lng: 0 }, 'b');
    assert.equal(fields.id, 'restored-' + source.id);
    assert.equal(fields.restoredFrom, 'poll-' + source.id);
    for (const key of ['title', 'description', 'costAmount', 'costName', 'category', 'location', 'lat', 'lng'] as const) {
      assert.equal(fields[key], edit[key]);
    }
    assert.ok(fields.confirmed && !fields.cancelled && !fields.fromPollId);
    const next = restorePollStop(t, entry, { day: 1 }, 'b', 30);
    assert.deepEqual(visibleItems({ ...next, daysCount: 4 }), [{ ...fields, createdAt: 30 }]);
    assert.equal(restorePollStop(next, entry, { day: 2 }, 'a'), next);
    const shelved = { ...next, items: next.items.map(i => i.id === fields.id ? { ...i, shelved: true } : i) };
    const groups = shelfGroups(shelved);
    assert.equal(groups.deleted.length, 1);
    assert.deepEqual([...groups.cancelledAfterVote, ...groups.outOfRange], []);
  }
});

test('revival starts a fresh vote with current membership and only the creator yes', () => {
  const revived = buildRevivedPoll(rejected, 'b', 'B', 20);
  assert.equal(revived.id, 'revive-p');
  assert.equal(revived.proposerId, 'b');
  assert.deepEqual(revived.votes, { b: { choice: 'yes', votedAt: 20 } });
  const data = pollToDocData(revived, author, trip.members);
  assert.equal(pollDocToPoll({ id: revived.id, data: () => data }).revivedFrom, 'p');
  const t = { ...trip, polls: [rejected] };
  const next = revivePoll(t, rejected, author, 20);
  assert.equal(next.polls[0].status, 'active');
  assert.equal(next.polls[0].memberCount, 2);
  assert.deepEqual(shelfGroups(next).voteFailed, []);
  assert.equal(revivePoll(next, rejected, trip.members[0]), next);
  const locked = { ...t, isHistory: true };
  assert.equal(revivePoll(locked, rejected, author), locked);
});
