import { AlarmClock, Image, MapPin, Pencil, Plus, Trash2 } from 'lucide-react';
import { plannerDayLabel } from '../../../utils/desk';
import { dayPrimary, plannerRows } from '../../../utils/tripRules';
import type { DrawerProps } from '../DeskModuleDrawers';
import { usePlannerNavigation } from '../PlannerNavigation';
import { Avatar, StopRow } from '../StopRow';

export function PlannerDrawer(props: DrawerProps) {
  const { shell, trip, currentMember, mapDayFilter, availableDays, onChangeMapDayFilter,
    onOpenAddItem, onClose, onFocusMapItem } = props;
  const { gestures, arrow, days } = usePlannerNavigation(mapDayFilter, availableDays, onChangeMapDayFilter);
  if (!shell) return null;

  const locked = trip.status === 'locked';
  return shell.render(
    <div {...gestures} className={`${shell.originAnim} planner-notebook relative flex h-[90dvh] w-full min-w-0 max-w-lg touch-pan-y flex-col`}>
      <div className="flex shrink-0 px-2 pt-1">{shell.closeButton}</div>
      <header className="flex shrink-0 items-center justify-between border-b border-black/15 px-3 pb-2 sm:px-5">
        {arrow(-1)}
        <h2 aria-live="polite" className="text-center text-[clamp(1rem,5vw,1.5rem)] font-bold">
          {mapDayFilter === 'all' ? '全部 · ALL' : plannerDayLabel(trip.startDate, mapDayFilter)}
        </h2>
        {arrow(1)}
      </header>
      <div key={mapDayFilter} className="space-y-6 pt-3 min-h-0 min-w-0 flex-1 touch-pan-y overflow-x-hidden overflow-y-auto overscroll-contain px-5 pb-24 sm:px-7">
        {days.map(day => {
          const rows = plannerRows(trip, day);
          const primary = dayPrimary(rows);
          return (
            <section key={day}>
              {mapDayFilter === 'all' && (
                <h3 className="mb-1 font-serif text-sm font-bold text-terracotta-dark">{plannerDayLabel(trip.startDate, day)}</h3>
              )}
              {!rows.length && (
                <button type="button" disabled={locked} onClick={() => onOpenAddItem(day)}
                  className="block w-full text-left font-bold text-neutral-500 opacity-60 enabled:cursor-pointer">
                  <span className="flex h-11 items-center gap-2 text-[22px]">
                    <AlarmClock size={22} />--:--
                    <Pencil className="ml-auto" size={19} /><Trash2 className="mx-3" size={20} />
                  </span>
                  <span className="flex h-9 items-center gap-2 text-xl"><MapPin size={22} />待添加</span>
                  <span className="flex h-11 items-center gap-2 text-sm font-normal">
                    <Avatar member={currentMember} />添加人：我<Image className="ml-auto mr-2" size={20} />
                  </span>
                </button>
              )}
              <ol className="space-y-6">
                {rows.map(item => (
                  <li key={('proposerId' in item ? 'poll:' : 'stop:') + item.id} tabIndex={-1}
                    className="rounded-md outline-none"
                    data-jump-target={props.memoTarget?.id === item.id &&
                      props.memoTarget.kind === ('proposerId' in item ? 'poll' : 'pending') || undefined}>
                    <StopRow {...props} item={item} memberId={currentMember.id} primary={item === primary}
                      onFocus={() => { onFocusMapItem(item.id, day); onClose(); }} />
                  </li>
                ))}
              </ol>
            </section>
          );
        })}
      </div>
      {!locked && (
        <button type="button" aria-label="新增行程" onClick={() => onOpenAddItem()}
          className="absolute right-5 bottom-5 grid size-14 cursor-pointer place-items-center rounded-full bg-neutral-900 text-white shadow-lg hover:bg-neutral-700">
          <Plus size={30} strokeWidth={1.7} />
        </button>
      )}
    </div>
  );
}
