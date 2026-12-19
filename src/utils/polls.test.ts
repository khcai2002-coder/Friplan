import test from 'node:test';
import assert from 'node:assert/strict';
import { buildAdoptedItem, evaluatePoll, mergeAdoptedItems, presentPoll, restorePoll } from './polls.ts';
import type { PollVote } from '../types/trip';

const createdAt = Date.UTC(2026, 11, 19);
const hour = 3600000;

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
