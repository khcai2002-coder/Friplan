import { formatReceiptAmount } from '../../utils/money';
import { Fragment, useEffect, useRef, useState } from 'react';
import { Paperclip, Square } from 'lucide-react';
import { useT } from '../../i18n';
import type { Member, MemoItem, Trip } from '../../types/trip';
import { bottomCards, plannerDayLabel } from '../../utils/desk';
import { usePlannerNavigation, type PlannerShelf } from './PlannerNavigation';
import {
  getReceiptPage, myOpenTaskRows, plannerRows, taskBadgeText,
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

function tripDetails({ trip, mapDayFilter, currentMember, onToggleMemo }: DeskObjectsProps, t: ReturnType<typeof useT>['t']) {
  const rows = myOpenTaskRows(trip, currentMember.id);
  const openTasks = rows.length;
  const { rows: items, totals } = getReceiptPage(trip.items, mapDayFilter, trip.daysCount, trip.costs);
  return {
    memo: (
      <>
        <Paperclip aria-hidden className="absolute -top-3 left-1 lg:-top-2 lg:left-2 size-5 lg:size-7 -rotate-45" />
        {openTasks > 0 && (
          <span className="absolute z-10 -top-1.5 sm:top-1.5 left-14 lg:left-auto lg:-top-2 lg:-right-1 min-w-5 rounded-full bg-red-700 px-1 text-xs leading-5 font-bold text-white">
            <span aria-hidden>{taskBadgeText(openTasks)}</span>
            <span className="sr-only">{t('desk.openTasksCount', { count: openTasks })}</span>
          </span>
        )}
        <span className={`${preview} max-lg:ml-20 divide-y divide-espresso/15`}>
          {!rows.length && t('desk.noTasks')}
          {rows.map(({ memo, doneMembers, count, total }) => (
            <span key={memo.scope + ':' + memo.id} className="flex items-center gap-1" title={memo.text + ' · ' + count + '/' + total}>
              {memo.sourceItemId ? (
                <button type="button" aria-pressed={false} aria-label={t('memo.checkItem', { text: memo.text })}
                  onClick={event => { event.stopPropagation(); onToggleMemo(memo); }}
                  className="grid h-full w-6 shrink-0 place-items-center text-[#385334] cursor-pointer">
                  <Square className="size-4" />
                </button>
              ) : <Square aria-label={t('desk.incomplete')} className="size-4 shrink-0 text-[#385334]" />}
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
    receipt: <ReceiptPreview page={mapDayFilter} items={items} totals={totals} />,
  };
}

function ReceiptPreview({ page, items = [], totals = [] }: {
  page: number | 'all';
  items?: ReturnType<typeof getReceiptPage>['rows'];
  totals?: ReturnType<typeof getReceiptPage>['totals'];
}) {
  const { t } = useT();
  return (
    <span className="receipt-sheet flex h-full w-full flex-col px-2 lg:px-4 font-sans text-neutral-950">
      <span className="shrink-0 pt-1 lg:pt-3 text-right lg:text-center">
        <span className="block text-[10px] lg:text-sm tracking-[0.3em] text-neutral-600">{t('receipt.title')}</span>
        <span className="block truncate text-lg lg:text-3xl font-bold">{page === 'all' ? t('common.all') : `Day ${page}`}</span>
      </span>
      <span className="receipt-dashes my-1 lg:my-3 shrink-0" />
      <span key={page} className={`${scroll} leading-5 lg:leading-7`}>
        {!items.length && <span className="block text-right lg:text-center text-neutral-500">{t('receipt.empty')}</span>}
        {items.map(item => (
          <span key={('amountMinor' in item.source ? 'cost-' : 'stop-') + item.source.id} className="flex justify-between gap-1">
            <span className="truncate" title={item.name}>{item.name}</span>
            <span className="max-w-[80%] shrink-0 text-right font-mono wrap-anywhere">{formatReceiptAmount(item.amountMinor, item.currency)}</span>
          </span>
        ))}
        {!!totals.length && (
          <>
            <span className="receipt-dashes block my-1 lg:my-3" />
            {totals.map(({ currency, amountMinor }, index) => (
              <span key={currency} className="flex justify-between gap-1 font-mono font-bold">
                <span>{index === 0 && 'TOTAL'}</span>
                <span className="min-w-0 text-right wrap-anywhere">{formatReceiptAmount(amountMinor, currency)}</span>
              </span>
            ))}
            <span className="receipt-dashes block my-1 lg:my-3" />
          </>
        )}
      </span>
    </span>
  );
}

function PlannerCard({ shelf, trip, desktop, availableDays, mapDayFilter, activeDrawer, onChangeDay, onOpen }: DeskObjectsProps) {
  const { t } = useT();
  const all = mapDayFilter === 'all';
  const { gestures, arrow, days } = usePlannerNavigation(mapDayFilter, availableDays, onChangeDay, shelf);
  return (
    <div {...gestures} id="desk-card-planner"
      className={`${card} ${bottomCards.planner.position} ${bottomCards.planner.paper} max-lg:p-0 ${activeDrawer === 'planner' ? 'opacity-0' : ''}`}>
      <button type="button" aria-haspopup="dialog" onClick={() => onOpen('planner')}
        data-testid={desktop ? 'desk-object-planner' : 'mobile-edge-planner'}
        className="flex min-h-0 min-w-0 flex-1 flex-col cursor-pointer max-lg:pl-4 max-lg:pr-2 max-lg:pb-1">
        <span className={`${heading} lg:px-10`}>
          {shelf.open ? t('desk.shelvedPlans') : <span className="truncate">{t('desk.planner')}<span className="hidden lg:inline"> · {all ? t('common.all') : `Day ${mapDayFilter}`}</span></span>}
        </span>
        <span key={shelf.open ? 'shelf' : mapDayFilter} className={`${preview} planner-ruled-lines text-left`}>
          {shelf.open && shelf.sections.map(({ heading, entries }) => (
            <span key={heading} className="block truncate">{t('desk.shelfCount', { heading, count: entries.length })}</span>
          ))}
          {days.map(day => {
            const rows = plannerRows(trip, day);
            return (
              <Fragment key={day}>
                {all && <span className="block truncate font-bold text-terracotta-dark">{plannerDayLabel(trip.startDate, day)}</span>}
                {!rows.length && <span className="block">{t('desk.pendingAdd')}</span>}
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
  const { t } = useT();
  const { desktop } = props;
  const empty = 'onCreate' in props;
  const hidden = !empty && props.hidden;
  const scrolled = useRef(false);
  const details = empty ? {
    memo: t('desk.noTasks'),
    receipt: <ReceiptPreview page="all" />,
  } : tripDetails(props, t);
  const [wide] = useState(() => window.matchMedia('(min-width: 720px)'));
  const [size, setSize] = useState(() => ticketSize(wide.matches ? 344 : 280));
  useEffect(() => {
    const sync = () => {
      const width = wide.matches ? 344 : 280;
      setSize(prev => (prev.w === width ? prev : ticketSize(width)));
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') sync();
    };
    sync();
    wide.addEventListener('change', sync);
    window.addEventListener('pageshow', sync);
    window.addEventListener('orientationchange', sync);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      wide.removeEventListener('change', sync);
      window.removeEventListener('pageshow', sync);
      window.removeEventListener('orientationchange', sync);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [wide]);
  const receiptLabel = empty || !desktop ? t('desk.budget')
    : props.mapDayFilter === 'all' ? t('desk.budgetAll') : t('desk.budgetDay', { day: props.mapDayFilter });
  const objects = [
    {
      id: 'memo', label: t('desk.memo'),
      position: 'right-0 top-0 lg:right-6', paper: 'memo-sticky-paper memo-curled-corner rounded-sm',
    },
    { id: 'planner', label: t('desk.planner'), ...bottomCards.planner },
    { id: 'receipt', label: receiptLabel, position: bottomCards.receipt.position, paper: `${bottomCards.receipt.paper} receipt-shadow` },
  ] as const;

  return (
    <nav aria-label={t('desk.toolsNav')} aria-hidden={hidden} data-deck-hidden={hidden}
      data-testid={desktop ? 'desktop-objects' : 'mobile-objects'}
      onPointerDownCapture={() => { scrolled.current = false; }}
      onScrollCapture={() => { scrolled.current = true; }}
      onClickCapture={event => { if (scrolled.current && event.detail) event.stopPropagation(); }}
      className={`desk-deck absolute inset-x-0 top-[68px] bottom-0 lg:inset-y-6 pointer-events-none ${hidden ? 'invisible' : ''}`}>
      <button type="button" id="desk-card-boarding" aria-haspopup="dialog"
        aria-label={empty ? t('desk.addTripLabel') : t('desk.boardingPassLabel', { title: props.trip.title })}
        data-testid={desktop ? 'desk-object-boarding' : 'mobile-edge-boarding'}
        onClick={empty ? props.onCreate : () => props.onOpen('boarding')}
        className={'tk-ui tk-pass pointer-events-auto' + (props.activeDrawer === 'boarding' ? ' opacity-0' : '')}
        style={ticketStyle(size)}>
        {empty ? <><TicketPaper /><span className="tk-solo">{t('desk.addTripButton')}</span></>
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
          {id === 'receipt' ? <span className="sr-only">{label}</span> : <span className={heading}>
            <span className="truncate">{label}</span>
          </span>}
          {id === 'planner' ? t('desk.noSchedule') : details[id]}
        </button>
      ))}
    </nav>
  );
}
