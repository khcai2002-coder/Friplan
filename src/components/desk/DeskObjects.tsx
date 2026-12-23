import { Fragment, useEffect, useRef, useState } from 'react';
import { Paperclip, Square } from 'lucide-react';
import type { Member, MemoItem, Trip } from '../../types/trip';
import { bottomCards, plannerDayLabel } from '../../utils/desk';
import { usePlannerNavigation, type PlannerShelf } from './PlannerNavigation';
import {
  formatCurrencyAmount, getReceiptPage, myOpenTaskRows, plannerRows, receiptLabel, taskBadgeText,
} from '../../utils/tripRules';
import { ticketSize } from '../../utils/ticketLayout';
import { TicketCard, TicketPaper, ticketStyle } from './boardingPass/TicketCard';
import type { DeskDrawerType } from './DeskModuleDrawers';

interface DeskObjectsProps {
  shelf: PlannerShelf;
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
  const rows = myOpenTaskRows(trip, currentMember.id);
  const openTasks = rows.length;
  const { items, totals } = getReceiptPage(trip.items, mapDayFilter, trip.members.length);
  return {
    memo: (
      <>
        <Paperclip aria-hidden className="absolute -top-3 left-1 lg:-top-2 lg:left-2 size-5 lg:size-7 -rotate-45" />
        {openTasks > 0 && (
          <span className="absolute z-10 -top-1.5 sm:top-1.5 left-14 lg:left-auto lg:-top-2 lg:-right-1 min-w-5 rounded-full bg-red-700 px-1 text-xs leading-5 font-bold text-white">
            <span aria-hidden>{taskBadgeText(openTasks)}</span>
            <span className="sr-only">{openTasks} 件待办</span>
          </span>
        )}
        <span className={`${preview} max-lg:ml-20 divide-y divide-espresso/15`}>
          {!rows.length && '暂无待办'}
          {rows.map(({ memo, doneMembers, count, total }) => (
            <span key={memo.scope + ':' + memo.id} className="flex items-center gap-1" title={memo.text + ' · ' + count + '/' + total}>
              {memo.sourceItemId ? (
                <button type="button" aria-pressed={false} aria-label={`勾选：${memo.text}`}
                  onClick={event => { event.stopPropagation(); onToggleMemo(memo); }}
                  className="grid h-full w-6 shrink-0 place-items-center text-[#385334] cursor-pointer">
                  <Square className="size-4" />
                </button>
              ) : <Square aria-label="未完成" className="size-4 shrink-0 text-[#385334]" />}
              <span className="truncate">{memo.text}</span>
              <span className="ml-auto flex shrink-0 -space-x-1">
                {doneMembers.slice(0, 3).map(member => (
                  <span key={member.id} title={member.name} aria-label={member.name} role="img"
                    className="grid size-4 lg:size-5 place-items-center rounded-full text-[10px] leading-none text-white"
                    style={{ backgroundColor: member.avatarBg }}>{Array.from(member.name)[0]}</span>
                ))}
              </span>
              <span className="shrink-0 text-xs">{count}/{total}</span>
            </span>
          ))}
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

function PlannerCard({ shelf, trip, desktop, availableDays, mapDayFilter, activeDrawer, onChangeDay, onOpen }: DeskObjectsProps) {
  const all = mapDayFilter === 'all';
  const { gestures, arrow, days } = usePlannerNavigation(mapDayFilter, availableDays, onChangeDay, shelf);
  return (
    <div {...gestures} id="desk-card-planner"
      className={`${card} ${bottomCards.planner.position} ${bottomCards.planner.paper} max-lg:p-0 ${activeDrawer === 'planner' ? 'opacity-0' : ''}`}>
      <button type="button" aria-haspopup="dialog" onClick={() => onOpen('planner')}
        data-testid={desktop ? 'desk-object-planner' : 'mobile-edge-planner'}
        className="flex min-h-0 min-w-0 flex-1 flex-col cursor-pointer max-lg:pl-4 max-lg:pr-2 max-lg:pb-1">
        <span className={`${heading} lg:px-10`}>
          {shelf.open ? '搁置的计划' : <span className="truncate">日程<span className="hidden lg:inline"> · {all ? '全部' : `Day ${mapDayFilter}`}</span></span>}
        </span>
        <span key={shelf.open ? 'shelf' : mapDayFilter} className={`${preview} planner-ruled-lines text-left`}>
          {shelf.open && shelf.sections.map(({ heading, entries }) => (
            <span key={heading} className="block truncate">{heading}（{entries.length}）</span>
          ))}
          {days.map(day => {
            const rows = plannerRows(trip, day);
            return (
              <Fragment key={day}>
                {all && <span className="block truncate font-bold text-terracotta-dark">{plannerDayLabel(trip.startDate, day)}</span>}
                {!rows.length && <span className="block">--:-- 待添加</span>}
                {rows.map(stop => (
                  <span key={('proposerId' in stop ? 'poll:' : 'stop:') + stop.id} title={stop.title}
                    className="block truncate">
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

export function DeskObjects(props: DeskObjectsProps | { desktop: boolean; onCreate: () => void; activeDrawer: DeskDrawerType }) {
  const { desktop } = props;
  const empty = 'onCreate' in props;
  const hidden = !empty && props.hidden;
  const scrolled = useRef(false);
  const details = empty ? {
    memo: '暂无待办',
    receipt: '暂无预算',
  } : tripDetails(props);
  const scope = empty || props.mapDayFilter === 'all' ? '全部' : `Day ${props.mapDayFilter}`;
  const [wide] = useState(() => window.matchMedia('(min-width: 720px)'));
  const [size, setSize] = useState(() => ticketSize(wide.matches ? 344 : 280));
  useEffect(() => {
    const resize = () => setSize(ticketSize(wide.matches ? 344 : 280));
    wide.addEventListener('change', resize);
    return () => wide.removeEventListener('change', resize);
  }, [wide]);
  const objects = [
    {
      id: 'memo', label: '备忘录',
      position: 'right-0 top-0 lg:right-6', paper: 'memo-sticky-paper memo-curled-corner rounded-sm',
    },
    { id: 'planner', label: '日程', ...bottomCards.planner },
    { id: 'receipt', label: empty || !desktop ? '预算' : `预算 · ${scope}`, ...bottomCards.receipt },
  ] as const;

  return (
    <nav aria-label="旅行工具" aria-hidden={hidden} data-deck-hidden={hidden}
      data-testid={desktop ? 'desktop-objects' : 'mobile-objects'}
      onPointerDownCapture={() => { scrolled.current = false; }}
      onScrollCapture={() => { scrolled.current = true; }}
      onClickCapture={event => { if (scrolled.current && event.detail) event.stopPropagation(); }}
      className={`desk-deck absolute inset-x-0 top-[68px] bottom-0 lg:inset-y-6 pointer-events-none ${hidden ? 'invisible' : ''}`}>
      <button type="button" id="desk-card-boarding" aria-haspopup="dialog"
        aria-label={empty ? '新增行程 / Add trip' : '登机牌 · ' + props.trip.title}
        data-testid={desktop ? 'desk-object-boarding' : 'mobile-edge-boarding'}
        onClick={empty ? props.onCreate : () => props.onOpen('boarding')}
        className={'tk-ui tk-pass pointer-events-auto' + (props.activeDrawer === 'boarding' ? ' opacity-0' : '')}
        style={ticketStyle(size)}>
        {empty ? <><TicketPaper /><span className="tk-solo">＋ 添加</span></>
          : <TicketCard trip={props.trip} memberId={props.currentMember.id} unit={size.u} />}
      </button>
      {objects.map(({ id, label, position, paper }) => id === 'planner' && !empty ? (
        <PlannerCard key={id} {...props} />
      ) : id === 'memo' && !empty ? (
        <div key={id} id="desk-card-memo" data-testid={desktop ? 'desk-object-memo' : 'mobile-edge-memo'}
          onClick={() => props.onOpen(id)}
          className={`${card} ${position} ${paper} cursor-pointer text-center ${props.activeDrawer === id ? 'opacity-0' : ''}`}>
          <button type="button" aria-haspopup="dialog" className={`${heading} cursor-pointer`}>{label}</button>
          {details.memo}
        </div>
      ) : (
        <button key={id} type="button" id={`desk-card-${id}`} aria-haspopup={!empty ? 'dialog' : undefined} disabled={empty}
          data-testid={`${desktop ? 'desk-object' : 'mobile-edge'}-${id}`}
          onClick={empty ? undefined : () => props.onOpen(id)}
          className={`${card} ${position} ${paper} enabled:cursor-pointer focus-visible:-outline-offset-2 ${!empty && props.activeDrawer === id ? 'opacity-0' : ''}`}>
          <span className={heading}>
            <span className="truncate">{label}</span>
          </span>
          {id === 'planner' ? '暂无日程' : details[id]}
        </button>
      ))}
    </nav>
  );
}
