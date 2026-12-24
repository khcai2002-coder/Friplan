import { AlarmClock, Image, MapPin, Pencil, Plus, Trash2 } from 'lucide-react';
import { useT } from '../../../i18n';
import { plannerDayLabel } from '../../../utils/desk';
import { canTickMemo, dayPrimary, editable, plannerRows, stopAdderLabel } from '../../../utils/tripRules';
import { plannerHint } from '../../../utils/gestureHints';
import type { DrawerProps } from '../DeskModuleDrawers';
import { usePlannerNavigation } from '../PlannerNavigation';
import { Avatar, StopRow } from '../StopRow';

function ShelfPage({ trip, shelf, onRestore }: DrawerProps) {
  const { t } = useT();
  const people = [...trip.members, ...trip.departed];
  return shelf.sections.map(({ heading, entries }) => (
    <details open key={heading}>
      <summary className="cursor-pointer font-bold text-terracotta-dark">{t('desk.shelfCount', { heading, count: entries.length })}</summary>
      <ul className="space-y-(--rule-step)">
        {entries.map(entry => {
          const member = people.find(person => person.id === entry.adderId);
          const name = stopAdderLabel({ addedBy: entry.adderId, createdBy: entry.adderName }, trip);
          return (
            <li key={entry.key} className="flex items-center gap-2">
              <div className="min-w-0 flex-1">
                <h3 className="flex gap-2">
                  <span className="min-w-0">{entry.title}</span>
                  <span className="ml-auto shrink-0 text-neutral-600">{t('planner.originalDay', { day: entry.originalDay })}</span>
                </h3>
                <p className="flex items-center gap-2">{t('stop.addedBy', { name })}<Avatar member={member} name={name} /></p>
              </div>
              {editable(trip) && (
                <button type="button" aria-label={t('planner.editEntry', { title: entry.title })} onClick={() => onRestore(entry)}
                  className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-full hover:bg-black/5">
                  <Pencil size={19} />
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </details>
  ));
}

export function PlannerDrawer(props: DrawerProps) {
  const { t } = useT();
  const { shell, trip, currentMember, mapDayFilter, availableDays, onChangeMapDayFilter,
    onOpenAddItem, onClose, onFocusMapItem } = props;
  const { gestures, arrow, days } = usePlannerNavigation(mapDayFilter, availableDays, onChangeMapDayFilter, props.shelf);
  if (!shell) return null;

  const locked = !editable(trip);
  const shelved = props.shelf.open;
  const pages = days.map(day => ({ day, rows: plannerRows(trip, day) }));
  const visible = pages.flatMap(page => page.rows);
  const canConfirm = !locked && visible.some(item => !('proposerId' in item) && !item.fromPollId &&
    item.confirmed === false && trip.memos.some(memo => memo.derived && memo.sourceItemId === item.id &&
      memo.createdBy === item.addedBy && canTickMemo(trip, memo, currentMember.id)));
  const canVote = !locked && trip.members.some(member => member.id === currentMember.id) &&
    visible.some(item => 'proposerId' in item && !item.votesPending);
  const hint = plannerHint(availableDays.length, canConfirm, canVote);
  const dayLabel = (day: number) => plannerDayLabel(trip.startDate, day).replace('·', '•');
  return shell.render(
    <div {...gestures} className={`${shell.originAnim} planner-notebook relative flex h-[90dvh] w-full min-w-0 max-w-lg touch-pan-y flex-col`}>
      <header className="flex min-h-16 shrink-0 items-center border-b border-[#49382c30] px-2">
        <div className="flex min-w-0 flex-1 items-center justify-center sm:pl-11">
          {arrow(-1)}
          <h2 aria-live="polite" className="text-center text-[clamp(1rem,5vw,1.5rem)] font-bold">
            {shelved ? t('desk.shelvedPlans') : mapDayFilter === 'all' ? t('planner.allDays') : dayLabel(mapDayFilter)}
          </h2>
          {arrow(1)}
        </div>
        {shell.closeButton}
      </header>
      <div key={shelved ? 'shelf' : mapDayFilter} className="planner-page space-y-(--rule-step) touch-pan-y pb-[calc(3*var(--rule-step))]">
        {shelved && <ShelfPage {...props} />}
        {pages.map(({ day, rows }) => {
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
                  <span className="flex items-center gap-2"><MapPin size={20} />{t('planner.pendingAdd')}</span>
                  <span className="flex items-center gap-2">
                    {t('planner.addedByMe')}<Avatar member={currentMember} />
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
      <footer className="relative shrink-0">
        {!locked && !shelved && (
          <button type="button" aria-label={t('planner.addStop')} onClick={() => onOpenAddItem()}
            className="absolute right-5 bottom-full mb-3 grid size-14 cursor-pointer place-items-center rounded-full bg-espresso text-white shadow-lg hover:bg-espresso-muted">
            <Plus size={30} strokeWidth={1.7} />
          </button>
        )}
        {hint && <p className="desk-gesture-hint">{hint}</p>}
      </footer>
    </div>
  );
}
