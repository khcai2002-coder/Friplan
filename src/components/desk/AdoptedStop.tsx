import type { ItineraryItem, Trip } from '../../types/trip';
import { canChangeAdoptedStop } from '../../utils/polls';

export function AdoptedTag({ item }: { item: ItineraryItem }) {
  return (
    <span className="shrink-0 rounded-md bg-[#FAECE7] px-2 py-1 text-xs font-semibold text-terracotta-dark">
      {item.cancelled ? '已取消' : item.changed ? '已修改' : '已采纳'}
    </span>
  );
}

export function AdoptedActions({ trip, item, memberId, onEditItem, onCancelProposal }: {
  trip: Trip;
  item: ItineraryItem;
  memberId: string;
  onEditItem: (item: ItineraryItem) => void;
  onCancelProposal: (item: ItineraryItem) => void;
}) {
  if (!canChangeAdoptedStop(trip, item, memberId)) return null;
  return (
    <div className="flex gap-2 text-xs font-semibold">
      <button type="button" className="min-h-11 min-w-11 cursor-pointer" onClick={() => onEditItem(item)}>修改</button>
      <button type="button" className="min-h-11 text-terracotta-dark cursor-pointer" onClick={() => {
        if (window.confirm(`确定取消「${item.title}」？取消后将保留行程记录，但不再计入路线和预算。`)) onCancelProposal(item);
      }}>取消此提议</button>
    </div>
  );
}
