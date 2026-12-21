import { NotebookPen, Plane, Plus, ReceiptText, StickyNote } from 'lucide-react';
import type { Member, Trip } from '../../types/trip';
import { bottomCards, clampPlannerDay } from '../../utils/desk';
import { usePlannerNavigation } from './PlannerNavigation';
import {
  countMyOpenTasks, formatCurrencyAmount, plannerRows, getReceiptPage, taskBadgeText,
} from '../../utils/tripRules';
import { ownerIds, isMemoTickedByMember } from '../../utils/todos';
import { formatBoardingPassDate, generateBarcodeBars, getTicketCountryMeta } from '../../utils/tripTicketMeta';
import type { DeskDrawerType } from './DeskModuleDrawers';

interface DeskObjectsProps {
  trip: Trip;
  mapDayFilter: number | 'all';
  lastDay: number;
  onChangeDay: (day: number) => void;
  currentMember: Member;
  desktop: boolean;
  hidden: boolean;
  activeDrawer: DeskDrawerType;
  onOpen: (drawer: NonNullable<DeskDrawerType>) => void;
}

function tripDetails({ trip, mapDayFilter, currentMember, desktop }: DeskObjectsProps) {
  const meta = getTicketCountryMeta(trip.destination);
  const memos = trip.memos.filter(m => m.scope === 'public');
  const mine = memos.filter(m => ownerIds(m, trip.members).includes(currentMember.id));
  const done = mine.filter(m => isMemoTickedByMember(m, currentMember.id)).length;
  const openTasks = countMyOpenTasks(trip, currentMember.id, trip.polls, memos);
  const polls = trip.polls.filter(p => p.status === 'active').length;
  const scope = mapDayFilter === 'all' ? '全部' : `Day ${mapDayFilter}`;
  return {
    boarding: (
      <>
        <span className="hidden lg:block truncate w-full font-bold">{trip.title}</span>
        <span className="truncate w-full">{desktop ? trip.destination : meta.airportCode}</span>
        <span className="hidden lg:block">
          {formatBoardingPassDate(trip.startDate).monthDay} – {formatBoardingPassDate(trip.endDate).monthDay}
        </span>
        <svg aria-hidden viewBox="0 0 60 8" preserveAspectRatio="none" className="w-full h-2 mt-1">
          {generateBarcodeBars(trip.id, 60).map(bar => (
            <rect key={bar.x} x={bar.x} width={bar.width} height="8" fill="currentColor" />
          ))}
        </svg>
      </>
    ),
    memo: (
      <>
        {openTasks > 0 && (
          <span className="absolute -top-2 -left-1 min-w-5 rounded-full bg-red-700 px-1 text-xs leading-5 font-bold text-white">
            <span aria-hidden>{taskBadgeText(openTasks)}</span>
            <span className="sr-only">{openTasks} 件待办</span>
          </span>
        )}
        <span className="w-full truncate">投票 {polls}</span>
        <span className="whitespace-nowrap text-[10px] lg:text-sm">
          <span className="hidden lg:inline">我已完成 </span><span className="lg:hidden">待办 </span>{done}/{mine.length}
        </span>
        {desktop && <span className="truncate w-full">{memos[0]?.text || '暂无公开待办'}</span>}
      </>
    ),
    receipt: (
      <>
        <span aria-hidden className="receipt-jagged-top absolute inset-x-0 -top-1.5" />
        <span>{scope}</span>
        {desktop && getReceiptPage(trip.items, mapDayFilter, trip.members.length).totals.slice(0, 2).map(({ currency, total }) => (
          <span key={currency} className="w-full truncate font-mono">{formatCurrencyAmount(currency, total)}</span>
        ))}
      </>
    ),
  };
}

function PlannerCard({ trip, desktop, lastDay, mapDayFilter, activeDrawer, onChangeDay, onOpen }: DeskObjectsProps) {
  const day = clampPlannerDay(mapDayFilter, lastDay);
  const { gestures, arrow } = usePlannerNavigation(day, lastDay, onChangeDay);
  return (
    <div {...gestures} id="desk-card-planner"
      className={`absolute isolate pointer-events-auto touch-pan-y select-none w-16 h-21 lg:w-44 lg:h-30 text-espresso ${bottomCards.planner.position} ${activeDrawer === 'planner' ? 'opacity-0' : ''}`}>
      <span aria-hidden className={`absolute inset-y-0 w-[110%] -z-10 ${bottomCards.planner.paper}`} />
      <button type="button" aria-haspopup="dialog" onClick={() => onOpen('planner')}
        data-testid={desktop ? 'desk-object-planner' : 'mobile-edge-planner'}
        className="flex size-full cursor-pointer flex-col items-center justify-center px-1 pb-7 pt-2 lg:px-3 lg:pb-0">
        <span className="font-serif text-xs font-bold lg:text-lg">日程</span>
        <span className="font-bold text-xs lg:text-base">DAY {day}</span>
        {desktop && plannerRows(trip, day).slice(0, 2).map(stop => (
          <span key={('proposerId' in stop ? 'poll:' : 'stop:') + stop.id}
            className={`w-full truncate text-sm ${'cancelled' in stop && stop.cancelled ? 'line-through' : ''}`}>
            {stop.time} {stop.title}
          </span>
        ))}
      </button>
      <div className="pointer-events-none absolute inset-x-1 bottom-0 flex justify-between lg:bottom-auto lg:top-7 [&>button]:pointer-events-auto">
        {arrow(-1, true)}{arrow(1, true)}
      </div>
    </div>
  );
}

export function DeskObjects(props: DeskObjectsProps | { desktop: boolean; onCreate: () => void }) {
  const { desktop } = props;
  const empty = 'onCreate' in props;
  const hidden = !empty && props.hidden;
  const details = empty ? {
    boarding: <span lang="en" className="whitespace-nowrap">Add trip</span>,
    memo: '暂无待办',
    receipt: '暂无预算',
  } : tripDetails(props);
  const objects = [
    {
      id: 'boarding', label: empty ? '新增行程' : '登机牌', icon: empty ? Plus : Plane,
      position: 'left-0 top-3 -rotate-3', paper: 'right-0 ticket-card rounded-r-xl',
    },
    {
      id: 'memo', label: '备忘录', icon: StickyNote,
      position: 'right-0 top-3 rotate-3', paper: 'left-0 memo-sticky-paper rounded-l-sm',
    },
    { id: 'planner', label: '日程', icon: NotebookPen, ...bottomCards.planner },
    { id: 'receipt', label: '预算', icon: ReceiptText, ...bottomCards.receipt },
  ] as const;

  return (
    <nav aria-label="旅行工具" aria-hidden={hidden} data-deck-hidden={hidden}
      data-testid={desktop ? 'desktop-objects' : 'mobile-objects'}
      className={`absolute inset-0 overflow-clip pointer-events-none ${hidden ? 'invisible' : ''}`}>
      {objects.map(({ id, label, icon: Icon, position, paper }) => id === 'planner' && !empty ? (
        <PlannerCard key={id} {...props} />
      ) : (
        <button key={id} type="button" id={`desk-card-${id}`} aria-haspopup={!empty || id === 'boarding' ? 'dialog' : undefined}
          aria-label={empty && id === 'boarding' ? '新增行程 / Add trip' : undefined}
          disabled={empty && id !== 'boarding'}
          data-testid={`${desktop ? 'desk-object' : 'mobile-edge'}-${id}`}
          onClick={empty ? (id === 'boarding' ? props.onCreate : undefined) : () => props.onOpen(id)}
          className={`absolute isolate w-14 h-21 lg:w-44 lg:h-30 flex flex-col items-center justify-center px-1 lg:px-3
            enabled:cursor-pointer pointer-events-auto text-espresso text-[11px] lg:text-sm tabular-nums enabled:hover:text-terracotta-dark
            focus-visible:-outline-offset-2 ${position} ${!empty && props.activeDrawer === id ? 'opacity-0' : ''}`}>
          <span aria-hidden className={`absolute inset-y-0 w-[270%] -z-10 ${paper}`} />
          <span className={`flex flex-col lg:flex-row items-center gap-1 font-serif font-bold ${empty ? 'text-[11px]' : 'text-[13px]'} lg:text-lg`}>
            <Icon aria-hidden className="size-5 text-terracotta-dark" />{label}
          </span>
          {id === 'planner' ? '暂无日程' : details[id]}
        </button>
      ))}
    </nav>
  );
}
