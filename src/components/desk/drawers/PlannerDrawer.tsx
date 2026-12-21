import { Plus } from 'lucide-react';
import { clampPlannerDay } from '../../../utils/desk';
import { dayPrimary, plannerRows } from '../../../utils/tripRules';
import type { DrawerProps } from '../DeskModuleDrawers';
import { usePlannerNavigation } from '../PlannerNavigation';
import { StopRow } from '../StopRow';

function dayLabel(startDate: string, day: number) {
  const date = new Date(startDate + 'T00:00:00Z');
  date.setUTCDate(date.getUTCDate() + day - 1);
  return Number.isNaN(date.getTime()) ? `DAY ${day}` : `DAY ${day} · ${date.getUTCMonth() + 1}月${date.getUTCDate()}日`;
}

export function PlannerDrawer(props: DrawerProps) {
  const { shell, trip, currentMember, mapDayFilter, availableDays, onChangeMapDayFilter,
    onOpenAddItem, onClose, onFocusMapItem } = props;
  const day = clampPlannerDay(mapDayFilter, availableDays.length);
  const { gestures, arrow } = usePlannerNavigation(day, availableDays.length, onChangeMapDayFilter);
  if (!shell) return null;

  const locked = trip.status === 'locked';
  const rows = plannerRows(trip, day);
  const primary = dayPrimary(rows);
  return shell.render(
    <div {...gestures} className={`${shell.originAnim} planner-notebook relative flex h-[90dvh] w-full min-w-0 max-w-lg touch-pan-y flex-col`}>
      <span aria-hidden className="mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-black/20" />
      <header className="flex shrink-0 items-center pl-3 pr-2 pt-2 pb-3 sm:px-4">
        {arrow(-1)}
        <h2 aria-live="polite" className="font-serif text-[clamp(1rem,5vw,1.5rem)] font-bold">{dayLabel(trip.startDate, day)}</h2>
        {arrow(1)}
        {shell.closeButton}
      </header>
      <ol key={day} className="planner-ruled-lines min-h-0 min-w-0 flex-1 touch-pan-y space-y-7 overflow-x-hidden overflow-y-auto overscroll-contain px-5 pt-2 pb-24 sm:px-7">
        {rows.length === 0 && (
          <li>
            <button type="button" disabled={locked} onClick={() => onOpenAddItem(day)}
              className="flex w-full items-center gap-4 border-b border-black/15 py-4 text-xl font-bold enabled:cursor-pointer">
              <time>--:--</time><span className="text-neutral-500">待添加</span>
            </button>
          </li>
        )}
        {rows.map(item => (
          <li key={('proposerId' in item ? 'poll:' : 'stop:') + item.id}>
            <StopRow {...props} item={item} memberId={currentMember.id} primary={item === primary}
              onFocus={() => { onFocusMapItem(item.id, day); onClose(); }} />
          </li>
        ))}
      </ol>
      {!locked && (
        <button type="button" aria-label="新增行程" onClick={() => onOpenAddItem(day)}
          className="absolute right-5 bottom-5 grid size-14 cursor-pointer place-items-center rounded-full bg-neutral-900 text-white shadow-lg hover:bg-neutral-700">
          <Plus size={30} strokeWidth={1.7} />
        </button>
      )}
    </div>
  );
}
