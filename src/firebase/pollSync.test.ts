import test from 'node:test';
import assert from 'node:assert/strict';
import type { LocalPoll } from '../types/trip';
import { presentPoll } from '../utils/polls.ts';
import { listenForPolls, type Watch } from './pollSync.ts';

const timestamp = { toMillis: () => 1000 };
const parent = { id: 'p', data: () => ({ proposerUid: 'kk', memberCount: 2, createdAt: timestamp }) };

function setup() {
  const listeners = new Map<string, { next: Parameters<Watch>[1]; error: Parameters<Watch>[2] }>();
  const errors: string[] = [];
  const state = { polls: [] as LocalPoll[], synced: false };
  const stop = listenForPolls((path, next, error) => {
    const key = path.join('/');
    assert.ok(!listeners.has(key));
    listeners.set(key, { next, error });
    return () => listeners.delete(key);
  }, (polls, synced) => Object.assign(state, { polls, synced }), code => errors.push(code));
  return { state, errors, listeners, stop, at: (path = '') => listeners.get(path)! };
}

test('pending and acknowledged parents stay visible once while votes and comments load', () => {
  const { at, state, listeners, stop } = setup();
  at().next([], false);
  assert.equal(state.synced, false);
  at().next([{ id: 'p', data: () => ({ createdAt: null }) }], false);
  assert.deepEqual(state.polls.map(p => p.id), ['p']);
  const votes = at('p/votes');
  at().next([parent], true);
  assert.equal(at('p/votes'), votes);
  assert.equal(state.polls.length, 1);
  votes.next([], false);
  const poll = () => presentPoll(state.polls[0], 2000);
  assert.equal(poll().status, 'loading');
  assert.equal(poll().proposerId, 'kk');
  votes.next([{ id: 'kk', data: () => ({ choice: 'yes', votedAt: timestamp }) }], true);
  assert.equal(poll().status, 'active');
  assert.deepEqual(poll().yesVoterIds, ['kk']);
  assert.equal(state.synced, false);
  at('p/comments').next([], true);
  assert.equal(state.synced, false);
  at('p/changes').next([], true);
  assert.equal(state.synced, true);
  votes.next([{ id: 'kk', data: () => ({ choice: 'no', votedAt: timestamp }) }], false);
  assert.equal(poll().status, 'rejected');
  assert.deepEqual(poll().yesVoterIds, []);
  assert.equal(state.synced, false);
  at().next([], true);
  assert.equal(state.synced, true);
  assert.equal(state.polls.length, 0);
  assert.equal(listeners.size, 1);
  stop();
});

test('an adopted poll waits for changes, then receives edits and cancellations live', () => {
  const { at, state, listeners, stop } = setup();
  at().next([parent], true);
  at('p/comments').next([], true);
  at('p/votes').next(['a', 'b'].map(id => ({ id, data: () => ({ choice: 'yes', votedAt: timestamp }) })), true);
  const poll = () => presentPoll(state.polls[0], 2000);
  const changes = at('p/changes');
  changes.next([], false);
  assert.equal(poll().status, 'loading');
  const edit = { id: 'e', data: () => ({ kind: 'edit', title: 'Lunch', createdAt: timestamp }) };
  changes.next([edit], true);
  assert.equal(poll().status, 'adopted');
  assert.equal(state.synced, true);
  changes.next([edit, { id: 'c', data: () => ({ kind: 'cancel' }) }], false);
  assert.deepEqual(poll().changes?.map(c => c.kind), ['edit', 'cancel']);
  assert.equal(poll().status, 'adopted');
  assert.equal(state.synced, false);
  stop();
  assert.equal(listeners.size, 0);
});

test('each listener reports errors, preserves proposals and retries at most three times', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { at, state, listeners, errors, stop } = setup();
  for (const path of ['p/votes', 'p/comments', 'p/changes', '']) {
    at().next([parent], true);
    at(path).error('permission-denied');
    assert.equal(state.polls.length, 1);
    t.mock.timers.tick(4999);
    assert.equal(listeners.size, 0);
    t.mock.timers.tick(1);
  }
  assert.deepEqual(errors, Array(4).fill('permission-denied'));
  assert.equal(listeners.size, 0);
  stop();
});

test('leaving a trip cancels scheduled retries', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { at, listeners, stop } = setup();
  at().error('unavailable');
  stop();
  t.mock.timers.tick(5000);
  assert.equal(listeners.size, 0);
});
