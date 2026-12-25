import assert from 'node:assert/strict';
import test from 'node:test';
import { itemDocToItem, itemFields } from '../firebase/itemData.ts';
import type { Member, MemoItem } from '../types/trip';
import { canTick, isMemoSubmitKey, memoProgress, ownerIds, pendingConfirmation, pendingTodos, pendingUnconfirmation, rememberPendingStops, toggleMemoForMember } from './todos.ts';

test('memo Enter submits except when confirming an IME candidate', () => {
  const enter = { key: 'Enter', keyCode: 13, isComposing: false };
  assert.equal(isMemoSubmitKey(enter), true);
  assert.equal(isMemoSubmitKey({ ...enter, key: 'Tab', keyCode: 9 }), false);
  assert.equal(isMemoSubmitKey({ ...enter, isComposing: true }), false);
  assert.equal(isMemoSubmitKey({ ...enter, keyCode: 229 }), false);
});

const members: Member[] = ['林', '木', '婷', '浩'].map(id => ({
  id, name: id, role: 'friend', avatarBg: '', mockEmail: '',
}));
const all: MemoItem = {
  id: 'a', scope: 'public', text: '订票', ownerMode: 'all', ownerIds: [], createdBy: '林',
};
const pair: MemoItem = { ...all, ownerMode: 'some', ownerIds: ['林', '木'] };

test('all starts at zero of four current members', () => {
  assert.equal(memoProgress(all, members).label, '0/4 人完成');
});

test('only owner ticks count and show avatars', () => {
  const memo = toggleMemoForMember({ ...pair, doneBy: ['婷'] }, '林', 'active');
  const progress = memoProgress(memo, members);
  assert.equal(progress.label, '1/2 人完成');
  assert.deepEqual(progress.doneMembers, [members[0]]);
  assert.equal(progress.complete, false);
});

test('unticking removes only my own tick', () => {
  const mine = toggleMemoForMember(pair, '林');
  assert.equal(memoProgress(toggleMemoForMember(mine, '林'), members).label, '0/2 人完成');
  const both = toggleMemoForMember(mine, '木');
  assert.equal(memoProgress(both, members).complete, true);
  assert.deepEqual(toggleMemoForMember(both, '林').doneBy, ['木']);
});

test('a non-owner cannot tick and locking blocks owners', () => {
  const single = { ...pair, ownerIds: ['林'] };
  assert.equal(canTick(single, '木', 'active'), false);
  assert.equal(toggleMemoForMember(single, '木'), single);
  assert.equal(toggleMemoForMember(single, '林', 'locked'), single);
});

test('even an owner cannot tick for another member', () => {
  assert.equal(toggleMemoForMember(pair, '林', 'active', '木'), pair);
});

test('joining increases only the all-mode denominator', () => {
  const before = members.slice(0, 3);
  assert.equal(memoProgress(all, before).label, '0/3 人完成');
  assert.equal(memoProgress(all, members).label, '0/4 人完成');
  assert.deepEqual(ownerIds(pair, before), ownerIds(pair, members));
});

const details = { day: 2, time: '09:00', location: '北港', pendingNote: '确认船期' };
const stop = { id: '1', title: '码头', addedBy: '木', createdBy: '林', confirmed: false, ...details };

test('the adder can confirm a pending stop once by ticking its memo', () => {
  const [todo] = pendingTodos([stop]);
  assert.equal(canTick(todo, '木', 'active'), true);
  const confirmed = pendingConfirmation(todo, [stop], '木', 'active');
  assert.ok(confirmed);
  assert.deepEqual(confirmed, { ...stop, confirmed: true, pendingNote: undefined, wasPending: true });
  assert.equal(pendingConfirmation(todo, [confirmed], '木', 'active'), undefined);
  assert.deepEqual(pendingTodos([confirmed])[0].doneBy, ['木']);
});

test('another member or a locked trip cannot confirm a pending stop', () => {
  const [todo] = pendingTodos([stop]);
  assert.equal(canTick(todo, '林', 'active'), false);
  assert.equal(pendingConfirmation(todo, [stop], '林', 'active'), undefined);
  assert.equal(pendingConfirmation(todo, [stop], '木', 'locked'), undefined);
  assert.equal(pendingConfirmation(todo, [{ ...stop, addedBy: '林' }], '木', 'active'), undefined);
});

test('memo and notebook saves produce the same confirmation for subscribed members', () => {
  const read = (pending: boolean) => itemDocToItem({ id: '1', data: () => ({ addedBy: 'owner', pending }) });
  const before = read(true);
  const [todo] = pendingTodos([before]);
  const edit = pendingConfirmation(todo, [before], 'owner', 'active');
  assert.ok(edit);
  const fields = itemFields(edit);
  assert.equal(fields.pending, false);
  assert.deepEqual(fields, itemFields({ ...before, confirmed: true }));
  const after = rememberPendingStops([before], [read(fields.pending)]);
  assert.deepEqual(pendingTodos(after)[0].doneBy, ['owner']);
  assert.deepEqual(pendingTodos(rememberPendingStops(after, [read(false)])), pendingTodos(after));
});

test('notebook confirmation marks the linked memo done and allows adder unticking', () => {
  const [todo] = pendingTodos([stop]);
  assert.deepEqual(todo, {
    id: 'pending-1', text: '确认「码头」', scope: 'public', derived: true, sourceItemId: '1',
    stopDetails: details,
    ownerMode: 'some', ownerIds: ['木'], createdBy: '木', doneBy: [],
  });
  assert.equal(toggleMemoForMember(todo, '木'), todo);
  const confirmed = { ...stop, confirmed: true };
  assert.deepEqual(pendingTodos([confirmed]), []);
  const [done] = pendingTodos([{ ...confirmed, wasPending: true }]);
  assert.deepEqual(done.doneBy, ['木']);
  assert.deepEqual(done.stopDetails, { ...details, pendingNote: undefined });
  assert.equal(memoProgress(done, members).label, '1/1 人完成');
  assert.equal(canTick(done, '木', 'active'), true);
  assert.deepEqual(pendingTodos([]), []);
});

test('adder can untick a confirmed pending memo and round-trip keeps wasPending', () => {
  const [todo] = pendingTodos([stop]);
  const confirmed = pendingConfirmation(todo, [stop], '木', 'active');
  assert.ok(confirmed);
  const [done] = pendingTodos([confirmed]);
  assert.equal(canTick(done, '木', 'active'), true);

  const unconfirmed = pendingUnconfirmation(done, [confirmed], '木', 'active');
  assert.ok(unconfirmed);
  assert.deepEqual(unconfirmed, { ...stop, confirmed: false, pendingNote: undefined, wasPending: true });
  assert.deepEqual(pendingTodos([unconfirmed])[0].doneBy, []);

  assert.equal(pendingUnconfirmation(done, [unconfirmed], '木', 'active'), undefined);
  const confirmedBase = { ...stop, confirmed: true, pendingNote: undefined, wasPending: true };
  assert.equal(pendingUnconfirmation(done, [{ ...confirmedBase, wasPending: false }], '木', 'active'), undefined);
  assert.equal(pendingUnconfirmation(done, [{ ...confirmedBase, cancelled: true }], '木', 'active'), undefined);
  assert.equal(pendingUnconfirmation(done, [{ ...confirmedBase, shelved: true }], '木', 'active'), undefined);

  const [reopened] = pendingTodos([unconfirmed]);
  const reconfirmed = pendingConfirmation(reopened, [unconfirmed], '木', 'active');
  assert.ok(reconfirmed);
  assert.deepEqual(reconfirmed, { ...stop, confirmed: true, pendingNote: undefined, wasPending: true });
  assert.deepEqual(pendingTodos([reconfirmed])[0].doneBy, ['木']);
});

test('another member or locked trip cannot tick or untick a derived pending memo', () => {
  const [todo] = pendingTodos([stop]);
  const confirmed = { ...stop, confirmed: true, pendingNote: undefined, wasPending: true };
  const [done] = pendingTodos([confirmed]);

  assert.equal(canTick(todo, '林', 'active'), false);
  assert.equal(canTick(done, '林', 'active'), false);
  assert.equal(canTick(todo, '木', 'locked'), false);
  assert.equal(canTick(done, '木', 'locked'), false);
  assert.equal(pendingUnconfirmation(done, [confirmed], '林', 'active'), undefined);
  assert.equal(pendingUnconfirmation(done, [confirmed], '木', 'locked'), undefined);
  assert.equal(pendingUnconfirmation(done, [{ ...confirmed, addedBy: '林' }], '木', 'active'), undefined);
});

test('memo and notebook unconfirmation produce the same stop state for subscribed members', () => {
  const read = (pending: boolean) => itemDocToItem({ id: '1', data: () => ({ addedBy: 'owner', pending }) });
  const before = read(true);
  const confirmed = rememberPendingStops([before], [read(false)]);
  const [done] = pendingTodos(confirmed);
  const edit = pendingUnconfirmation(done, confirmed, 'owner', 'active');
  assert.ok(edit);
  const fields = itemFields(edit);
  assert.equal(fields.pending, true);
  assert.deepEqual(fields, itemFields({ ...confirmed[0], confirmed: false }));
  const after = rememberPendingStops(confirmed, [read(fields.pending)]);
  assert.equal(after[0].confirmed, false);
  assert.equal(after[0].wasPending, true);
  assert.deepEqual(pendingTodos(after)[0].doneBy, []);
});
