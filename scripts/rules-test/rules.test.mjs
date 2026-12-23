import { readFileSync } from 'node:fs';
import { test, before, after, beforeEach } from 'node:test';
import {
  initializeTestEnvironment, assertSucceeds, assertFails,
} from '@firebase/rules-unit-testing';
import {
  doc, getDoc, getDocs, setDoc, updateDoc, deleteDoc, collection, writeBatch, serverTimestamp,
} from 'firebase/firestore';

let env;
before(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-friplan',
    firestore: { host: '127.0.0.1', port: 8085, rules: readFileSync('./firestore.rules', 'utf8') },
  });
});
after(async () => { await env.cleanup(); });

const U = { org: 'org', m1: 'm1', m2: 'm2', out: 'out', gone: 'gone' };
const db = uid => (uid ? env.authenticatedContext(uid).firestore() : env.unauthenticatedContext().firestore());
const ts = () => serverTimestamp();

const item = (by, extra = {}) => ({
  day: 1, time: '09:00', title: 'Stop', location: 'Place', description: '', costAmount: 0, currency: 'EUR',
  lat: 1, lng: 1, category: 'other', completed: false, pending: false, addedBy: by,
  createdAt: new Date('2026-01-01'), ...extra,
});

async function seed({ endDate = '2099-12-31', status = 'active', deleting } = {}) {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async ctx => {
    const s = ctx.firestore();
    const t = doc(s, 'trips/T');
    await setDoc(t, {
      title: 'Trip', destination: 'Lisbon', startDate: '2099-12-01', endDate, daysCount: 31, status,
      organizerUid: 'org', inviteToken: 'tok', ...(deleting ? { deleting: true } : {}),
    });
    for (const uid of ['org', 'm1', 'm2']) {
      await setDoc(doc(s, `trips/T/members/${uid}`), { displayName: uid, role: uid === 'org' ? 'organizer' : 'friend', avatarBg: '#fff' });
    }
    await setDoc(doc(s, 'trips/T/removedMembers/gone'), { displayName: 'Gone', avatarBg: '#fff', removedAt: new Date(), by: 'org' });
    await setDoc(doc(s, 'invites/tok'), { tripId: 'T', tripTitle: 'Trip', organizerName: 'org' });
    await setDoc(doc(s, 'trips/T/items/byOrg'), item('org'));
    await setDoc(doc(s, 'trips/T/items/byM1'), item('m1'));
    await setDoc(doc(s, 'trips/T/items/byM2'), item('m2'));
    await setDoc(doc(s, 'trips/T/items/byGone'), item('gone'));
    const memo = by => ({ text: 'x', ownerMode: 'all', ownerIds: [], createdBy: by, createdAt: new Date(), reminderTime: '' });
    await setDoc(doc(s, 'trips/T/memos/memoM1'), memo('m1'));
    await setDoc(doc(s, 'trips/T/memos/memoGone'), memo('gone'));
    const poll = by => ({
      day: 1, time: '10:00', title: 'P', location: 'L', description: '', costName: '', costAmount: 0, currency: 'EUR',
      lat: 1, lng: 1, category: 'other', proposerUid: by, proposerName: by, memberCount: 3, createdAt: new Date(),
    });
    await setDoc(doc(s, 'trips/T/polls/pollGone'), poll('gone'));
    await setDoc(doc(s, 'trips/T/polls/pollM1'), poll('m1'));
    await setDoc(doc(s, 'trips/T/privateMemos/m1/items/p1'), { text: 'secret', completed: false, createdAt: new Date(), reminderTime: '' });
    await setDoc(doc(s, 'trips/T/privateMemos/gone/items/p1'), { text: 'secret', completed: false, createdAt: new Date(), reminderTime: '' });
    await setDoc(doc(s, 'users/m1/trips/T'), { tripId: 'T', role: 'friend' });
    await setDoc(doc(s, 'users/m2/trips/T'), { tripId: 'T', role: 'friend' });
  });
}

// ---------- active member basics ----------
test('active: member reads trip, items; non-member and signed-out cannot', async () => {
  await seed();
  await assertSucceeds(getDoc(doc(db('m1'), 'trips/T')));
  await assertSucceeds(getDocs(collection(db('m1'), 'trips/T/items')));
  await assertFails(getDoc(doc(db('out'), 'trips/T')));
  await assertFails(getDocs(collection(db('out'), 'trips/T/items')));
  await assertFails(getDoc(doc(db(null), 'trips/T')));
});

test('active: member creates own stop, edits/shelves only own, ticks and stars others', async () => {
  await seed();
  await assertSucceeds(setDoc(doc(db('m1'), 'trips/T/items/new'), item('m1', { createdAt: new Date() })));
  await assertFails(setDoc(doc(db('m1'), 'trips/T/items/new2'), item('m2', { createdAt: new Date() })));
  await assertFails(updateDoc(doc(db('m1'), 'trips/T/items/byM2'), { title: 'hijack' }));
  await assertSucceeds(updateDoc(doc(db('m1'), 'trips/T/items/byM2'), { completed: true }));
  await assertSucceeds(updateDoc(doc(db('m1'), 'trips/T/items/byM2'), { isDayPrimary: true }));
  await assertFails(deleteDoc(doc(db('m1'), 'trips/T/items/byM2')));
  await assertSucceeds(updateDoc(doc(db('m1'), 'trips/T/items/byM1'), { title: 'mine' }));
  await assertFails(deleteDoc(doc(db('m1'), 'trips/T/items/byM1')));
  await assertFails(updateDoc(doc(db('m1'), 'trips/T/items/byM2'), { shelved: true }));
  await assertSucceeds(updateDoc(doc(db('m1'), 'trips/T/items/byM1'), { shelved: true }));
});

test('active: organizer cannot edit/delete a CURRENT member stop', async () => {
  await seed();
  await assertFails(updateDoc(doc(db('org'), 'trips/T/items/byM2'), { title: 'x' }));
  await assertFails(deleteDoc(doc(db('org'), 'trips/T/items/byM2')));
});

test('active: private memos readable only by owner, never organizer or peers', async () => {
  await seed();
  await assertSucceeds(getDoc(doc(db('m1'), 'trips/T/privateMemos/m1/items/p1')));
  await assertFails(getDoc(doc(db('org'), 'trips/T/privateMemos/m1/items/p1')));
  await assertFails(getDoc(doc(db('m2'), 'trips/T/privateMemos/m1/items/p1')));
  await assertFails(getDocs(collection(db('org'), 'trips/T/privateMemos/m1/items')));
});

test('active: members can create memos; presence write works', async () => {
  await seed();
  await assertSucceeds(setDoc(doc(db('m1'), 'trips/T/memos/new'), {
    text: 'a', ownerMode: 'all', ownerIds: [], createdBy: 'm1', createdAt: ts(), reminderTime: '',
  }));
  await assertSucceeds(setDoc(doc(db('m1'), 'trips/T/presence/m1'), { lastSeen: ts() }));
});

// ---------- departed members ----------
test('removal: organizer removes m2 (member delete + tombstone in one batch)', async () => {
  await seed();
  const s = db('org');
  const b = writeBatch(s);
  b.delete(doc(s, 'trips/T/members/m2'));
  b.set(doc(s, 'trips/T/removedMembers/m2'), { displayName: 'm2', avatarBg: '#fff', removedAt: ts(), by: 'org' });
  await assertSucceeds(b.commit());
  // m2 now locked out
  await assertFails(getDocs(collection(db('m2'), 'trips/T/items')));
  await assertFails(getDoc(doc(db('m2'), 'trips/T')));
  await assertFails(setDoc(doc(db('m2'), 'trips/T/items/x'), item('m2', { createdAt: new Date() })));
  await assertSucceeds(getDoc(doc(db('m2'), 'trips/T/removedMembers/m2')));
  await assertFails(getDoc(doc(db('out'), 'trips/T/removedMembers/m2')));
});

test('removal: a removed member can clean their own private items, nobody else', async () => {
  await seed();
  await assertSucceeds(getDocs(collection(db('gone'), 'trips/T/privateMemos/gone/items')));
  await assertSucceeds(deleteDoc(doc(db('gone'), 'trips/T/privateMemos/gone/items/p1')));
  await assertFails(getDoc(doc(db('org'), 'trips/T/privateMemos/gone/items/p1')));
  await assertFails(deleteDoc(doc(db('org'), 'trips/T/privateMemos/gone/items/p1')));
  await assertFails(deleteDoc(doc(db('m1'), 'trips/T/privateMemos/gone/items/p1')));
});

test('removal: member delete without tombstone, or by a non-organizer, is denied', async () => {
  await seed();
  await assertFails(deleteDoc(doc(db('org'), 'trips/T/members/m2')));
  const s = db('m1');
  const b = writeBatch(s);
  b.delete(doc(s, 'trips/T/members/m2'));
  b.set(doc(s, 'trips/T/removedMembers/m2'), { displayName: 'm2', avatarBg: '#fff', removedAt: ts(), by: 'm1' });
  await assertFails(b.commit());
});

test('leave: a member leaves (batch), organizer cannot leave or be removed', async () => {
  await seed();
  const s = db('m1');
  const b = writeBatch(s);
  b.delete(doc(s, 'trips/T/members/m1'));
  b.set(doc(s, 'trips/T/removedMembers/m1'), { displayName: 'm1', avatarBg: '#fff', removedAt: ts(), by: 'm1' });
  await assertSucceeds(b.commit());
  await assertFails(getDocs(collection(db('m1'), 'trips/T/items')));

  await seed();
  const o = db('org');
  const b2 = writeBatch(o);
  b2.delete(doc(o, 'trips/T/members/org'));
  b2.set(doc(o, 'trips/T/removedMembers/org'), { displayName: 'org', avatarBg: '#fff', removedAt: ts(), by: 'org' });
  await assertFails(b2.commit());
  const m = db('m1');
  const b3 = writeBatch(m);
  b3.delete(doc(m, 'trips/T/members/org'));
  b3.set(doc(m, 'trips/T/removedMembers/org'), { displayName: 'org', avatarBg: '#fff', removedAt: ts(), by: 'm1' });
  await assertFails(b3.commit());
});

test('departed content: organizer manages it, other members do not', async () => {
  await seed();
  await assertSucceeds(updateDoc(doc(db('org'), 'trips/T/items/byGone'), { title: 'fixed', completed: true }));
  await assertFails(deleteDoc(doc(db('org'), 'trips/T/items/byGone')));
  await assertFails(updateDoc(doc(db('org'), 'trips/T/items/byM1'), { shelved: true }));
  await assertSucceeds(updateDoc(doc(db('org'), 'trips/T/items/byGone'), { shelved: true }));
  await seed();
  await assertFails(updateDoc(doc(db('m1'), 'trips/T/items/byGone'), { title: 'x' }));
  await assertFails(deleteDoc(doc(db('m1'), 'trips/T/items/byGone')));
  await assertSucceeds(updateDoc(doc(db('m1'), 'trips/T/items/byGone'), { completed: true })); // ticks stay for everyone
  await assertSucceeds(updateDoc(doc(db('org'), 'trips/T/memos/memoGone'), { text: 'edited' }));
  await assertSucceeds(deleteDoc(doc(db('org'), 'trips/T/memos/memoGone')));
  await assertFails(deleteDoc(doc(db('org'), 'trips/T/memos/memoM1')));
  await assertFails(updateDoc(doc(db('m1'), 'trips/T/memos/memoGone'), { text: 'x' }));
});

test('departed content: organizer cancels a departed proposer poll stop, others cannot', async () => {
  await seed();
  const change = by => ({ kind: 'cancel', byUid: by, byName: by, createdAt: ts() });
  await assertSucceeds(setDoc(doc(db('org'), 'trips/T/polls/pollGone/changes/c1'), change('org')));
  await assertFails(setDoc(doc(db('m1'), 'trips/T/polls/pollGone/changes/c2'), change('m1')));
  await assertFails(setDoc(doc(db('org'), 'trips/T/polls/pollM1/changes/c3'), change('org')));
  await assertSucceeds(setDoc(doc(db('m1'), 'trips/T/polls/pollM1/changes/c4'), change('m1')));
});

test('rejoin: a departed person can join again with the invite and drop the tombstone', async () => {
  await seed();
  const s = db('gone');
  const b = writeBatch(s);
  b.set(doc(s, 'trips/T/members/gone'), { displayName: 'gone', role: 'friend', avatarBg: '#fff', inviteToken: 'tok' });
  b.delete(doc(s, 'trips/T/removedMembers/gone'));
  await assertSucceeds(b.commit());
});

// ---------- join ----------
test('join: invite join works on active trips, fails on ended ones', async () => {
  await seed();
  await assertSucceeds(setDoc(doc(db('out'), 'trips/T/members/out'), { displayName: 'out', role: 'friend', avatarBg: '#fff', inviteToken: 'tok' }));
  await seed({ status: 'locked' });
  await assertFails(setDoc(doc(db('out'), 'trips/T/members/out'), { displayName: 'out', role: 'friend', avatarBg: '#fff', inviteToken: 'tok' }));
  await seed({ endDate: '2020-01-02' });
  await assertFails(setDoc(doc(db('out'), 'trips/T/members/out'), { displayName: 'out', role: 'friend', avatarBg: '#fff', inviteToken: 'tok' }));
});

test('create trip: normal create batch works, deleting:true on create denied', async () => {
  await seed();
  const s = db('newbie');
  const t = doc(s, 'trips/N');
  const b = writeBatch(s);
  b.set(t, { title: 'N', destination: 'X', startDate: '2099-01-01', endDate: '2099-01-02', daysCount: 2, status: 'active', organizerUid: 'newbie', inviteToken: 'ntok', createdAt: ts() });
  b.set(doc(s, 'trips/N/members/newbie'), { displayName: 'n', role: 'organizer', avatarBg: '#fff', joinedAt: ts() });
  b.set(doc(s, 'invites/ntok'), { tripId: 'N', tripTitle: 'N', organizerName: 'n', createdAt: ts() });
  await assertSucceeds(b.commit());
  const b2 = writeBatch(s);
  b2.set(doc(s, 'trips/M'), { title: 'M', destination: 'X', startDate: '2099-01-01', endDate: '2099-01-02', daysCount: 2, status: 'active', organizerUid: 'newbie', inviteToken: 'mtok', deleting: true });
  b2.set(doc(s, 'trips/M/members/newbie'), { displayName: 'n', role: 'organizer', avatarBg: '#fff', joinedAt: ts() });
  b2.set(doc(s, 'invites/mtok'), { tripId: 'M', tripTitle: 'M', organizerName: 'n', createdAt: ts() });
  await assertFails(b2.commit());
});

// ---------- trip editing, ended, past ----------
test('active trip: organizer edits and ends it; friend cannot edit', async () => {
  await seed();
  await assertSucceeds(updateDoc(doc(db('org'), 'trips/T'), { title: 'New title' }));
  await assertFails(updateDoc(doc(db('m1'), 'trips/T'), { title: 'x' }));
  await assertSucceeds(updateDoc(doc(db('org'), 'trips/T'), { status: 'locked', endedAt: ts() }));
});

test('ended (locked) trip: read-only for all, no reopen, no edit', async () => {
  await seed({ status: 'locked' });
  await assertSucceeds(getDocs(collection(db('m1'), 'trips/T/items')));
  await assertFails(setDoc(doc(db('m1'), 'trips/T/items/x'), item('m1', { createdAt: new Date() })));
  await assertFails(updateDoc(doc(db('m1'), 'trips/T/items/byM1'), { title: 'x' }));
  await assertFails(updateDoc(doc(db('m1'), 'trips/T/items/byM2'), { completed: true }));
  await assertFails(deleteDoc(doc(db('m1'), 'trips/T/items/byM1')));
  await assertFails(setDoc(doc(db('m1'), 'trips/T/polls/pollM1/votes/m1'), { choice: 'yes', votedAt: ts() }));
  await assertFails(setDoc(doc(db('m1'), 'trips/T/memos/n'), { text: 'a', ownerMode: 'all', ownerIds: [], createdBy: 'm1', createdAt: ts(), reminderTime: '' }));
  await assertFails(setDoc(doc(db('m1'), 'trips/T/presence/m1'), { lastSeen: ts() }));
  await assertFails(deleteDoc(doc(db('m1'), 'trips/T/privateMemos/m1/items/p1')));
  await assertFails(updateDoc(doc(db('org'), 'trips/T'), { status: 'active' }));
  await assertFails(updateDoc(doc(db('org'), 'trips/T'), { title: 'renamed' }));
  await assertFails(updateDoc(doc(db('org'), 'trips/T'), { albumUrl: 'https://example.com/a' }));
  await assertFails(deleteDoc(doc(db('org'), 'trips/T')));
  // leaving or removing in history is denied
  const s = db('m1');
  const b = writeBatch(s);
  b.delete(doc(s, 'trips/T/members/m1'));
  b.set(doc(s, 'trips/T/removedMembers/m1'), { displayName: 'm1', avatarBg: '#fff', removedAt: ts(), by: 'm1' });
  await assertFails(b.commit());
  // organizer cannot manage departed items in history
  await assertFails(updateDoc(doc(db('org'), 'trips/T/items/byGone'), { title: 'x' }));
});

test('past return date (status still active): same read-only behaviour', async () => {
  await seed({ endDate: '2020-01-02' });
  await assertSucceeds(getDoc(doc(db('m1'), 'trips/T')));
  await assertFails(setDoc(doc(db('m1'), 'trips/T/items/x'), item('m1', { createdAt: new Date() })));
  await assertFails(updateDoc(doc(db('org'), 'trips/T'), { title: 'x' }));
  await assertFails(updateDoc(doc(db('org'), 'trips/T'), { endDate: '2099-12-31' }));
});

test('return date far future / 9999-12-31 stays active (no overflow)', async () => {
  await seed({ endDate: '9999-12-31' });
  await assertSucceeds(setDoc(doc(db('m1'), 'trips/T/items/x'), item('m1', { createdAt: new Date() })));
  await seed({ endDate: 'not-a-date' });
  await assertSucceeds(setDoc(doc(db('m1'), 'trips/T/items/x'), item('m1', { createdAt: new Date() })));
});

// ---------- public share ----------
const share = (extra = {}) => ({
  title: 'T', destination: 'Lisbon', startDate: '2020-01-01', endDate: '2020-01-02', daysCount: 2,
  items: [{ day: 1, time: '09:00', title: 'a', location: 'b', category: 'other' }], updatedAt: ts(), ...extra,
});

test('public share: anyone gets, nobody lists, only organizer writes, only for history trips', async () => {
  await seed({ status: 'locked' });
  await assertSucceeds(setDoc(doc(db('org'), 'publicShares/T'), share()));
  await assertSucceeds(getDoc(doc(db(null), 'publicShares/T')));
  await assertSucceeds(getDoc(doc(db('out'), 'publicShares/T')));
  await assertFails(getDocs(collection(db(null), 'publicShares')));
  await assertFails(setDoc(doc(db(null), 'publicShares/T'), share()));
  await assertFails(setDoc(doc(db('m1'), 'publicShares/T'), share()));
  await assertFails(setDoc(doc(db('org'), 'publicShares/T'), share({ members: ['m1'] })));
  await assertFails(setDoc(doc(db('org'), 'publicShares/T'), share({ updatedAt: new Date() })));
  await seed();
  await assertFails(setDoc(doc(db('org'), 'publicShares/T'), share()));
  await seed({ endDate: '2020-01-02' });
  await assertSucceeds(setDoc(doc(db('org'), 'publicShares/T'), share()));
});

// ---------- trip delete ----------
test('delete: only organizer; sets flag first; others lose access at once', async () => {
  await seed();
  await assertFails(deleteDoc(doc(db('org'), 'trips/T'))); // not flagged yet
  await assertFails(updateDoc(doc(db('m1'), 'trips/T'), { deleting: true }));
  await assertSucceeds(updateDoc(doc(db('org'), 'trips/T'), { deleting: true }));
  await assertFails(getDoc(doc(db('m1'), 'trips/T')));
  await assertFails(getDocs(collection(db('m1'), 'trips/T/items')));
  await assertFails(setDoc(doc(db('m1'), 'trips/T/items/x'), item('m1', { createdAt: new Date() })));
  await assertSucceeds(getDocs(collection(db('org'), 'trips/T/items')));
  await assertFails(getDocs(collection(db('org'), 'trips/T/privateMemos/m1/items')));
});

test('delete: interrupted delete can be resumed; children go, trip doc last', async () => {
  await seed({ status: 'locked' });
  const o = db('org');
  await assertSucceeds(updateDoc(doc(o, 'trips/T'), { deleting: true })); // allowed even in history
  await assertSucceeds(deleteDoc(doc(o, 'invites/tok')));
  await assertSucceeds(deleteDoc(doc(o, 'trips/T/items/byM1')));
  // "interrupted" here; retry from the start
  await assertSucceeds(deleteDoc(doc(o, 'trips/T/items/byM1'))); // idempotent
  for (const p of ['items/byOrg', 'items/byM2', 'items/byGone', 'memos/memoM1', 'memos/memoGone', 'polls/pollGone', 'polls/pollM1', 'removedMembers/gone', 'members/m1', 'members/m2']) {
    await assertSucceeds(deleteDoc(doc(o, `trips/T/${p}`)));
  }
  const b = writeBatch(o);
  b.delete(doc(o, 'trips/T/members/org'));
  b.delete(doc(o, 'trips/T'));
  await assertSucceeds(b.commit());
  // leftovers: private items readable by nobody but their owner
  await assertFails(getDoc(doc(db('org'), 'trips/T/privateMemos/m1/items/p1')));
  await assertFails(getDoc(doc(db('m2'), 'trips/T/privateMemos/m1/items/p1')));
  await assertSucceeds(getDoc(doc(db('m1'), 'trips/T/privateMemos/m1/items/p1')));
  await assertSucceeds(deleteDoc(doc(db('m1'), 'trips/T/privateMemos/m1/items/p1')));
  if ((await assertSucceeds(getDoc(doc(db('m1'), 'trips/T')))).exists()) throw new Error('trip should be gone');
});

test('delete: organizer deletes the public share; the flag is refused while a share exists', async () => {
  await seed({ status: 'locked' });
  await env.withSecurityRulesDisabled(async ctx => { await setDoc(doc(ctx.firestore(), 'publicShares/T'), share({ updatedAt: new Date() })); });
  const o = db('org');
  await assertFails(updateDoc(doc(o, 'trips/T'), { deleting: true }));
  const b = writeBatch(o);
  b.delete(doc(o, 'publicShares/T'));
  b.update(doc(o, 'trips/T'), { deleting: true });
  await assertSucceeds(b.commit());
  if ((await assertSucceeds(getDoc(doc(db(null), 'publicShares/T')))).exists()) throw new Error('still public');
});

test('stale pointer: reading a missing trip is allowed (returns not-found), existing trip is not', async () => {
  await seed();
  const snap = await assertSucceeds(getDoc(doc(db('out'), 'trips/NOPE')));
  if (snap.exists()) throw new Error('should not exist');
  await assertFails(getDoc(doc(db('out'), 'trips/T')));
});

// ---------- shelved plans ----------
test('restore: only back into the trip, as self, with the original place and metadata', async () => {
  await seed();
  const path = 'trips/T/items/byM1';
  const owner = doc(db('m1'), path);
  const peer = doc(db('m2'), path);
  await assertSucceeds(updateDoc(owner, { shelved: true }));
  const restore = { day: 2, shelved: false, addedBy: 'm2', title: 'Replanned' };
  for (const patch of [
    { location: 'Elsewhere' }, { lat: 2 }, { lng: 2 }, { createdAt: ts() },
    { restoredFrom: 'poll-pollM1' }, { addedBy: 'm1' }, { shelved: true }, { day: 0 }, { day: 32 },
  ]) await assertFails(updateDoc(peer, { ...restore, ...patch }));
  await assertFails(updateDoc(owner, { shelved: false, lat: 3 }));
  await assertFails(updateDoc(doc(db('out'), path), { ...restore, addedBy: 'out' }));
  await assertSucceeds(updateDoc(peer, restore));
  await assertFails(updateDoc(owner, { title: 'Old owner' }));
  await assertSucceeds(updateDoc(peer, { title: 'New owner' }));
});

test('restore: a member can move another adder’s out-of-range stop to a valid day', async () => {
  await seed();
  const path = 'trips/T/items/byM1';
  await assertSucceeds(updateDoc(doc(db('org'), 'trips/T'), { daysCount: 1 }));
  await assertSucceeds(updateDoc(doc(db('m1'), path), { day: 2 }));
  const peer = doc(db('m2'), path);
  await assertFails(updateDoc(peer, { addedBy: 'm2' }));
  await assertFails(updateDoc(peer, { addedBy: 'm2', day: 1, lng: 3 }));
  await assertFails(updateDoc(peer, { day: 1 }));
  await assertSucceeds(updateDoc(peer, { addedBy: 'm2', day: 1 }));
});

const restored = (uid, source = 'pollM1') => item(uid, { restoredFrom: 'poll-' + source, createdAt: ts() });
const revived = (uid, source = 'pollM1') => ({
  day: 1, time: '10:00', title: 'P', location: 'L', description: '', costName: '', costAmount: 0, currency: 'EUR',
  lat: 1, lng: 1, category: 'other', proposerUid: uid, proposerName: uid, memberCount: 3,
  createdAt: ts(), revivedFrom: source,
});

test('ordinary stops and polls cannot claim the fixed IDs without a source', async () => {
  await seed();
  const s = db('m2');
  const { revivedFrom, ...poll } = revived('m2');
  await assertFails(setDoc(doc(s, 'trips/T/items/restored-pollM1'), item('m2')));
  await assertFails(setDoc(doc(s, 'trips/T/polls/revive-pollM1'), poll));
  await assertSucceeds(setDoc(doc(s, 'trips/T/polls/ordinary'), poll));
});

test('restored stop: unchanged edits and repeated stars are allowed', async () => {
  await seed();
  const adder = doc(db('m2'), 'trips/T/items/restored-pollM1');
  const peer = doc(db('m1'), adder.path);
  const stop = restored('m2');
  await assertSucceeds(setDoc(adder, stop));
  await assertSucceeds(updateDoc(adder, { title: stop.title }));
  await assertSucceeds(updateDoc(peer, { isDayPrimary: true }));
  await assertSucceeds(updateDoc(peer, { isDayPrimary: true }));
});

test('revival: keep the source place and reschedule only within the trip', async () => {
  await seed();
  const ref = doc(db('m2'), 'trips/T/polls/revive-pollM1');
  const poll = revived('m2');
  for (const patch of [{ location: 'Elsewhere' }, { lat: 2 }, { lng: 2 }, { day: 0 }, { day: 99 }]) {
    await assertFails(setDoc(ref, { ...poll, ...patch }));
  }
  await assertSucceeds(setDoc(ref, { ...poll, title: 'New title', time: '15:00', day: 31 }));
});

for (const [collectionId, prefix, fields] of [['items', 'restored-', restored], ['polls', 'revive-', revived]]) {
  test(collectionId + ': fixed ID, existing poll and own attribution required, no duplicate create', async () => {
    await seed();
    const s = db('m2');
    const base = 'trips/T/' + collectionId + '/';
    const ref = doc(s, base + prefix + 'pollM1');
    await assertFails(setDoc(doc(s, base + 'wrong'), fields('m2')));
    await assertFails(setDoc(doc(s, base + prefix + 'missing'), fields('m2', 'missing')));
    await assertFails(setDoc(ref, fields('m1')));
    await assertSucceeds(setDoc(ref, fields('m2')));
    await assertFails(setDoc(ref, fields('m2')));
    await assertFails(setDoc(doc(db('m1'), ref.path), fields('m1')));
    if (collectionId === 'items') {
      await assertFails(updateDoc(ref, { restoredFrom: 'poll-pollGone' }));
      await assertSucceeds(updateDoc(ref, { shelved: true }));
    }
    const org = db('org');
    await assertSucceeds(updateDoc(doc(org, 'trips/T'), { deleting: true }));
    await assertSucceeds(deleteDoc(doc(org, ref.path)));
  });
}

test('locked, past and deleting trips refuse shelving, restoration and revival', async () => {
  for (const state of [{ status: 'locked' }, { endDate: '2020-01-02' }, { deleting: true }]) {
    await seed(state);
    await env.withSecurityRulesDisabled(ctx =>
      updateDoc(doc(ctx.firestore(), 'trips/T/items/byM1'), { shelved: true }));
    const org = db('org');
    await assertFails(updateDoc(doc(org, 'trips/T/items/byOrg'), { shelved: true }));
    await assertFails(updateDoc(doc(org, 'trips/T/items/byM1'), { shelved: false, addedBy: 'org' }));
    await assertFails(setDoc(doc(org, 'trips/T/items/restored-pollM1'), restored('org')));
    await assertFails(setDoc(doc(org, 'trips/T/polls/revive-pollM1'), revived('org')));
  }
});
