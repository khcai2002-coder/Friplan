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

  const locked = trip.isHistory || trip.deleting;
  const dayLabel = (day: number) => plannerDayLabel(trip.startDate, day).replace('·', '•');
  return shell.render(
    <div {...gestures} className={`${shell.originAnim} planner-notebook relative flex h-[90dvh] w-full min-w-0 max-w-lg touch-pan-y flex-col`}>
      <header className="flex min-h-16 shrink-0 items-center border-b border-[#49382c30] px-2">
        <div className="flex min-w-0 flex-1 items-center justify-center sm:pl-11">
          {arrow(-1)}
          <h2 aria-live="polite" className="text-center text-[clamp(1rem,5vw,1.5rem)] font-bold">
            {mapDayFilter === 'all' ? '全部 · ALL' : dayLabel(mapDayFilter)}
          </h2>
          {arrow(1)}
        </div>
        {shell.closeButton}
      </header>
      <div key={mapDayFilter} className="planner-page space-y-(--rule-step) touch-pan-y pb-[calc(3*var(--rule-step))]">
        {days.map(day => {
          const rows = plannerRows(trip, day);
          const primary = dayPrimary(rows);
          return (
            <section key={day}>
              {mapDayFilter === 'all' && (
                <h3 className="font-bold text-terracotta-dark">{dayLabel(day)}</h3>
              )}
              {!rows.length && (
                <button type="button" disabled={locked} onClick={() => onOpenAddItem(day)}
                  className="block w-full text-left opacity-60 enabled:cursor-pointer">
                  <span className="flex items-center gap-2">
                    <span className="planner-time"><AlarmClock size={20} />--:--</span>
                    <Image className="ml-auto" size={20} />
                    <Pencil className="mx-2" size={19} /><Trash2 className="mr-2" size={20} />
                  </span>
                  <span className="flex items-center gap-2"><MapPin size={20} />待添加</span>
                  <span className="flex items-center gap-2">
                    添加人：我<Avatar member={currentMember} />
                  </span>
                </button>
              )}
              <ol className="space-y-(--rule-step)">
                {rows.map(item => (
                  <li key={('proposerId' in item ? 'poll:' : 'stop:') + item.id} tabIndex={-1}
                    className="rounded-md outline-none"
                    data-jump-target={props.memoTarget?.id === item.id &&
                      props.memoTarget.kind === ('proposerId' in item ? 'poll' : 'pending') || undefined}>
                    <StopRow {...props} notebook item={item} memberId={currentMember.id} primary={item === primary}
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
          className="absolute right-5 bottom-5 grid size-14 cursor-pointer place-items-center rounded-full bg-espresso text-white shadow-lg hover:bg-espresso-muted">
          <Plus size={30} strokeWidth={1.7} />
        </button>
      )}
    </div>
  );
}
