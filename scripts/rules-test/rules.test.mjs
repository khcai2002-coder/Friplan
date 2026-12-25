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

test('rejoin: a person removed by the organizer cannot rejoin by invite batch, delete the marker, or flag themselves', async () => {
  await seed();
  const s = db('gone');
  const b = writeBatch(s);
  b.set(doc(s, 'trips/T/members/gone'), { displayName: 'gone', role: 'friend', avatarBg: '#fff', inviteToken: 'tok' });
  b.delete(doc(s, 'trips/T/removedMembers/gone'));
  await assertFails(b.commit());
  await assertFails(setDoc(doc(s, 'trips/T/members/gone'), {
    displayName: 'gone', role: 'friend', avatarBg: '#fff', inviteToken: 'tok',
  }));
  await assertFails(deleteDoc(doc(s, 'trips/T/removedMembers/gone')));
  await assertFails(updateDoc(doc(s, 'trips/T/removedMembers/gone'), { by: 'gone' }));
  await assertFails(updateDoc(doc(s, 'trips/T/removedMembers/gone'), { rejoinAllowed: true }));
  await assertFails(getDoc(doc(s, 'trips/T')));
});

test('rejoin: a person who left can still rejoin by invite batch, not delete the marker alone or pre-set rejoinAllowed', async () => {
  await seed();
  const s = db('m1');
  const badLeave = writeBatch(s);
  badLeave.delete(doc(s, 'trips/T/members/m1'));
  badLeave.set(doc(s, 'trips/T/removedMembers/m1'), {
    displayName: 'm1', avatarBg: '#fff', removedAt: ts(), by: 'm1', rejoinAllowed: true,
  });
  await assertFails(badLeave.commit());
  const o = db('org');
  const badRemove = writeBatch(o);
  badRemove.delete(doc(o, 'trips/T/members/m2'));
  badRemove.set(doc(o, 'trips/T/removedMembers/m2'), {
    displayName: 'm2', avatarBg: '#fff', removedAt: ts(), by: 'org', rejoinAllowed: true,
  });
  await assertFails(badRemove.commit());
  const leave = writeBatch(s);
  leave.delete(doc(s, 'trips/T/members/m1'));
  leave.set(doc(s, 'trips/T/removedMembers/m1'), { displayName: 'm1', avatarBg: '#fff', removedAt: ts(), by: 'm1' });
  await assertSucceeds(leave.commit());
  await assertFails(deleteDoc(doc(s, 'trips/T/removedMembers/m1')));
  const rejoin = writeBatch(s);
  rejoin.delete(doc(s, 'trips/T/removedMembers/m1'));
  rejoin.set(doc(s, 'trips/T/members/m1'), {
    displayName: 'm1', role: 'friend', avatarBg: '#fff', joinedAt: ts(), inviteToken: 'tok',
  });
  rejoin.set(doc(s, 'users/m1/trips/T'), { tripId: 'T', role: 'friend', joinedAt: ts() });
  await assertSucceeds(rejoin.commit());
  await assertSucceeds(getDoc(doc(s, 'trips/T')));
});

test('rejoin: organizer flags a removed person so they can rejoin by invite batch while departed content stays manageable', async () => {
  await seed();
  // Organizer cannot delete the marker directly on an active trip.
  await assertFails(deleteDoc(doc(db('org'), 'trips/T/removedMembers/gone')));
  await assertSucceeds(updateDoc(doc(db('org'), 'trips/T/removedMembers/gone'), { rejoinAllowed: true }));
  // Before the person returns, departed semantics remain active.
  await assertSucceeds(updateDoc(doc(db('org'), 'trips/T/items/byGone'), { title: 'still departed' }));
  await assertSucceeds(updateDoc(doc(db('org'), 'trips/T/memos/memoGone'), { text: 'still departed' }));
  await assertSucceeds(getDocs(collection(db('gone'), 'trips/T/privateMemos/gone/items')));
  await assertSucceeds(deleteDoc(doc(db('gone'), 'trips/T/privateMemos/gone/items/p1')));
  // Flagged person still cannot delete the marker without recreating their own membership.
  const s = db('gone');
  await assertFails(deleteDoc(doc(s, 'trips/T/removedMembers/gone')));
  const wrongUid = writeBatch(s);
  wrongUid.delete(doc(s, 'trips/T/removedMembers/gone'));
  wrongUid.set(doc(s, 'trips/T/members/out'), {
    displayName: 'out', role: 'friend', avatarBg: '#fff', joinedAt: ts(), inviteToken: 'tok',
  });
  await assertFails(wrongUid.commit());
  await assertFails(setDoc(doc(s, 'trips/T/members/gone'), {
    displayName: 'gone', role: 'friend', avatarBg: '#fff', joinedAt: ts(), inviteToken: 'tok',
  }));
  // Rejoin batch deletes the flagged marker and recreates membership together.
  const rejoin = writeBatch(s);
  rejoin.delete(doc(s, 'trips/T/removedMembers/gone'));
  rejoin.set(doc(s, 'trips/T/members/gone'), {
    displayName: 'gone', role: 'friend', avatarBg: '#fff', joinedAt: ts(), inviteToken: 'tok',
  });
  rejoin.set(doc(s, 'users/gone/trips/T'), { tripId: 'T', role: 'friend', joinedAt: ts() });
  await assertSucceeds(rejoin.commit());
  await assertSucceeds(getDoc(doc(s, 'trips/T')));
  await assertFails(updateDoc(doc(db('org'), 'trips/T/items/byGone'), { title: 'after return' }));
});

test('rejoin: flagging is denied for non-organizers, self, self-left markers, invalid fields or values, and re-flagging', async () => {
  await seed();
  const m2 = db('m2');
  const leave = writeBatch(m2);
  leave.delete(doc(m2, 'trips/T/members/m2'));
  leave.set(doc(m2, 'trips/T/removedMembers/m2'), { displayName: 'm2', avatarBg: '#fff', removedAt: ts(), by: 'm2' });
  await assertSucceeds(leave.commit());
  for (const actor of ['m1', 'out', null, 'gone', 'm2']) {
    for (const target of ['gone', 'm2']) {
      await assertFails(updateDoc(doc(db(actor), `trips/T/removedMembers/${target}`), { rejoinAllowed: true }));
      await assertFails(deleteDoc(doc(db(actor), `trips/T/removedMembers/${target}`)));
    }
  }
  // Organizer cannot flag a self-left marker (by == uid) or their own marker.
  await assertFails(updateDoc(doc(db('org'), 'trips/T/removedMembers/m2'), { rejoinAllowed: true }));
  await env.withSecurityRulesDisabled(async ctx => {
    const admin = ctx.firestore();
    await setDoc(doc(admin, 'trips/T/removedMembers/org'), {
      displayName: 'org', avatarBg: '#fff', removedAt: new Date(), by: 'm1',
    });
    await setDoc(doc(admin, 'trips/T/removedMembers/legacy'), {
      displayName: 'legacy', avatarBg: '#fff', removedAt: new Date(),
    });
  });
  await assertFails(updateDoc(doc(db('org'), 'trips/T/removedMembers/org'), { rejoinAllowed: true }));
  await assertFails(deleteDoc(doc(db('org'), 'trips/T/removedMembers/org')));
  await assertFails(updateDoc(doc(db('org'), 'trips/T/removedMembers/legacy'), { rejoinAllowed: true }));
  // Invalid payloads are denied.
  const ref = doc(db('org'), 'trips/T/removedMembers/gone');
  for (const patch of [
    { rejoinAllowed: false },
    { rejoinAllowed: 'true' },
    { rejoinAllowed: 1 },
    { rejoinAllowed: true, extra: 1 },
    { rejoinAllowed: true, by: 'gone' },
    { displayName: 'renamed' },
    {},
  ]) {
    await assertFails(updateDoc(ref, patch));
  }
  await assertSucceeds(updateDoc(ref, { rejoinAllowed: true }));
  // Cannot re-flag (no-op) or unset the flag once set.
  await assertFails(updateDoc(ref, { rejoinAllowed: true }));
  await assertFails(updateDoc(ref, { rejoinAllowed: false }));
});

test('rejoin: flagging is denied on locked/past/deleting trips, and deleting trips still block rejoin', async () => {
  for (const state of [{ status: 'locked' }, { endDate: '2020-01-02' }]) {
    await seed(state);
    await assertFails(updateDoc(doc(db('org'), 'trips/T/removedMembers/gone'), { rejoinAllowed: true }));
    await assertFails(deleteDoc(doc(db('org'), 'trips/T/removedMembers/gone')));
    await env.withSecurityRulesDisabled(ctx =>
      updateDoc(doc(ctx.firestore(), 'trips/T/removedMembers/gone'), { rejoinAllowed: true }));
    const s = db('gone');
    const b = writeBatch(s);
    b.delete(doc(s, 'trips/T/removedMembers/gone'));
    b.set(doc(s, 'trips/T/members/gone'), {
      displayName: 'gone', role: 'friend', avatarBg: '#fff', joinedAt: ts(), inviteToken: 'tok',
    });
    await assertFails(b.commit());
  }
  await seed({ deleting: true });
  await assertFails(updateDoc(doc(db('org'), 'trips/T/removedMembers/gone'), { rejoinAllowed: true }));
  // Cleanup deletion stays allowed for the organizer during trip deletion, while rejoining remains blocked.
  await assertSucceeds(deleteDoc(doc(db('org'), 'trips/T/removedMembers/gone')));
  await env.withSecurityRulesDisabled(async ctx => {
    const admin = ctx.firestore();
    await setDoc(doc(admin, 'trips/T/removedMembers/flaggedGone'), {
      displayName: 'flaggedGone', avatarBg: '#fff', removedAt: new Date(), by: 'org', rejoinAllowed: true,
    });
    await setDoc(doc(admin, 'trips/T/removedMembers/selfGone'), {
      displayName: 'selfGone', avatarBg: '#fff', removedAt: new Date(), by: 'selfGone',
    });
  });
  for (const uid of ['flaggedGone', 'selfGone']) {
    const u = db(uid);
    const b = writeBatch(u);
    b.delete(doc(u, `trips/T/removedMembers/${uid}`));
    b.set(doc(u, `trips/T/members/${uid}`), {
      displayName: uid, role: 'friend', avatarBg: '#fff', joinedAt: ts(), inviteToken: 'tok',
    });
    await assertFails(b.commit());
  }
});

test('removal: a marker with a forged by cannot be created by a non-organizer or for someone else', async () => {
  await seed();
  const s = db('m1');
  const b1 = writeBatch(s);
  b1.delete(doc(s, 'trips/T/members/m2'));
  b1.set(doc(s, 'trips/T/removedMembers/m2'), { displayName: 'm2', avatarBg: '#fff', removedAt: ts(), by: 'org' });
  await assertFails(b1.commit());
  const b2 = writeBatch(s);
  b2.delete(doc(s, 'trips/T/members/m2'));
  b2.set(doc(s, 'trips/T/removedMembers/m2'), { displayName: 'm2', avatarBg: '#fff', removedAt: ts(), by: 'm2' });
  await assertFails(b2.commit());
  await assertFails(setDoc(doc(s, 'trips/T/removedMembers/m2'), {
    displayName: 'm2', avatarBg: '#fff', removedAt: ts(), by: 'org',
  }));
  const b3 = writeBatch(s);
  b3.delete(doc(s, 'trips/T/members/m1'));
  b3.set(doc(s, 'trips/T/removedMembers/m1'), { displayName: 'm1', avatarBg: '#fff', removedAt: ts(), by: 'org' });
  await assertFails(b3.commit());
  await assertFails(setDoc(doc(db('out'), 'trips/T/removedMembers/m2'), {
    displayName: 'm2', avatarBg: '#fff', removedAt: ts(), by: 'm2',
  }));
  const o = db('org');
  const b4 = writeBatch(o);
  b4.delete(doc(o, 'trips/T/members/m2'));
  b4.set(doc(o, 'trips/T/removedMembers/m2'), { displayName: 'm2', avatarBg: '#fff', removedAt: ts(), by: 'm2' });
  await assertFails(b4.commit());
});

test('rejoin: blocking a removed person does not affect a brand new person joining with the same invite', async () => {
  await seed();
  const blocked = db('gone');
  const bad = writeBatch(blocked);
  bad.delete(doc(blocked, 'trips/T/removedMembers/gone'));
  bad.set(doc(blocked, 'trips/T/members/gone'), {
    displayName: 'gone', role: 'friend', avatarBg: '#fff', joinedAt: ts(), inviteToken: 'tok',
  });
  await assertFails(bad.commit());

  const fresh = db('out');
  const ok = writeBatch(fresh);
  ok.set(doc(fresh, 'trips/T/members/out'), {
    displayName: 'out', role: 'friend', avatarBg: '#fff', joinedAt: ts(), inviteToken: 'tok',
  });
  ok.set(doc(fresh, 'users/out/trips/T'), { tripId: 'T', role: 'friend', joinedAt: ts() });
  await assertSucceeds(ok.commit());
  await assertSucceeds(getDoc(doc(fresh, 'trips/T')));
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

// ---------- added companions ----------
async function seedCompanions(state) {
  await seed(state);
  await env.withSecurityRulesDisabled(async ctx => {
    const s = ctx.firestore();
    const b = writeBatch(s);
    // V is in history. m2 belongs only to T, out only to V, and gone left T.
    for (const [id, roster] of [['V', ['org', 'm1', 'c1', 'c2', 'out', 'gone']], ['W', ['other', 'stranger']]]) {
      b.set(doc(s, 'trips/' + id), { organizerUid: roster[0], status: 'locked', endDate: '2020-01-02' });
      for (const uid of roster) {
        b.set(doc(s, `trips/${id}/members/${uid}`), {
          displayName: uid, avatarBg: '#abc', role: uid === roster[0] ? 'organizer' : 'friend',
        });
      }
    }
    b.set(doc(s, 'trips/V/items/stop'), item('org'));
    await b.commit();
  });
}

const companion = (addedBy = 'm1', uid = 'c1', viaTripId = 'V') => ({
  displayName: uid, avatarBg: '#abc', role: 'friend', joinedAt: ts(), addedBy, viaTripId,
});
const pointer = (tripId = 'T') => ({ tripId, role: 'friend', joinedAt: ts() });

function addBatch(s, addedBy = 'm1', uid = 'c1', entry = pointer()) {
  const b = writeBatch(s);
  b.set(doc(s, 'trips/T/members/' + uid), companion(addedBy, uid));
  b.set(doc(s, 'users/' + uid + '/trips/T'), entry);
  return b;
}

test('companions: a member adds a friend who can read, leave and refuse another addition', async () => {
  await seedCompanions();
  await assertSucceeds(addBatch(db('m1')).commit());
  const s = db('c1');
  await assertSucceeds(getDoc(doc(s, 'trips/T')));
  await assertSucceeds(getDocs(collection(s, 'trips/T/members')));
  await assertSucceeds(getDocs(collection(s, 'trips/T/items')));
  const b = writeBatch(s);
  b.delete(doc(s, 'trips/T/members/c1'));
  b.set(doc(s, 'trips/T/removedMembers/c1'), { displayName: 'c1', avatarBg: '#abc', removedAt: ts(), by: 'c1' });
  await assertSucceeds(b.commit());
  await assertSucceeds(deleteDoc(doc(s, 'users/c1/trips/T')));
  await assertFails(getDoc(doc(s, 'trips/T')));
  await assertFails(addBatch(db('m1')).commit());
});

test('companions: organizer can add a friend, and an existing member cannot be added again', async () => {
  await seedCompanions();
  await assertSucceeds(addBatch(db('org'), 'org').commit());
  await assertFails(setDoc(doc(db('m1'), 'trips/T/members/c1'), companion()));
});

test('companions: two friends in separate batches get their own trip entries', async () => {
  await seedCompanions();
  const s = db('m1');
  for (const uid of ['c1', 'c2']) {
    await assertSucceeds(addBatch(s, 'm1', uid).commit());
    const snap = await assertSucceeds(getDoc(doc(db(uid), 'users/' + uid + '/trips/T')));
    if (!snap.exists() || snap.data().tripId !== 'T') throw new Error('missing companion pointer');
  }
});

test('companions: both people must belong to the named trip', async () => {
  await seedCompanions();
  const s = db('m1');
  await assertFails(setDoc(doc(s, 'trips/T/members/stranger'), companion('m1', 'stranger', 'W')));
  await assertFails(setDoc(doc(s, 'trips/T/members/stranger'), companion('m1', 'stranger', 'V')));
  await assertFails(setDoc(doc(db('m2'), 'trips/T/members/c1'), companion('m2')));
  await env.withSecurityRulesDisabled(async ctx => {
    const admin = ctx.firestore();
    await deleteDoc(doc(admin, 'trips/V/members/c1'));
    await setDoc(doc(admin, 'trips/V/removedMembers/c1'), {
      displayName: 'c1', avatarBg: '#abc', removedAt: new Date(), by: 'org',
    });
  });
  await assertFails(setDoc(doc(s, 'trips/T/members/c1'), companion()));
});

test('companions: a different, valid trip ID is required and deletion blocks its use', async () => {
  await seedCompanions();
  const ref = doc(db('m1'), 'trips/T/members/c1');
  for (const via of ['T', 42, '', 'V/members/c1']) {
    await assertFails(setDoc(ref, companion('m1', 'c1', via)));
  }
  await assertSucceeds(updateDoc(doc(db('org'), 'trips/V'), { deleting: true }));
  await assertFails(setDoc(ref, companion()));
});

test('companions: outsiders, former members and self-joins without an invite are denied', async () => {
  await seedCompanions();
  for (const uid of ['out', 'gone']) {
    await assertFails(setDoc(doc(db(uid), 'trips/T/members/c1'), companion(uid)));
  }
  await assertFails(setDoc(doc(db('c1'), 'trips/T/members/c1'), companion('c1')));
  await assertFails(setDoc(doc(db(null), 'trips/T/members/c1'), companion()));
});

test('companions: removal blocks adding and blocks invite rejoin for a person removed by the organizer', async () => {
  await seedCompanions();
  await assertFails(addBatch(db('m1'), 'm1', 'gone').commit());
  const s = db('gone');
  const b = writeBatch(s);
  b.delete(doc(s, 'trips/T/removedMembers/gone'));
  b.set(doc(s, 'trips/T/members/gone'), {
    displayName: 'gone', avatarBg: '#5A7D66', role: 'friend', joinedAt: ts(), inviteToken: 'tok',
  });
  b.set(doc(s, 'users/gone/trips/T'), pointer());
  await assertFails(b.commit());
  await assertFails(getDoc(doc(s, 'trips/T')));
});

test('companions: another member cannot add a flagged person while the marker exists', async () => {
  await seedCompanions();
  await assertSucceeds(updateDoc(doc(db('org'), 'trips/T/removedMembers/gone'), { rejoinAllowed: true }));
  await assertFails(addBatch(db('m1'), 'm1', 'gone').commit());
  await assertFails(setDoc(doc(db('m1'), 'trips/T/members/gone'), companion('m1', 'gone')));
  await assertFails(addBatch(db('org'), 'org', 'gone').commit());
  const m = db('m1');
  const forced = addBatch(m, 'm1', 'gone');
  forced.delete(doc(m, 'trips/T/removedMembers/gone'));
  await assertFails(forced.commit());
  // Only the flagged person's own invite rejoin batch succeeds.
  const s = db('gone');
  const b = writeBatch(s);
  b.delete(doc(s, 'trips/T/removedMembers/gone'));
  b.set(doc(s, 'trips/T/members/gone'), {
    displayName: 'gone', avatarBg: '#5A7D66', role: 'friend', joinedAt: ts(), inviteToken: 'tok',
  });
  b.set(doc(s, 'users/gone/trips/T'), pointer());
  await assertSucceeds(b.commit());
  await assertSucceeds(getDoc(doc(s, 'trips/T')));
});

test('companions: locked, past and deleting trips refuse additions even by the organizer', async () => {
  for (const state of [{ status: 'locked' }, { endDate: '2020-01-02' }, { deleting: true }]) {
    await seedCompanions(state);
    await assertFails(addBatch(db('org'), 'org').commit());
  }
});

test('companions: require all six fields, correct attribution, server time and matching profile', async () => {
  await seedCompanions();
  const ref = doc(db('m1'), 'trips/T/members/c1');
  for (const patch of [
    { addedBy: 'org' }, { role: 'organizer' }, { extra: true }, { joinedAt: new Date(0) },
    { displayName: 'someone' }, { avatarBg: '#def' },
  ]) await assertFails(setDoc(ref, { ...companion(), ...patch }));
  for (const key of Object.keys(companion())) {
    const data = companion();
    delete data[key];
    await assertFails(setDoc(ref, data));
  }
});

test('companions: even matching profile values must be strings', async () => {
  await seedCompanions();
  for (const patch of [{ displayName: 42 }, { avatarBg: false }]) {
    await env.withSecurityRulesDisabled(ctx => updateDoc(doc(ctx.firestore(), 'trips/V/members/c1'), {
      displayName: 'c1', avatarBg: '#abc', ...patch,
    }));
    await assertFails(setDoc(doc(db('m1'), 'trips/T/members/c1'), { ...companion(), ...patch }));
  }
});

test('companions: membership alone is allowed, a pointer alone or added later is denied', async () => {
  await seedCompanions();
  const s = db('m1');
  const ref = doc(s, 'users/c1/trips/T');
  await assertFails(setDoc(ref, pointer()));
  await assertSucceeds(setDoc(doc(s, 'trips/T/members/c1'), companion()));
  await assertFails(setDoc(ref, pointer()));
  await assertFails(setDoc(doc(db('org'), ref.path), pointer()));
});

test('companions: pointer must match the trip, friend role, server time and exact fields', async () => {
  await seedCompanions();
  const s = db('m1');
  for (const patch of [
    { tripId: 'W' }, { role: 'organizer' }, { extra: true }, { joinedAt: new Date(0) },
  ]) await assertFails(addBatch(s, 'm1', 'c1', { ...pointer(), ...patch }).commit());
  for (const key of Object.keys(pointer())) {
    const entry = pointer();
    delete entry[key];
    await assertFails(addBatch(s, 'm1', 'c1', entry).commit());
  }
  await assertSucceeds(addBatch(s).commit());
});

test('companions: a valid addition cannot include a pointer for another trip or person', async () => {
  await seedCompanions();
  const s = db('m1');
  const wrongTrip = addBatch(s);
  wrongTrip.set(doc(s, 'users/c1/trips/W'), pointer('W'));
  await assertFails(wrongTrip.commit());
  const wrongUser = addBatch(s);
  wrongUser.set(doc(s, 'users/c2/trips/T'), pointer());
  await assertFails(wrongUser.commit());
  await assertSucceeds(addBatch(s).commit());
});

test('companions: an existing pointer blocks the batch even when membership is missing', async () => {
  await seedCompanions();
  const owner = doc(db('c1'), 'users/c1/trips/T');
  await assertSucceeds(setDoc(owner, pointer()));
  await assertFails(addBatch(db('m1')).commit());
  await assertFails(getDoc(doc(db('c1'), 'trips/T')));
  await assertSucceeds(deleteDoc(owner));
  await assertSucceeds(addBatch(db('m1')).commit());
});

test('companions: only the owner can read, list, overwrite, edit or delete existing pointers', async () => {
  await seedCompanions();
  const s = db('m1');
  const owner = db('c1');
  await assertSucceeds(setDoc(doc(owner, 'users/c1/trips/V'), pointer('V')));
  await assertSucceeds(addBatch(s).commit());
  await assertFails(getDocs(collection(s, 'users/c1/trips')));
  await assertSucceeds(getDocs(collection(owner, 'users/c1/trips')));
  for (const id of ['T', 'V']) {
    const ref = doc(s, 'users/c1/trips/' + id);
    await assertFails(getDoc(ref));
    await assertFails(setDoc(ref, pointer(id)));
    await assertFails(updateDoc(ref, { role: 'organizer' }));
    await assertFails(deleteDoc(ref));
    const own = doc(owner, ref.path);
    await assertSucceeds(getDoc(own));
    await assertSucceeds(setDoc(own, pointer(id)));
    await assertSucceeds(updateDoc(own, { note: 'mine' }));
    await assertSucceeds(deleteDoc(own));
  }
});

test('companions: viaTripId grants no access to V and does not change public share permissions', async () => {
  await seedCompanions();
  const s = db('m2');
  await assertSucceeds(setDoc(doc(db('org'), 'publicShares/V'), share({ title: 'V' })));
  // Published shares are already readable by ID, even signed out.
  await assertSucceeds(getDoc(doc(db(null), 'publicShares/V')));
  await assertSucceeds(getDoc(doc(s, 'publicShares/V')));
  await assertSucceeds(addBatch(db('m1')).commit());
  const member = await assertSucceeds(getDoc(doc(s, 'trips/T/members/c1')));
  if (member.data().viaTripId !== 'V') throw new Error('missing source trip');
  await assertFails(getDoc(doc(s, 'trips/V')));
  await assertFails(getDoc(doc(s, 'trips/V/members/c1')));
  await assertFails(getDocs(collection(s, 'trips/V/members')));
  await assertFails(getDoc(doc(s, 'trips/V/items/stop')));
  await assertFails(getDocs(collection(s, 'trips/V/items')));
  await assertSucceeds(getDoc(doc(s, 'publicShares/V')));
  await assertFails(getDocs(collection(s, 'publicShares')));
  await assertFails(setDoc(doc(s, 'publicShares/V'), share()));
  await assertFails(deleteDoc(doc(s, 'publicShares/V')));
});

// ---------- standalone costs ----------
const cost = (addedBy, extra = {}) => ({
  name: 'Lunch', amountMinor: 1250, currency: 'MYR', day: 3, addedBy, createdAt: ts(), ...extra,
});

async function seedCosts(state) {
  await seed(state);
  await env.withSecurityRulesDisabled(async ctx => {
    const s = ctx.firestore();
    await setDoc(doc(s, 'trips/T/costs/byM1'), cost('m1'));
    await setDoc(doc(s, 'trips/T/costs/byGone'), cost('gone'));
  });
}

test('costs: members create before and during the trip, read each other’s costs and manage their own', async () => {
  await seed();
  const s = db('m1');
  const ref = doc(s, 'trips/T/costs/lunch');
  await assertSucceeds(setDoc(doc(s, 'trips/T/costs/pre'), cost('m1', { name: 'X', day: 0, amountMinor: 0 })));
  await assertSucceeds(setDoc(ref, cost('m1')));
  await assertSucceeds(getDoc(doc(db('m2'), ref.path)));
  await assertSucceeds(getDocs(collection(db('org'), 'trips/T/costs')));
  await assertSucceeds(updateDoc(ref, { name: 'x'.repeat(40), amountMinor: 999999999999, currency: 'JPY', day: 31 }));
  await assertSucceeds(deleteDoc(ref));
});

test('costs: signed-out users, outsiders and departed members cannot read or write', async () => {
  await seedCosts();
  for (const uid of [null, 'out', 'gone']) {
    const s = db(uid);
    const ref = doc(s, 'trips/T/costs/byGone');
    await assertFails(getDoc(ref));
    await assertFails(getDocs(collection(s, 'trips/T/costs')));
    await assertFails(setDoc(doc(s, 'trips/T/costs/new'), cost(uid ?? 'm1')));
    await assertFails(updateDoc(ref, { day: 1 }));
    await assertFails(deleteDoc(ref));
  }
});

test('costs: require the caller’s UID and server time on create and keep both fixed', async () => {
  await seed();
  const ref = doc(db('m1'), 'trips/T/costs/new');
  await assertFails(setDoc(ref, cost('m2')));
  await assertFails(setDoc(ref, cost('m1', { createdAt: new Date(0) })));
  await assertSucceeds(setDoc(ref, cost('m1')));
  await assertFails(updateDoc(ref, { addedBy: 'org' }));
  await assertFails(updateDoc(ref, { createdAt: new Date(0) }));
});

test('costs: validate all six fields on both create and update', async () => {
  await seedCosts();
  const s = db('m1');
  const fresh = doc(s, 'trips/T/costs/new');
  const existing = doc(s, 'trips/T/costs/byM1');
  for (const patch of [
    { extra: true }, { name: '' }, { name: 'x'.repeat(41) }, { name: 42 },
    { amountMinor: 1.5 }, { amountMinor: -1 }, { amountMinor: 1000000000000 }, { amountMinor: '100' },
    { currency: 'myr' }, { currency: 'MY' }, { currency: 'MYRR' }, { currency: 'US1' }, { currency: 123 },
    { day: -1 }, { day: 32 }, { day: 1.5 }, { day: '3' },
  ]) {
    await assertFails(setDoc(fresh, cost('m1', patch)));
    await assertFails(updateDoc(existing, patch));
  }
  const saved = (await assertSucceeds(getDoc(existing))).data();
  for (const key of Object.keys(saved)) {
    const create = cost('m1');
    const replace = { ...saved };
    delete create[key];
    delete replace[key];
    await assertFails(setDoc(fresh, create));
    await assertFails(setDoc(existing, replace));
  }
});

test('costs: shortening a trip requires a valid day even when editing only the name', async () => {
  await seedCosts();
  await assertSucceeds(updateDoc(doc(db('org'), 'trips/T'), { daysCount: 2 }));
  const ref = doc(db('m1'), 'trips/T/costs/byM1');
  await assertFails(updateDoc(ref, { name: 'Dinner' }));
  await assertSucceeds(updateDoc(ref, { day: 0 }));
});

test('costs: peers and the organizer cannot edit or delete a current member’s cost', async () => {
  await seedCosts();
  for (const uid of ['m2', 'org']) {
    const ref = doc(db(uid), 'trips/T/costs/byM1');
    await assertFails(updateDoc(ref, { name: 'Dinner' }));
    await assertFails(deleteDoc(ref));
  }
});

test('costs: only the organizer can manage a departed member’s cost', async () => {
  await seedCosts();
  const ref = doc(db('org'), 'trips/T/costs/byGone');
  const peer = doc(db('m2'), ref.path);
  await assertFails(updateDoc(peer, { amountMinor: 500 }));
  await assertFails(deleteDoc(peer));
  await assertFails(updateDoc(ref, { addedBy: 'org' }));
  await assertSucceeds(updateDoc(ref, { amountMinor: 500 }));
  await assertSucceeds(deleteDoc(ref));
});

test('costs: locked and past-return trips stay readable but refuse all writes', async () => {
  for (const state of [{ status: 'locked' }, { endDate: '2020-01-02' }]) {
    await seedCosts(state);
    for (const [uid, id] of [['m1', 'byM1'], ['org', 'byGone']]) {
      const s = db(uid);
      const ref = doc(s, 'trips/T/costs/' + id);
      await assertSucceeds(getDoc(ref));
      await assertFails(setDoc(doc(s, 'trips/T/costs/new'), cost(uid)));
      await assertFails(updateDoc(ref, { day: 1 }));
      await assertFails(deleteDoc(ref));
    }
  }
});

test('costs: during trip deletion only the organizer can read and clean up', async () => {
  await seedCosts({ deleting: true });
  const org = db('org');
  const member = db('m1');
  const own = doc(member, 'trips/T/costs/byM1');
  await assertFails(getDoc(own));
  await assertFails(setDoc(doc(member, 'trips/T/costs/new'), cost('m1')));
  await assertFails(updateDoc(own, { day: 1 }));
  await assertFails(deleteDoc(own));
  await assertSucceeds(getDocs(collection(org, 'trips/T/costs')));
  await assertFails(setDoc(doc(org, 'trips/T/costs/new'), cost('org')));
  await assertFails(updateDoc(doc(org, 'trips/T/costs/byGone'), { day: 1 }));
  await assertSucceeds(deleteDoc(doc(org, own.path)));
});

// ---------- anonymous (guest) users ----------
test('anonymous: guest creates and reads own trip, cannot read another trip, and can join by invite', async () => {
  await seed();
  const anon = uid => env.authenticatedContext(uid, { firebase: { sign_in_provider: 'anonymous' } }).firestore();

  const guest = anon('guest1');
  const create = writeBatch(guest);
  create.set(doc(guest, 'trips/G'), {
    title: 'Guest Trip', destination: 'X', startDate: '2099-01-01', endDate: '2099-01-02', daysCount: 2,
    status: 'active', organizerUid: 'guest1', inviteToken: 'gtok', createdAt: ts(),
  });
  create.set(doc(guest, 'trips/G/members/guest1'), {
    displayName: 'guest1', role: 'organizer', avatarBg: '#fff', joinedAt: ts(),
  });
  create.set(doc(guest, 'invites/gtok'), {
    tripId: 'G', tripTitle: 'Guest Trip', organizerName: 'guest1', createdAt: ts(),
  });
  create.set(doc(guest, 'users/guest1/trips/G'), {
    tripId: 'G', role: 'organizer', joinedAt: ts(),
  });
  await assertSucceeds(create.commit());
  await assertSucceeds(getDoc(doc(guest, 'trips/G')));

  await assertFails(getDoc(doc(guest, 'trips/T')));
  await assertFails(getDocs(collection(guest, 'trips/T/items')));

  const joiner = anon('guest2');
  await assertSucceeds(getDoc(doc(joiner, 'invites/tok')));
  const join = writeBatch(joiner);
  join.set(doc(joiner, 'trips/T/members/guest2'), {
    displayName: 'guest2', role: 'friend', avatarBg: '#fff', joinedAt: ts(), inviteToken: 'tok',
  });
  join.set(doc(joiner, 'users/guest2/trips/T'), {
    tripId: 'T', role: 'friend', joinedAt: ts(),
  });
  await assertSucceeds(join.commit());
  await assertSucceeds(getDoc(doc(joiner, 'trips/T')));
});
