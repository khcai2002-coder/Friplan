import assert from 'node:assert/strict';
import test from 'node:test';
import { companionWrites } from './companionData.ts';

const person = {
  id: 'guest', key: 'guest', name: '  Ada  ', avatarBg: '#123456', viaTripId: 'shared', tripLabels: ['Paris'],
};

test('companion writes contain only the member and pointer fields for a friend', () => {
  const joinedAt = Symbol('server time');
  assert.deepEqual(companionWrites(person, 'target', 'adder', joinedAt), {
    member: {
      displayName: 'Ada', role: 'friend', avatarBg: '#123456', joinedAt, addedBy: 'adder', viaTripId: 'shared',
    },
    pointer: { tripId: 'target', role: 'friend', joinedAt },
  });
});

test('companion names are trimmed before the 40 character limit', () => {
  const name = '  ' + 'a'.repeat(41);
  assert.equal(companionWrites({ ...person, name }, 'target', 'adder', 1).member.displayName, 'a'.repeat(40));
});
