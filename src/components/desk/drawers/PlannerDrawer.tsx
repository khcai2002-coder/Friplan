import { Plus } from 'lucide-react';
import { plannerDayLabel } from '../../../utils/desk';
import { dayPrimary, plannerRows } from '../../../utils/tripRules';
import type { DrawerProps } from '../DeskModuleDrawers';
import { usePlannerNavigation } from '../PlannerNavigation';
import { StopRow } from '../StopRow';

export function PlannerDrawer(props: DrawerProps) {
  const { shell, trip, currentMember, mapDayFilter, availableDays, onChangeMapDayFilter,
    onOpenAddItem, onClose, onFocusMapItem } = props;
  const { gestures, arrow, days } = usePlannerNavigation(mapDayFilter, availableDays, onChangeMapDayFilter);
  if (!shell) return null;

  const locked = trip.status === 'locked';
  return shell.render(
    <div {...gestures} className={`${shell.originAnim} planner-notebook relative flex h-[90dvh] w-full min-w-0 max-w-lg touch-pan-y flex-col`}>
      <span aria-hidden className="mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-black/20" />
      <header className="flex shrink-0 items-center pl-3 pr-2 pt-2 pb-3 sm:px-4">
        {arrow(-1)}
        <h2 aria-live="polite" className="font-serif text-[clamp(1rem,5vw,1.5rem)] font-bold">
          {mapDayFilter === 'all' ? '全部 · ALL' : plannerDayLabel(trip.startDate, mapDayFilter)}
        </h2>
        {arrow(1)}
        {shell.closeButton}
      </header>
      <div key={mapDayFilter} className="planner-ruled-lines min-h-0 min-w-0 flex-1 touch-pan-y overflow-x-hidden overflow-y-auto overscroll-contain px-5 pb-24 sm:px-7">
        {days.map(day => {
          const rows = plannerRows(trip, day);
          const primary = dayPrimary(rows);
          return (
            <section key={day}>
              {mapDayFilter === 'all' && (
                <h3 className="planner-line font-serif text-sm font-bold text-terracotta-dark">{plannerDayLabel(trip.startDate, day)}</h3>
              )}
              {!rows.length && (
                <button type="button" disabled={locked} onClick={() => onOpenAddItem(day)}
                  className="planner-line flex w-full items-center gap-4 text-xl font-bold enabled:cursor-pointer">
                  <time>--:--</time><span className="text-neutral-500">待添加</span>
                </button>
              )}
              <ol>
                {rows.map(item => (
                  <li key={('proposerId' in item ? 'poll:' : 'stop:') + item.id}>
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
