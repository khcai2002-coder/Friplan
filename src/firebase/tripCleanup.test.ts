import assert from 'node:assert/strict';
import test from 'node:test';
import { cleanupPointer, finishDeparture, deleteTripTree, type CleanupStore } from './tripCleanup.ts';

const root = 'trips/t';
const pointer = 'users/u/trips/t';
const personal = 'trips/t/privateMemos/u/items/a';
const other = 'trips/t/privateMemos/v/items/b';
const tombstone = 'trips/t/removedMembers/u';

function setup(paths: string[]) {
  const docs = new Set(paths);
  const batches: string[][] = [];
  const store: CleanupStore = {
    async exists(path) { return docs.has(path); },
    async page(path, size) {
      assert.equal(size, 400);
      return [...docs].filter(p => p.startsWith(path + '/')).map(p => p.slice(path.length + 1))
        .filter(id => !id.includes('/')).slice(0, size);
    },
    async remove(paths, flag) {
      assert.ok(paths.length <= 400);
      batches.push(flag ? [flag + ':deleting', ...paths] : paths);
      paths.forEach(p => docs.delete(p));
    },
  };
  return { docs, batches, store };
}

test('deletion revokes links, drains pages and children, then atomically removes organizer access and trip', async () => {
  const { docs, batches, store } = setup([
    root, pointer, personal, other, 'invites/i', 'publicShares/t',
    ...['memos/m', 'memos/m/done/u', 'polls/p', 'polls/p/votes/u', 'polls/p/comments/c',
      'polls/p/changes/a', 'presence/u', 'members/u', 'removedMembers/w'].map(p => root + '/' + p),
    ...Array.from({ length: 401 }, (_, i) => root + '/items/' + i),
    ...Array.from({ length: 401 }, (_, i) => root + '/costs/' + i),
    ...Array.from({ length: 400 }, (_, i) => root + '/members/' + i),
  ]);
  await deleteTripTree(store, 't', 'u', 'i', false);
  assert.deepEqual([...docs], [other]);
  assert.deepEqual(batches[0], ['trips/t:deleting', 'invites/i', 'publicShares/t']);
  assert.deepEqual(batches.slice(1, 3).map(page => page.length), [400, 1]);
  assert.deepEqual(batches.slice(3, 10).flat(), [
    'memos/m/done/u', 'memos/m', 'polls/p/votes/u', 'polls/p/comments/c',
    'polls/p/changes/a', 'polls/p', 'presence/u',
  ].map(p => root + '/' + p));
  assert.deepEqual(batches.slice(10, 12).map(page => page.length), [400, 1]);
  assert.deepEqual(batches.slice(-6, -4).map(page => page.length), [399, 1]);
  assert.deepEqual(batches.slice(-4), [[root + '/removedMembers/w'], [root + '/members/u', root], [personal], [pointer]]);
});

test('retry after a failed child batch keeps the parent and does not need the deleted invite', async () => {
  const { docs, store, batches } = setup([root, pointer, root + '/members/u', 'invites/i',
    'publicShares/t', root + '/polls/p', root + '/polls/p/votes/u', root + '/polls/p/comments/c']);
  const fail = { ...store, async remove(paths: string[], flag?: string) {
    if (paths[0].includes('/comments/')) throw new Error('offline');
    await store.remove(paths, flag);
  } };
  await assert.rejects(deleteTripTree(fail, 't', 'u', 'i', false), /offline/);
  assert.deepEqual([...docs], [root, pointer, root + '/members/u', root + '/polls/p', root + '/polls/p/comments/c']);
  await deleteTripTree(store, 't', 'u', 'i', true);
  assert.deepEqual(batches[2], ['publicShares/t']);
  assert.equal(docs.size, 0);
});

test('missing trip or confirmed removal clears only own private items before the pointer', async () => {
  for (const denied of [true, false]) {
    const { store, docs, batches } = setup([pointer, personal, other]);
    if (denied) store.exists = async path => {
      if (path === root) throw { code: 'permission-denied' };
      return path === tombstone;
    };
    await cleanupPointer(store, 't', 'u');
    assert.deepEqual(batches, [[personal], [pointer]]);
    assert.deepEqual([...docs], [other]);
  }
});

test('live, ambiguous, and failed server reads keep the pointer and data', async () => {
  const { store, batches } = setup([root, pointer, personal]);
  await cleanupPointer(store, 't', 'u');
  store.exists = async path => {
    if (path === root) throw { code: 'permission-denied' };
    return false;
  };
  await cleanupPointer(store, 't', 'u');
  store.exists = async () => { throw new Error('unavailable'); };
  await assert.rejects(cleanupPointer(store, 't', 'u'), /unavailable/);
  assert.deepEqual(batches, []);
});

test('interrupted leave retains discovery until all remaining private pages are gone', async () => {
  const items = Array.from({ length: 401 }, (_, i) => personal + i);
  const { store, docs, batches } = setup([pointer, tombstone, other, ...items]);
  const interrupted = { ...store, async remove(paths: string[]) {
    if (batches.length) throw new Error('offline');
    await store.remove(paths);
  } };
  await assert.rejects(finishDeparture(interrupted, 't', 'u'), /offline/);
  assert.deepEqual([...docs], [pointer, tombstone, other, items[400]]);
  store.exists = async path => {
    if (path === root) throw { code: 'permission-denied' };
    return docs.has(path);
  };
  await cleanupPointer(store, 't', 'u');
  assert.deepEqual(batches.slice(-2), [[items[400]], [pointer]]);
  assert.deepEqual([...docs], [tombstone, other]);
});

test('private cleanup failure preserves discovery for the next sign-in', async () => {
  const { store, docs } = setup([pointer, personal]);
  const interrupted = { ...store, async remove() { throw new Error('offline'); } };
  await assert.rejects(cleanupPointer(interrupted, 't', 'u'), /offline/);
  assert.deepEqual([...docs], [pointer, personal]);
  await cleanupPointer(store, 't', 'u');
  assert.equal(docs.size, 0);
});
