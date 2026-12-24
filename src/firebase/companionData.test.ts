import assert from 'node:assert/strict';
import test from 'node:test';
import { companionWrites } from './companionData.ts';

const profile = {
  id: 'guest', key: 'guest', displayName: '  Ada  ', avatarBg: '#123456', viaTripId: 'shared', tripLabels: ['Paris'],
};

test('companion writes contain only the member and pointer fields for a friend', () => {
  const joinedAt = Symbol('server time');
  assert.deepEqual(companionWrites(profile, 'target', 'adder', joinedAt), {
    member: {
      displayName: '  Ada  ', role: 'friend', avatarBg: '#123456', joinedAt, addedBy: 'adder', viaTripId: 'shared',
    },
    pointer: { tripId: 'target', role: 'friend', joinedAt },
  });
});

test('companion writes preserve long names, surrounding spaces and empty avatars exactly', () => {
  const displayName = '  ' + 'a'.repeat(41) + '  ';
  const { member } = companionWrites({ ...profile, displayName, avatarBg: '' }, 'target', 'adder', 1);
  assert.equal(member.displayName, displayName);
  assert.equal(member.avatarBg, '');
});
