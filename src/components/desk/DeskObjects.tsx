import { NotebookPen, Plane, ReceiptText, StickyNote } from 'lucide-react';
import type { Member, Trip } from '../../types/trip';
import {
  countMyOpenTasks, formatCurrencyAmount, getDeskDays, getReceiptPage, taskBadgeText,
} from '../../utils/tripRules';
import { ownerIds, isMemoTickedByMember } from '../../utils/todos';
import { formatBoardingPassDate, generateBarcodeBars, getTicketCountryMeta } from '../../utils/tripTicketMeta';
import type { DeskDrawerType } from './DeskModuleDrawers';

interface DeskObjectsProps {
  trip: Trip;
  mapDayFilter: number | 'all';
  currentMember: Member;
  desktop: boolean;
  hidden: boolean;
  activeDrawer: DeskDrawerType;
  onOpen: (drawer: NonNullable<DeskDrawerType>) => void;
}

export function DeskObjects({ trip, mapDayFilter, currentMember, desktop, hidden, activeDrawer, onOpen }: DeskObjectsProps) {
  const meta = getTicketCountryMeta(trip.destination);
  const memos = trip.memos.filter(m => m.scope === 'public');
  const mine = memos.filter(m => ownerIds(m, trip.members).includes(currentMember.id));
  const done = mine.filter(m => isMemoTickedByMember(m, currentMember.id)).length;
  const openTasks = countMyOpenTasks(trip, currentMember.id, trip.polls, memos);
  const polls = trip.polls.filter(p => p.status === 'active').length;
  const scope = mapDayFilter === 'all' ? '全部' : `Day ${mapDayFilter}`;
  const objects = [
    {
      id: 'boarding', label: '登机牌', icon: Plane,
      position: 'left-0 top-3 -rotate-3', paper: 'right-0 ticket-card rounded-r-xl',
      detail: <>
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
      </>,
    },
    {
      id: 'memo', label: '备忘录', icon: StickyNote,
      position: 'right-0 top-3 rotate-3', paper: 'left-0 memo-sticky-paper rounded-l-sm',
      detail: <>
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
      </>,
    },
    {
      id: 'planner', label: '日程', icon: NotebookPen,
      position: 'left-0 bottom-3 rotate-2', paper: 'right-0 planner-notebook planner-ruled-lines rounded-r-xl',
      detail: <>
        <span>{scope}</span>
        {desktop && getDeskDays(trip.items, trip.daysCount, mapDayFilter).flatMap(d => d.stops).slice(0, 2).map(stop => (
          <span key={stop.id} className={`w-full truncate ${stop.cancelled ? 'line-through' : ''}`}>
            {stop.time} {stop.title}
          </span>
        ))}
      </>,
    },
    {
      id: 'receipt', label: '预算', icon: ReceiptText,
      position: 'right-0 bottom-3 -rotate-3', paper: 'left-0 receipt-paper',
      detail: <>
        <span aria-hidden className="receipt-jagged-top absolute inset-x-0 -top-1.5" />
        <span>{scope}</span>
        {desktop && getReceiptPage(trip.items, mapDayFilter, trip.members.length).totals.slice(0, 2).map(({ currency, total }) => (
          <span key={currency} className="w-full truncate font-mono">{formatCurrencyAmount(currency, total)}</span>
        ))}
      </>,
    },
  ] as const;

  return (
    <nav aria-label="旅行工具" aria-hidden={hidden} data-deck-hidden={hidden}
      data-testid={desktop ? 'desktop-objects' : 'mobile-objects'}
      className={`absolute inset-0 overflow-clip pointer-events-none ${hidden ? 'invisible' : ''}`}>
      {objects.map(({ id, label, icon: Icon, position, paper, detail }) => (
        <button key={id} type="button" id={`desk-card-${id}`} aria-haspopup="dialog"
          data-testid={`${desktop ? 'desk-object' : 'mobile-edge'}-${id}`}
          onClick={() => onOpen(id)}
          className={`absolute isolate w-14 h-21 lg:w-44 lg:h-30 flex flex-col items-center justify-center px-1 lg:px-3
            cursor-pointer pointer-events-auto text-espresso text-[11px] lg:text-sm tabular-nums hover:text-terracotta-dark
            focus-visible:-outline-offset-2 ${position} ${activeDrawer === id ? 'opacity-0' : ''}`}>
          <span aria-hidden className={`absolute inset-y-0 w-[270%] -z-10 ${paper}`} />
          <span className="flex flex-col lg:flex-row items-center gap-1 font-serif font-bold text-[13px] lg:text-lg">
            <Icon aria-hidden className="size-5 text-terracotta-dark" />{label}
          </span>
          {detail}
        </button>
      ))}
    </nav>
  );
}
