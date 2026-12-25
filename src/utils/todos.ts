import { tr } from '../i18n/translate.ts';
import { isShelved } from './shelf.ts';
import type { ItineraryItem, Member, MemoItem, PollProposal, Trip, TripStatus } from '../types/trip';

export function ownerIds(memo: MemoItem, members: Member[]): string[] {
  if (memo.scope === 'private') return memo.ownerId ? [memo.ownerId] : [];
  return memo.ownerMode === 'some' ? [...new Set(memo.ownerIds)] : members.map(m => m.id);
}

export function canReadMemo(memo: MemoItem, uid: string): boolean {
  return memo.scope === 'public' ||
    (memo.ownerId === uid && (memo.createdBy === undefined || memo.createdBy === uid));
}

// The caller supplies the current trip member. All-mode membership is dynamic.
export function canTick(memo: MemoItem, memberId: string, status: TripStatus): boolean {
  if (status !== 'active') return false;
  if (memo.derived) return !!memo.sourceItemId && memo.createdBy === memberId;
  if (memo.scope === 'private') return memo.ownerId === memberId;
  return memo.ownerMode !== 'some' || !!memo.ownerIds?.includes(memberId);
}

export function isMemoTickedByMember(memo: MemoItem, memberId: string): boolean {
  return memo.scope === 'private' ? !!memo.completed : !!memo.doneBy?.includes(memberId);
}

export function toggleMemoForMember(
  memo: MemoItem, memberId: string, status: TripStatus = 'active', tickId = memberId
): MemoItem {
  // Derived rows only change through their linked stop.
  if (memo.derived || tickId !== memberId || !canTick(memo, memberId, status)) return memo;
  if (memo.scope === 'private') return { ...memo, completed: !memo.completed };
  const ticks = memo.doneBy ?? [];
  return {
    ...memo,
    doneBy: ticks.includes(memberId) ? ticks.filter(id => id !== memberId) : [...ticks, memberId],
  };
}

export function formatPublicMemoProgress(done: number, total: number): string {
  return tr('memo.doneProgress', { done, total });
}

export function memoProgress(memo: MemoItem, members: Member[]) {
  const owners = ownerIds(memo, members);
  const done = owners.filter(id => memo.doneBy?.includes(id));
  return {
    doneMembers: members.filter(m => done.includes(m.id)),
    count: done.length, total: owners.length,
    label: formatPublicMemoProgress(done.length, owners.length),
    complete: owners.length > 0 && done.length === owners.length,
  };
}

export function getPublicMemoDoneMembers(memo: MemoItem, members: Member[]) {
  return memoProgress(memo, members).doneMembers;
}

export function isPublicMemoFullyDone(memo: MemoItem, members: Member[]) {
  return memo.scope === 'private' ? !!memo.completed : memoProgress(memo, members).complete;
}

export function isMemoSubmitKey(event: Pick<KeyboardEvent, 'key' | 'isComposing' | 'keyCode'>) {
  return event.key === 'Enter' && !event.isComposing && event.keyCode !== 229;
}

export interface MemoRow {
  memo: MemoItem;
  poll?: PollProposal;
  checked: boolean;
  count: number;
  total: number;
  doneMembers: Member[];
  group: number;
}

// Pending stops, unvoted polls, just me, shared with me, others, finished.
function memoGroup(memo: MemoItem, uid: string, checked: boolean, total: number) {
  if (checked) return 5;
  if (memo.derived) return 0;
  if (memo.ownerMode !== 'some') return 3;
  if (!memo.ownerIds?.includes(uid)) return 4;
  return total === 1 ? 2 : 3;
}

export function orderedMemoRows(trip: Pick<Trip, 'memos' | 'members' | 'polls'>, uid: string, scope: MemoItem['scope'] | 'both') {
  const { members } = trip;
  const rows = trip.memos.filter(m => (scope === 'both' || m.scope === scope) && canReadMemo(m, uid))
    .map(memo => {
      const progress = memoProgress(memo, members);
      const checked = isMemoTickedByMember(memo, uid) || progress.complete;
      return { memo, ...progress, checked, group: memoGroup(memo, uid, checked, progress.total) };
    });
  // Polls are read-only rows. Voting and discussion stay on the vote page.
  const polls = scope === 'private' ? [] : trip.polls.filter(p => p.status !== 'loading').map(poll => {
    const voters = [...poll.yesVoterIds, ...poll.noVoterIds];
    const checked = poll.status !== 'active' || voters.includes(uid);
    const memo: MemoItem = { id: 'poll-' + poll.id, scope: 'public', text: poll.title, createdAt: poll.createdAt, derived: true };
    return { memo, poll, checked, group: checked ? 5 : 1, count: voters.length, total: poll.memberCount,
      doneMembers: members.filter(m => voters.includes(m.id)) };
  });
  // Old demo entries have no timestamp. Preserve their input order on ties.
  const ordered: MemoRow[] = [...rows, ...polls];
  return ordered.sort((a, b) => a.group - b.group || (a.memo.createdAt ?? 0) - (b.memo.createdAt ?? 0));
}

type Stop = Pick<ItineraryItem, 'id' | 'title' | 'confirmed' | 'wasPending' | 'addedBy' | 'createdBy' | 'createdAt'
  | 'pendingNote' | 'day' | 'time' | 'location' | 'cancelled' | 'shelved'>;

// Firestore stores only the current flag. Preserve confirmations observed on this trip.
export function rememberPendingStops(previous: ItineraryItem[], items: ItineraryItem[]) {
  const pending = new Set(previous.filter(item => item.confirmed === false || item.wasPending).map(item => item.id));
  return items.map(item => pending.has(item.id) ? { ...item, wasPending: true } : item);
}

export function pendingConfirmation<T extends Stop>(memo: MemoItem, items: T[], uid: string, status: TripStatus) {
  if (!memo.derived || !canTick(memo, uid, status)) return;
  const stop = items.find(item => item.id === memo.sourceItemId);
  if (!stop || stop.addedBy !== uid || stop.cancelled || stop.shelved || stop.confirmed !== false) return;
  return { ...stop, confirmed: true, pendingNote: undefined, wasPending: true };
}

export function pendingUnconfirmation<T extends Stop>(memo: MemoItem, items: T[], uid: string, status: TripStatus) {
  if (!memo.derived || !canTick(memo, uid, status)) return;
  const stop = items.find(item => item.id === memo.sourceItemId);
  if (!stop || stop.addedBy !== uid || stop.cancelled || stop.shelved || stop.confirmed === false || !stop.wasPending) return;
  return { ...stop, confirmed: false, pendingNote: undefined, wasPending: true };
}

export function pendingTodos(items: Stop[], members: Member[] = [], daysCount?: number): MemoItem[] {
  return items.filter(item => !isShelved({ daysCount }, item) && (item.confirmed === false || item.wasPending)).map(item => {
    // Older demo stops stored the adder's display name.
    const creator = item.addedBy ?? members.find(m => m.name === item.createdBy)?.id ?? item.createdBy;
    return {
      id: `pending-${item.id}`, text: tr('memo.confirmStop', { title: item.title.replace(/（待确认）$/, '') }), scope: 'public',
      ...(item.createdAt !== undefined && { createdAt: item.createdAt }),
      ownerMode: 'some', ownerIds: [creator], createdBy: creator,
      derived: true, sourceItemId: item.id, doneBy: item.confirmed === false ? [] : [creator],
      stopDetails: {
        day: item.day, time: item.time, location: item.location,
        pendingNote: item.confirmed === false ? item.pendingNote : undefined,
      },
    };
  });
}
