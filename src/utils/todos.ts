import type { ItineraryItem, Member, MemoItem, TripStatus } from '../types/trip';

export function ownerIds(memo: MemoItem, members: Member[]): string[] {
  if (memo.scope === 'private') return memo.ownerId ? [memo.ownerId] : [];
  return memo.ownerMode === 'some' ? [...new Set(memo.ownerIds)] : members.map(m => m.id);
}

// The caller supplies the current trip member. All-mode membership is dynamic.
export function canTick(memo: MemoItem, memberId: string, status: TripStatus): boolean {
  if (status !== 'active' || memo.derived) return false;
  if (memo.scope === 'private') return memo.ownerId === memberId;
  return memo.ownerMode !== 'some' || !!memo.ownerIds?.includes(memberId);
}

export function isMemoTickedByMember(memo: MemoItem, memberId: string): boolean {
  return memo.scope === 'private' ? !!memo.completed : !!memo.doneBy?.includes(memberId);
}

export function toggleMemoForMember(
  memo: MemoItem, memberId: string, status: TripStatus = 'active', tickId = memberId
): MemoItem {
  if (tickId !== memberId || !canTick(memo, memberId, status)) return memo;
  if (memo.scope === 'private') return { ...memo, completed: !memo.completed };
  const ticks = memo.doneBy ?? [];
  return {
    ...memo,
    doneBy: ticks.includes(memberId) ? ticks.filter(id => id !== memberId) : [...ticks, memberId],
  };
}

export function formatPublicMemoProgress(done: number, total: number): string {
  return `${done}/${total} 人完成`;
}

export function memoProgress(memo: MemoItem, members: Member[]) {
  const owners = ownerIds(memo, members);
  const done = owners.filter(id => memo.doneBy?.includes(id));
  return {
    doneMembers: members.filter(m => done.includes(m.id)),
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

type Stop = Pick<ItineraryItem, 'id' | 'title' | 'confirmed' | 'wasPending' | 'addedBy' | 'createdBy'
  | 'pendingNote' | 'day' | 'time' | 'location' | 'cancelled'>;

export function pendingTodos(items: Stop[], members: Member[] = []): MemoItem[] {
  return items.filter(item => !item.cancelled && (item.confirmed === false || item.wasPending)).map(item => {
    // Older demo stops stored the adder's display name.
    const creator = item.addedBy ?? members.find(m => m.name === item.createdBy)?.id ?? item.createdBy;
    return {
      id: `pending-${item.id}`, text: `确认「${item.title}」`, scope: 'public',
      ownerMode: 'some', ownerIds: [creator], createdBy: creator,
      derived: true, sourceItemId: item.id, doneBy: item.confirmed === false ? [] : [creator],
      stopDetails: {
        day: item.day, time: item.time, location: item.location,
        pendingNote: item.confirmed === false ? item.pendingNote : undefined,
      },
    };
  });
}
