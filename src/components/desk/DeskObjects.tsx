import { Fragment, useRef } from 'react';
import { Paperclip, Plane, Plus, Square, SquareCheck } from 'lucide-react';
import type { Member, MemoItem, Trip } from '../../types/trip';
import { bottomCards, plannerDayLabel } from '../../utils/desk';
import { usePlannerNavigation } from './PlannerNavigation';
import {
  countMyOpenTasks, formatCurrencyAmount, getReceiptPage, plannerRows, receiptLabel, taskBadgeText,
} from '../../utils/tripRules';
import { canTick, ownerIds, isMemoTickedByMember, orderedMemoRows } from '../../utils/todos';
import { formatBoardingPassDate, generateBarcodeBars, getTicketCountryMeta } from '../../utils/tripTicketMeta';
import type { DeskDrawerType } from './DeskModuleDrawers';

interface DeskObjectsProps {
  onToggleMemo: (memo: MemoItem) => void;
  trip: Trip;
  mapDayFilter: number | 'all';
  availableDays: number[];
  onChangeDay: (day: number | 'all') => void;
  currentMember: Member;
  desktop: boolean;
  hidden: boolean;
  activeDrawer: DeskDrawerType;
  onOpen: (drawer: NonNullable<DeskDrawerType>) => void;
}

const card = `desktop-desk-object absolute pointer-events-auto flex flex-col w-[46vw] lg:w-64 xl:w-68
  px-2 lg:px-3 pb-1 lg:pb-2 text-espresso text-xs lg:text-sm tabular-nums touch-pan-y select-none`;
const heading = 'desk-heading flex shrink-0 items-center justify-center gap-1 h-8 lg:h-11 border-b border-dashed border-espresso/30 font-serif font-bold text-sm lg:text-lg';
const scroll = 'min-h-0 overflow-x-hidden overflow-y-auto overscroll-contain [scrollbar-width:thin]';
const preview = `desk-preview flex-1 ${scroll}`;

function tripDetails({ trip, mapDayFilter, currentMember, onToggleMemo }: DeskObjectsProps) {
  const meta = getTicketCountryMeta(trip.destination);
  const memos = trip.memos.filter(m => m.scope === 'public');
  const mine = memos.filter(m => ownerIds(m, trip.members).includes(currentMember.id));
  const done = mine.filter(m => isMemoTickedByMember(m, currentMember.id)).length;
  const openTasks = countMyOpenTasks(trip, currentMember.id, trip.polls, memos);
  const rows = orderedMemoRows(trip, currentMember.id, 'public');
  const polls = trip.polls.filter(p => p.status === 'active').length;
  const { items, totals } = getReceiptPage(trip.items, mapDayFilter, trip.members.length);
  return {
    boarding: (
      <>
        <svg aria-hidden viewBox="0 0 16 60" preserveAspectRatio="none"
          className="absolute inset-y-2 right-1.5 h-[calc(100%-16px)] w-4 lg:w-8 border-l border-dashed border-espresso/40 pl-1 lg:pl-2">
          {generateBarcodeBars(trip.id, 60).map(bar => (
            <rect key={bar.x} x="0" y={bar.x} width="16" height={bar.width} fill="currentColor" />
          ))}
        </svg>
        <span className={`${scroll} mt-auto pt-1 font-semibold leading-5 lg:text-base lg:leading-7`}>
          <span className="block truncate">{meta.country}{meta.city && ` · ${meta.city}`}</span>
          <span className="lg:hidden">
            {formatBoardingPassDate(trip.startDate).monthDay} – {formatBoardingPassDate(trip.endDate).monthDay}
          </span>
          <span className="hidden lg:block text-xs">{trip.startDate} — {trip.endDate}</span>
        </span>
      </>
    ),
    memo: (
      <>
        <Paperclip aria-hidden className="absolute bottom-1 left-2 lg:bottom-auto lg:-top-2 size-5 lg:size-7 -rotate-45" />
        {openTasks > 0 && (
          <span className="absolute z-10 bottom-1 right-1 lg:bottom-auto lg:-top-2 lg:-right-1 min-w-5 rounded-full bg-red-700 px-1 text-xs leading-5 font-bold text-white">
            <span aria-hidden>{taskBadgeText(openTasks)}</span>
            <span className="sr-only">{openTasks} 件待办</span>
          </span>
        )}
        <span className="order-1 lg:order-none shrink-0 truncate leading-5">投票 {polls} · 我已完成 {done}/{mine.length}</span>
        <span className={`${preview} divide-y divide-espresso/15`}>
          {!rows.length && '暂无公开待办'}
          {rows.map(({ memo, doneMembers, count, total, checked }) => {
            const Box = checked ? SquareCheck : Square;
            return (
              <span key={memo.id} className="flex items-center gap-1" title={memo.text + ' · ' + count + '/' + total}>
                {memo.sourceItemId ? (
                  <button type="button" disabled={!canTick(memo, currentMember.id, trip.status)}
                    aria-pressed={checked} aria-label={`${checked ? '已确认' : '勾选'}：${memo.text}`}
                    onClick={event => { event.stopPropagation(); onToggleMemo(memo); }}
                    className="grid h-full w-6 shrink-0 place-items-center text-[#385334] enabled:cursor-pointer disabled:opacity-50">
                    <Box className="size-4" />
                  </button>
                ) : <Box aria-label={checked ? '已完成' : '未完成'} className="size-4 shrink-0 text-[#385334]" />}
                <span className={checked ? "truncate text-neutral-500 line-through" : "truncate"}>{memo.text}</span>
                <span className="ml-auto flex shrink-0 -space-x-1">
                  {doneMembers.slice(0, 3).map(member => (
                    <span key={member.id} title={member.name} aria-label={member.name} role="img"
                      className="grid size-4 lg:size-5 place-items-center rounded-full text-[10px] leading-none text-white"
                      style={{ backgroundColor: member.avatarBg }}>{Array.from(member.name)[0]}</span>
                  ))}
                </span>
                <span className="shrink-0 text-xs">{count}/{total}</span>
              </span>
            );
          })}
        </span>
      </>
    ),
    receipt: (
      <>
        <span aria-hidden className="receipt-jagged-top absolute inset-x-0 -top-1.5" />
        <span aria-hidden className="receipt-jagged-bottom absolute inset-x-0 -bottom-1.5" />
        <span key={mapDayFilter} className={`${preview} ${items.length ? '' : 'flex flex-col'}`}>
          {!items.length && <span className="block max-lg:mt-auto">暂无费用</span>}
          {items.map(item => (
            <span key={item.id} className="flex justify-between gap-1">
              <span className="truncate" title={receiptLabel(item)}>{receiptLabel(item)}</span>
              <span className="max-w-2/3 shrink-0 truncate">{formatCurrencyAmount(item.currency.trim(), item.costAmount)}</span>
            </span>
          ))}
        </span>
        {!!totals.length && (
          <span className={`${scroll} mt-auto max-h-[41px] shrink-0 border-t border-dashed border-espresso/40 leading-5`}>
            {totals.map(({ currency, total, perPerson }) => (
              <span key={currency}>
                <span className="flex justify-between font-bold">总计 <span className="truncate">{formatCurrencyAmount(currency, total)}</span></span>
                <span className="flex justify-between text-terracotta-dark">人均 <span className="truncate">{formatCurrencyAmount(currency, perPerson)}</span></span>
              </span>
            ))}
          </span>
        )}
      </>
    ),
  };
}

function PlannerCard({ trip, desktop, availableDays, mapDayFilter, activeDrawer, onChangeDay, onOpen }: DeskObjectsProps) {
  const all = mapDayFilter === 'all';
  const { gestures, arrow, days } = usePlannerNavigation(mapDayFilter, availableDays, onChangeDay);
  return (
    <div {...gestures} id="desk-card-planner"
      className={`${card} ${bottomCards.planner.position} ${bottomCards.planner.paper} max-lg:p-0 ${activeDrawer === 'planner' ? 'opacity-0' : ''}`}>
      <button type="button" aria-haspopup="dialog" onClick={() => onOpen('planner')}
        data-testid={desktop ? 'desk-object-planner' : 'mobile-edge-planner'}
        className="flex min-h-0 min-w-0 flex-1 flex-col cursor-pointer max-lg:pl-4 max-lg:pr-2 max-lg:pb-1">
        <span className={`${heading} lg:px-10`}>
          <span className="truncate">日程<span className="hidden lg:inline"> · {all ? '全部' : `Day ${mapDayFilter}`}</span></span>
        </span>
        <span key={mapDayFilter} className={`${preview} planner-ruled-lines text-left`}>
          {days.map(day => {
            const rows = plannerRows(trip, day);
            return (
              <Fragment key={day}>
                {all && <span className="block truncate font-bold text-terracotta-dark">{plannerDayLabel(trip.startDate, day)}</span>}
                {!rows.length && <span className="block">--:-- 待添加</span>}
                {rows.map(stop => (
                  <span key={('proposerId' in stop ? 'poll:' : 'stop:') + stop.id} title={stop.title}
                    className={`block truncate ${'cancelled' in stop && stop.cancelled ? 'line-through' : ''}`}>
                    <time>{stop.time || '--:--'}</time> {stop.title}
                  </span>
                ))}
              </Fragment>
            );
          })}
        </span>
      </button>
      <div className="hidden pointer-events-none absolute left-3 right-1 top-0.5 lg:flex justify-between [&>button]:pointer-events-auto">
        {arrow(-1, true)}{arrow(1, true)}
      </div>
    </div>
  );
}

export function DeskObjects(props: DeskObjectsProps | { desktop: boolean; onCreate: () => void }) {
  const { desktop } = props;
  const empty = 'onCreate' in props;
  const hidden = !empty && props.hidden;
  const scrolled = useRef(false);
  const details = empty ? {
    boarding: <span lang="en" className="mt-auto leading-7">Add trip</span>,
    memo: '暂无待办',
    receipt: '暂无预算',
  } : tripDetails(props);
  const scope = empty || props.mapDayFilter === 'all' ? '全部' : `Day ${props.mapDayFilter}`;
  const objects = [
    {
      id: 'boarding', label: empty ? '新增行程' : props.trip.title, icon: empty ? Plus : Plane,
      position: 'left-0 top-0 lg:left-6', paper: 'ticket-card rounded-xl pr-7 lg:pr-12',
    },
    {
      id: 'memo', label: '备忘录', icon: null,
      position: 'right-0 top-0 lg:right-6', paper: 'memo-sticky-paper memo-curled-corner rounded-sm',
    },
    { id: 'planner', label: '日程', icon: null, ...bottomCards.planner },
    { id: 'receipt', label: empty || !desktop ? '预算' : `预算 · ${scope}`, icon: null, ...bottomCards.receipt },
  ] as const;

  return (
    <nav aria-label="旅行工具" aria-hidden={hidden} data-deck-hidden={hidden}
      data-testid={desktop ? 'desktop-objects' : 'mobile-objects'}
      onPointerDownCapture={() => { scrolled.current = false; }}
      onScrollCapture={() => { scrolled.current = true; }}
      onClickCapture={event => { if (scrolled.current && event.detail) event.stopPropagation(); }}
      className={`desk-deck absolute inset-x-0 top-[68px] bottom-0 lg:inset-y-6 pointer-events-none ${hidden ? 'invisible' : ''}`}>
      {objects.map(({ id, label, icon: Icon, position, paper }) => id === 'planner' && !empty ? (
        <PlannerCard key={id} {...props} />
      ) : id === 'memo' && !empty ? (
        <div key={id} id="desk-card-memo" data-testid={desktop ? 'desk-object-memo' : 'mobile-edge-memo'}
          onClick={() => props.onOpen(id)}
          className={`${card} ${position} ${paper} cursor-pointer text-center ${props.activeDrawer === id ? 'opacity-0' : ''}`}>
          <button type="button" aria-haspopup="dialog" className={`${heading} cursor-pointer`}>{label}</button>
          {details.memo}
        </div>
      ) : (
        <button key={id} type="button" id={`desk-card-${id}`} aria-haspopup={!empty || id === 'boarding' ? 'dialog' : undefined}
          aria-label={id === 'boarding' ? empty ? '新增行程 / Add trip' : '登机牌 · ' + label : undefined}
          disabled={empty && id !== 'boarding'}
          data-testid={`${desktop ? 'desk-object' : 'mobile-edge'}-${id}`}
          onClick={empty ? (id === 'boarding' ? props.onCreate : undefined) : () => props.onOpen(id)}
          className={`${card} ${position} ${paper} enabled:cursor-pointer focus-visible:-outline-offset-2 ${!empty && props.activeDrawer === id ? 'opacity-0' : ''}`}>
          <span className={heading}>
            {Icon && <Icon aria-hidden className="size-4 shrink-0 text-terracotta-dark" />}
            <span className="truncate">{!desktop && id === 'boarding' && !empty ? '登机牌' : label}</span>
          </span>
          {id === 'planner' ? '暂无日程' : details[id]}
        </button>
      ))}
    </nav>
  );
}
