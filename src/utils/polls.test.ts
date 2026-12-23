import test from 'node:test';
import assert from 'node:assert/strict';
import { buildAdoptedItem, canChangeAdoptedStop, evaluatePoll, mergeAdoptedItems, presentPoll, remainingTimeLabel, restorePoll } from './polls.ts';
import type { PollVote } from '../types/trip';

const createdAt = Date.UTC(2026, 11, 19);
const hour = 3600000;

test('countdown switches units below one hour and never shows zero while voting', () => {
  const poll = { createdAt, status: 'active' } as const;
  const end = createdAt + 24 * hour;
  assert.equal(remainingTimeLabel(poll, createdAt + 6 * hour), '剩 18 小时');
  assert.equal(remainingTimeLabel(poll, end - hour), '剩 1 小时');
  assert.equal(remainingTimeLabel(poll, end - hour + 1), '剩 59 分钟');
  assert.equal(remainingTimeLabel(poll, end - 1), '剩 1 分钟');
  assert.equal(remainingTimeLabel(poll, end), '已结束');
  for (const status of ['adopted', 'rejected', 'expired'] as const) {
    assert.equal(remainingTimeLabel({ ...poll, status }, createdAt), '已结束');
  }
  assert.equal(remainingTimeLabel({ ...poll, status: 'loading' }, createdAt), '同步中');
});

for (const [memberCount, yes, no, hours, status] of [
  [4, 2, 0, 1, 'active'],
  [4, 3, 0, 2, 'adopted'],
  [5, 3, 1, 5, 'adopted'],
  [5, 1, 3, 3, 'rejected'],
  [4, 1, 2, 4, 'rejected'],
  [5, 2, 2, 24, 'expired'],
  [5, 2, 2, 25, 'expired'],
  [4, 3, 0, 25, 'adopted'],
  [4, 1, 2, 25, 'rejected'],
] as const) {
  test(`${memberCount} members, ${yes} yes, ${no} no after ${hours}h: ${status}`, () => {
    const votes: Record<string, PollVote> = {};
    for (let i = 0; i < yes + no; i++) {
      votes[i] = { choice: i < yes ? 'yes' : 'no', votedAt: createdAt + i };
    }
    assert.deepEqual(evaluatePoll({ createdAt, memberCount }, votes, createdAt + hours * hour), {
      status, yes, no, remainingMs: Math.max(0, 24 - hours) * hour,
    });
  });
}

test('votes at the deadline cannot resolve a poll', () => {
  const votedAt = createdAt + 24 * hour;
  const votes = { a: { choice: 'yes', votedAt } } as const;
  assert.deepEqual(evaluatePoll({ createdAt, memberCount: 1 }, votes, votedAt), {
    status: 'expired', yes: 0, no: 0, remainingMs: 0,
  });
});

const stop = {
  day: 2, time: '10:00', title: 'Cafe', location: 'Lisbon', description: 'Breakfast',
  costName: 'Coffee', costAmount: 5, currency: 'EUR', lat: 38, lng: -9,
  category: '餐饮', icon: 'coffee',
} as const;
const proposal = { ...stop, id: 'abc', proposerId: 'a', proposerName: 'Alex' };

const adopted = presentPoll({
  ...proposal, createdAt, memberCount: 1, comments: [], votes: { a: { choice: 'yes', votedAt: createdAt } },
}, createdAt);
const proposer = { id: 'a', role: 'friend' as const, name: 'Alex', avatarBg: '', mockEmail: '' };
const organizer = { ...proposer, id: 'b', role: 'organizer' as const };
const roster = { members: [proposer, organizer], departed: [], isHistory: false };
const author = { byUid: 'a', byName: 'Alex' };
const fields = {
  day: 3, time: '15:00', title: 'Museum', location: 'Porto', description: 'Tour', costName: 'Entry',
  costAmount: 15, currency: 'MYR', lat: 41, lng: -8, category: '景点',
} as const;
const edit = { ...author, ...fields, kind: 'edit', id: 'e', createdAt: createdAt + 1 } as const;
const cancel = { ...author, kind: 'cancel', id: 'c', createdAt: createdAt + 2 } as const;

test('edit replaces all proposal fields on a saved demo stop and keeps its identity', () => {
  const original = buildAdoptedItem(adopted);
  const edited = { ...adopted, changes: [edit] };
  assert.deepEqual(mergeAdoptedItems([original], [edited]), [
    { ...original, ...fields, icon: undefined, changed: true },
  ]);
  assert.equal(original.title, 'Cafe');
});

test('cancel alone survives reload and prevents further proposer actions', () => {
  const poll = restorePoll(JSON.parse(JSON.stringify({ ...adopted, changes: [cancel] })), 1, createdAt + hour);
  const [item] = mergeAdoptedItems([], [poll]);
  assert.deepEqual(item, { ...buildAdoptedItem(adopted), cancelled: true });
  assert.equal(canChangeAdoptedStop({ ...roster, status: 'active', polls: [poll] }, item, 'a'), false);
});

test('edit then cancel keeps the revised stop on its new day with only the cancellation tag', () => {
  const [item] = mergeAdoptedItems([], [{ ...adopted, changes: [edit, cancel] }]);
  assert.equal(item.day, fields.day);
  assert.equal(item.title, fields.title);
  assert.equal(item.cancelled, true);
  assert.ok(!item.changed);
});

test('latest timestamp wins even when edits and cancellations arrive out of order', () => {
  const latest = { ...edit, id: 'new', title: 'Gallery', createdAt: createdAt + 3 };
  const [item] = mergeAdoptedItems([], [{ ...adopted, changes: [latest, cancel, edit] }]);
  assert.equal(item.title, 'Gallery');
  assert.equal(item.changed, true);
  assert.ok(!item.cancelled);
});

test('only the organizer can manage an adopted stop after its proposer leaves', () => {
  const item = buildAdoptedItem(adopted);
  const trip = { status: 'active' as const, polls: [adopted], isHistory: false,
    members: [organizer, { ...proposer, id: 'c' }], departed: [proposer] };
  assert.ok(canChangeAdoptedStop(trip, item, 'b'));
  assert.ok(!canChangeAdoptedStop(trip, item, 'a'));
  assert.ok(!canChangeAdoptedStop(trip, item, 'c'));
  assert.ok(!canChangeAdoptedStop(trip, { ...item, cancelled: true }, 'b'));
  for (const patch of [{ departed: [] }, { members: roster.members }, { isHistory: true }, { deleting: true }]) {
    assert.ok(!canChangeAdoptedStop({ ...trip, ...patch }, item, 'b'));
  }
});

test('only an adopted poll on an active trip permits proposer actions and applies changes', () => {
  const item = buildAdoptedItem(adopted);
  const trip = { ...roster, status: 'active' as const, polls: [adopted] };
  assert.ok(canChangeAdoptedStop(trip, item, 'a'));
  assert.ok(!canChangeAdoptedStop(trip, item, 'b'));
  assert.ok(!canChangeAdoptedStop({ ...trip, status: 'locked' }, item, 'a'));
  for (const status of ['active', 'expired', 'rejected', 'loading'] as const) {
    const polls = [{ ...adopted, status, changes: [edit, cancel] }];
    assert.deepEqual(mergeAdoptedItems([], polls), []);
    assert.ok(!canChangeAdoptedStop({ ...trip, polls }, item, 'a'));
  }
});

test('only adopted proposals add stops, once per poll, without mutating saved stops', () => {
  const active = presentPoll({ ...proposal, createdAt, memberCount: 1, comments: [], votes: {} }, createdAt);
  const adopted = presentPoll({ ...active, votes: { a: { choice: 'yes', votedAt: createdAt } } }, createdAt);
  const saved = { ...stop, id: 'saved', createdBy: 'Alex' };
  const items = [saved];
  const polls = [adopted, adopted, { ...active, id: 'pending' }];
  const merged = mergeAdoptedItems(items, polls);
  assert.deepEqual(merged, [saved, buildAdoptedItem(adopted)]);
  assert.deepEqual(mergeAdoptedItems(merged, polls), merged);
  assert.deepEqual(items, [saved]);
});

test('a vote counts and displays when the client clock is behind', () => {
  const now = createdAt + hour;
  const poll = presentPoll({
    ...proposal, createdAt, memberCount: 1, comments: [],
    votes: { a: { choice: 'yes', votedAt: now + 1000 } },
  }, now);
  assert.equal(poll.status, 'adopted');
  assert.deepEqual(poll.yesVoterIds, ['a']);
});

test('displayed voters exclude votes outside the voting window', () => {
  const poll = presentPoll({
    ...proposal, createdAt, memberCount: 4, comments: [],
    votes: {
      a: { choice: 'yes', votedAt: createdAt },
      b: { choice: 'no', votedAt: createdAt - 1 },
      c: { choice: 'yes', votedAt: createdAt + 24 * hour },
    },
  }, createdAt + 25 * hour);
  assert.deepEqual(poll.yesVoterIds, ['a']);
  assert.deepEqual(poll.noVoterIds, []);
});

test('adopted item has stable identity and only itinerary fields', () => {
  const poll = Object.freeze({ ...proposal, createdAt, memberCount: 4 });
  assert.deepEqual(buildAdoptedItem(poll), {
    ...stop, id: 'poll-abc', confirmed: true, fromPollId: 'abc', createdBy: 'Alex',
  });
});

test('legacy demo saves keep votes and do not reset the deadline on reload', () => {
  const poll = restorePoll({
    ...proposal, remainingHours: 1, remainingMinutes: 30, status: 'active',
    yesVoterIds: ['a'], noVoterIds: ['b'], comments: [],
  }, 4, createdAt);
  assert.equal(poll.votes.a.choice, 'yes');
  assert.equal(poll.votes.b.choice, 'no');
  assert.equal(restorePoll(poll, 6, createdAt + 1.5 * hour).status, 'expired');
});
