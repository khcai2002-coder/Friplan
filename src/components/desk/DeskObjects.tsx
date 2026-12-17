import { Check, Paperclip, Plane } from 'lucide-react';
import type { Member, Trip } from '../../types/trip';
import { aggregateBudgetByCurrency, formatCurrencyAmount, isMemoTickedByMember } from '../../utils/tripRules';
import { formatBoardingPassDate, generateBarcodeBars, getTicketCountryMeta } from '../../utils/tripTicketMeta';
import type { DeskDrawerType } from './DeskModuleDrawers';

interface DeskObjectsProps {
  trip: Trip;
  currentMember: Member;
  desktop: boolean;
  hidden: boolean;
  onOpen: (drawer: NonNullable<DeskDrawerType>) => void;
}

function BudgetSummary({ trip }: { trip: Trip }) {
  const groups = aggregateBudgetByCurrency(trip.items);
  if (!groups.length) return <>总计 0 · 人均 0</>;

  return groups.map(({ currency, total }) => {
    const perPerson = Number((total / Math.max(1, trip.members.length)).toFixed(2));
    return (
      <span key={currency} className="flex flex-wrap justify-between gap-x-1 tabular-nums">
        <span>{formatCurrencyAmount(currency, total)}</span>
        <span>人均 {perPerson.toLocaleString('zh-CN')}</span>
      </span>
    );
  });
}

export function DeskObjects({ trip, currentMember, desktop, hidden, onOpen }: DeskObjectsProps) {
  const meta = getTicketCountryMeta(trip.destination);
  const memos = trip.memos.filter(m => m.scope === 'public');
  const done = memos.filter(m => isMemoTickedByMember(m, currentMember.id)).length;
  const objects = [
    {
      id: 'boarding', title: trip.title, label: '登机牌',
      style: 'lg:top-6 lg:left-6 -rotate-1 lg:-rotate-2 rounded-xl bg-[#fcf8ee] border border-espresso/25 shadow-md pr-6 lg:pr-11',
      detail: <>
        <svg aria-hidden="true" viewBox="0 0 16 60" preserveAspectRatio="none"
          className="absolute inset-y-2 right-1.5 h-[calc(100%-16px)] w-4 lg:w-8 border-l border-dashed border-espresso/40 pl-1 lg:pl-2">
          {generateBarcodeBars(trip.id, 60).map(bar => (
            <rect key={bar.x} x="0" y={bar.x} width="16" height={bar.width} fill="currentColor" />
          ))}
        </svg>
        <Plane aria-hidden className="hidden min-[375px]:inline size-4 mr-1.5 text-terracotta-dark" />
        {meta.country}{meta.city && ` · ${meta.city}`}
        <span className="block lg:hidden mt-0.5 tabular-nums">
          {formatBoardingPassDate(trip.startDate).monthDay} – {formatBoardingPassDate(trip.endDate).monthDay}
        </span>
        <span className="hidden lg:block text-xs mt-1">{trip.startDate} — {trip.endDate}</span>
      </>,
    },
    {
      id: 'receipt', title: 'Receipt', label: '预算',
      style: 'lg:bottom-6 lg:left-6 receipt-paper rotate-1 lg:rotate-2',
      detail: <>
        <span aria-hidden className="receipt-jagged-top absolute inset-x-0 -top-1.5" />
        <BudgetSummary trip={trip} />
        <span aria-hidden className="receipt-jagged-bottom absolute inset-x-0 -bottom-1.5" />
      </>,
    },
    {
      id: 'memo', title: 'Memo', label: '备忘录',
      style: 'lg:top-6 lg:right-6 memo-sticky-paper memo-curled-corner rotate-1 lg:rotate-3 rounded-sm',
      detail: <>
        <Paperclip aria-hidden className="absolute -top-2 left-2 size-5 lg:size-7 -rotate-45" />
        <Check aria-hidden className="inline size-4 mr-1 text-[#385334]" />
        我已完成 {done}/{memos.length}
      </>,
    },
    {
      id: 'planner', title: 'Planner', label: '日程',
      style: 'lg:bottom-6 lg:right-6 planner-notebook planner-ruled-lines -rotate-1 lg:-rotate-2 rounded-r-xl pl-5',
      detail: <>
        <span aria-hidden className="absolute -left-1.5 inset-y-2 flex flex-col justify-between">
          {[0, 1, 2, 3, 4].map(i => (
            <span key={i} className="w-4 h-1.5 rounded-full border border-espresso bg-linear-to-b from-white to-stone-400" />
          ))}
        </span>
        Day 1–{trip.daysCount}
      </>,
    },
  ] as const;

  return (
    <nav aria-label="旅行工具" aria-hidden={hidden}
      data-testid={desktop ? 'desktop-objects' : 'mobile-bottom-object-stack'}
      data-deck-hidden={hidden}
      className={hidden ? 'hidden' : 'grid shrink-0 grid-cols-2 gap-3 px-3 pt-3 pb-[max(12px,env(safe-area-inset-bottom))] bg-cream-deep shadow-lg lg:absolute lg:inset-0 lg:pointer-events-none lg:bg-transparent'}>
      {objects.map(({ id, title, label, style, detail }) => (
        <button key={id} type="button" data-testid={`${desktop ? 'desk-object' : 'mobile-edge'}-${id}`}
          onClick={() => onOpen(id)}
          className={`relative pointer-events-auto min-h-11 min-w-0 cursor-pointer text-espresso px-2 py-1.5
            lg:absolute lg:w-56 xl:w-64 lg:px-4 lg:py-4 lg:hover:-translate-y-1 transition-transform ${style}`}>
          <span className="flex flex-wrap justify-center items-baseline gap-x-1.5 font-serif font-bold text-[13px] lg:text-lg">
            <span lang={id === 'boarding' ? undefined : 'en'} className="truncate" title={title}>{title}</span>
            <span className={id === 'boarding' ? 'sr-only' : 'text-xs lg:text-sm'}>{label}</span>
          </span>
          <span className="block border-t border-dashed border-espresso/30 mt-1 pt-1 text-xs lg:text-base font-semibold">
            {detail}
          </span>
          <span className="hidden lg:block mt-2 text-xs text-[#654d3d]">点击展开{label}</span>
        </button>
      ))}
    </nav>
  );
}
