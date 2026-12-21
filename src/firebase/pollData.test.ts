import test from 'node:test';
import assert from 'node:assert/strict';
import {
  changeDocToChange, changeToDocData,
  commentDocToComment, commentToDocData, pollDocToPoll, pollToDocData, voteDocToVote, voteToDocData,
} from './pollData.ts';

const author = { id: 'u', name: 'Sam', role: 'friend' as const, avatarBg: '', mockEmail: '' };
const timestamp = { toMillis: () => 123456 };
const snapshot = (data: Record<string, unknown>) => ({ id: 'p', data: () => data });

const fields = {
  day: 2, time: '12:00', title: 'Lunch', location: 'Cafe', description: 'Patio',
  costName: 'Set', costAmount: 20, currency: 'MYR', lat: 3, lng: 101, category: '餐饮' as const,
};

test('changes allow proposal fields only on edits and use the current author and server time', () => {
  const input = { ...fields, byUid: 'other', byName: 'Fake', icon: 'pin', createdAt: 1, pending: true };
  for (const kind of ['edit', 'cancel'] as const) {
    const data = changeToDocData(author, { ...input, kind });
    assert.deepEqual(data, { kind, byUid: 'u', byName: 'Sam', ...(kind === 'edit' ? fields : {}) });
    assert.deepEqual(changeDocToChange(snapshot({ ...fields, ...data, createdAt: timestamp })), {
      ...data, id: 'p', createdAt: 123456,
    });
  }
  assert.equal(changeDocToChange(snapshot({ kind: 'cancel', createdAt: null })).createdAt, 0);
  assert.throws(() => changeDocToChange(snapshot({ kind: 'delete' })), /Invalid poll change/);
});

test('poll writes freeze the roster and exclude client state and forged attribution', () => {
  const input = {
    ...fields, pending: true, pendingNote: 'Check opening hours',
    proposerUid: 'other', memberCount: 9, status: 'adopted', votes: {}, createdAt: 1,
  };
  const members = [author, { ...author, id: 'b' }];
  const data = pollToDocData(input, author, members);
  members.push({ ...author, id: 'c' });
  assert.deepEqual(data, { ...fields, proposerUid: 'u', proposerName: 'Sam', memberCount: 2 });
  assert.equal(pollToDocData({ ...fields, costName: undefined }, author, members).costName, '');
  assert.deepEqual(pollDocToPoll(snapshot({ ...data, createdAt: timestamp })), {
    ...fields, id: 'p', proposerId: 'u', proposerName: 'Sam', memberCount: 2, createdAt: 123456,
  });
});

test('poll defaults are deterministic while timestamps are missing', () => {
  assert.deepEqual(pollDocToPoll(snapshot({ createdAt: null })), {
    id: 'p', day: 1, time: '', title: '', location: '', description: '', costName: '', costAmount: 0,
    currency: 'EUR', lat: 0, lng: 0, category: '其他', proposerId: '', proposerName: '', memberCount: 1, createdAt: 0,
  });
  assert.equal(commentDocToComment(snapshot({})).createdAt, 0);
  assert.equal(voteDocToVote(snapshot({ choice: 'no' })).votedAt, 0);
});

test('votes accept only yes or no and read server time in milliseconds', () => {
  for (const choice of ['yes', 'no'] as const) {
    assert.deepEqual(voteToDocData(choice), { choice });
    assert.deepEqual(voteDocToVote(snapshot({ choice, votedAt: timestamp })), { choice, votedAt: 123456 });
  }
  assert.throws(() => voteDocToVote(snapshot({ choice: 'maybe' })), /Invalid vote/);
});

test('comments map author UID and cap reads and writes at 500 characters', () => {
  const content = '好'.repeat(499) + '👍';
  const data = { authorUid: 'u', authorName: 'Sam', content };
  assert.deepEqual(commentToDocData(author, content), data);
  assert.deepEqual(commentToDocData(author, content + '!'), data);
  assert.deepEqual(commentDocToComment(snapshot({ ...data, content: content + '!', createdAt: timestamp })), {
    id: 'p', authorId: 'u', authorName: 'Sam', content, createdAt: 123456,
  });
});
