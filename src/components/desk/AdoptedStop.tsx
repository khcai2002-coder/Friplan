import { useT } from '../../i18n';
import type { ItineraryItem, Trip } from '../../types/trip';
import { canChangeAdoptedStop } from '../../utils/polls';

export function AdoptedTag({ item }: { item: ItineraryItem }) {
  const { t } = useT();
  return (
    <span className="shrink-0 rounded-md bg-[#FAECE7] px-2 py-1 text-xs font-semibold text-terracotta-dark">
      {t(item.changed ? 'vote.changed' : 'vote.adopted')}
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
  const { t } = useT();
  if (!canChangeAdoptedStop(trip, item, memberId)) return null;
  return (
    <div className="flex gap-2 text-xs font-semibold">
      <button type="button" className="min-h-11 min-w-11 cursor-pointer" onClick={() => onEditItem(item)}>{t('stop.modify')}</button>
      <button type="button" className="min-h-11 text-terracotta-dark cursor-pointer" onClick={() => {
        if (window.confirm(t('stop.confirmCancelProposal', { title: item.title }))) onCancelProposal(item);
      }}>{t('stop.cancelProposal')}</button>
    </div>
  );
}
