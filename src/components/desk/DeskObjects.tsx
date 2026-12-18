import { Check, Paperclip, Plane } from 'lucide-react';
import type { Member, Trip } from '../../types/trip';
import { splitPerPerson } from '../../utils/money';
import {
  aggregateBudgetByCurrency, formatCurrencyAmount, receiptLabel,
  formatPublicMemoProgress, getPlannerDays, getPublicMemoDoneMembers, isMemoTickedByMember,
} from '../../utils/tripRules';
import { formatBoardingPassDate, generateBarcodeBars, getTicketCountryMeta } from '../../utils/tripTicketMeta';
import type { DeskDrawerType } from './DeskModuleDrawers';

interface DeskObjectsProps {
  trip: Trip;
  currentMember: Member;
  desktop: boolean;
  hidden: boolean;
  onOpen: (drawer: NonNullable<DeskDrawerType>) => void;
  onToggleMemo: (memoId: string) => void;
  onVote: (pollId: string, choice: 'yes' | 'no') => void;
}

function BudgetSummary({ trip }: { trip: Trip }) {
  const groups = aggregateBudgetByCurrency(trip.items);
  if (!groups.length) return null;

  return groups.map(({ currency, total }) => {
    const perPerson = splitPerPerson(total, trip.members.length);
    return (
      <span key={currency} className="flex flex-wrap justify-between gap-x-1 tabular-nums">
        <span>{formatCurrencyAmount(currency, total)}</span>
        <span>人均 {perPerson.toLocaleString('zh-CN')}</span>
      </span>
    );
  });
}

const widgetScroll = 'overflow-y-auto overscroll-contain [scrollbar-width:thin] [scrollbar-color:#96724f_transparent]';

function ReceiptPreview({ trip }: { trip: Trip }) {
  const groups = aggregateBudgetByCurrency(trip.items);
  if (!groups.length) return null;
  return groups.map(({ currency, items, total }) => {
    const perPerson = splitPerPerson(total, trip.members.length);
    return (
      <span key={currency} className="block py-2 tabular-nums text-sm">
        {items.map(item => (
          <span key={item.id} className="flex justify-between gap-2 py-1 text-left">
            <span className="min-w-0 wrap-anywhere">
              {receiptLabel(item)}
              <span className="block truncate text-xs text-[#705C4E]" title={item.location}>{item.location}</span>
            </span>
            <span className="shrink-0">{formatCurrencyAmount(currency, item.costAmount)}</span>
          </span>
        ))}
        <span className="flex justify-between border-t border-dashed border-espresso/40 mt-1 pt-1 font-bold text-base">
          <span>总计</span>{formatCurrencyAmount(currency, total)}
        </span>
        <span className="flex justify-between font-semibold text-terracotta-dark">
          <span>人均</span>{formatCurrencyAmount(currency, perPerson)}
        </span>
      </span>
    );
  });
}

function PlannerPreview({ trip, currentMember, onVote }: Pick<DeskObjectsProps, 'trip' | 'currentMember' | 'onVote'>) {
  const days = getPlannerDays(trip.items, trip.daysCount);
  const pending = trip.polls.filter(poll => poll.status === 'active');
  return (
    <>
      <ol aria-label="每日行程" tabIndex={0}
        className={`${widgetScroll} text-sm ${pending.length ? 'max-h-[round(down,12dvh,27px)]' : ''}`}>
        {days.map((stops, index) => (
          <li key={index} className="flex gap-2 leading-[27px]">
            <span className="shrink-0 font-bold text-terracotta-dark">Day {index + 1}</span>
            <div className="min-w-0">
              {stops.length === 0 ? '待安排' : stops.map(stop => (
                <div key={stop.id} className="truncate" title={stop.title}>
                  <time className="tabular-nums">{stop.time}</time> {stop.title}
                </div>
              ))}
            </div>
          </li>
        ))}
      </ol>
      {pending.length > 0 && (
        <div className={`${widgetScroll} border-t border-dashed border-espresso/30 mt-1 text-sm`}>
          {pending.map(poll => (
            <fieldset key={poll.id} disabled={trip.status === 'locked'} className="min-w-0 mt-1">
              <legend className="wrap-anywhere text-balance">
                <span className="font-bold text-terracotta-dark">待投票 · D{poll.day} </span>{poll.title}
              </legend>
              <div className="flex gap-2 mt-1">
                {(['yes', 'no'] as const).map(choice => {
                  const yes = choice === 'yes';
                  const votes = yes ? poll.yesVoterIds : poll.noVoterIds;
                  return (
                    <button key={choice} type="button" aria-pressed={votes.includes(currentMember.id)}
                      onClick={() => onVote(poll.id, choice)}
                      className={`flex-1 min-h-11 rounded-lg border font-bold cursor-pointer disabled:cursor-not-allowed
                        aria-pressed:text-white hover:underline focus-visible:-outline-offset-2 ${yes
                          ? 'bg-[#edf3e7] text-[#385334] border-sage aria-pressed:bg-[#385334]'
                          : 'bg-cream text-terracotta-dark border-kraft aria-pressed:bg-terracotta-dark'}`}>
                      {yes ? '赞成' : '反对'} {votes.length}
                    </button>
                  );
                })}
              </div>
            </fieldset>
          ))}
        </div>
      )}
    </>
  );
}

export function DeskObjects({ trip, currentMember, desktop, hidden, onOpen, onToggleMemo, onVote }: DeskObjectsProps) {
  const meta = getTicketCountryMeta(trip.destination);
  const memos = trip.memos.filter(m => m.scope === 'public');
  const done = memos.filter(m => isMemoTickedByMember(m, currentMember.id)).length;
  const objects = [
    {
      id: 'boarding', title: trip.title, label: '登机牌',
      style: 'lg:top-6 lg:left-6 -rotate-1 [--desk-tilt:-2deg] rounded-xl bg-[#fcf8ee] border border-espresso/25 shadow-md pr-6 lg:pr-11',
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
      style: 'lg:bottom-6 lg:left-6 receipt-paper rotate-1 [--desk-tilt:2deg]',
      detail: <>
        <span aria-hidden className="receipt-jagged-top absolute inset-x-0 -top-1.5" />
        {!desktop && <BudgetSummary trip={trip} />}
        <span aria-hidden className="receipt-jagged-bottom absolute inset-x-0 -bottom-1.5" />
      </>,
    },
    {
      id: 'memo', title: 'Memo', label: '备忘录',
      style: 'lg:top-6 lg:right-6 memo-sticky-paper memo-curled-corner rotate-1 [--desk-tilt:3deg] rounded-sm',
      detail: <>
        <Paperclip aria-hidden className="absolute -top-2 left-2 size-5 lg:size-7 -rotate-45" />
        <Check aria-hidden className="inline size-4 mr-1 text-[#385334]" />
        我已完成 {done}/{memos.length}
      </>,
    },
    {
      id: 'planner', title: 'Planner', label: '日程',
      style: 'lg:bottom-6 lg:right-6 planner-notebook planner-ruled-lines -rotate-1 [--desk-tilt:-2deg] rounded-r-xl pl-5',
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
      {objects.map(({ id, title, label, style, detail }) => desktop && id !== 'boarding' ? (
        <div key={id} className={`desktop-desk-object absolute pointer-events-auto flex flex-col w-64 xl:w-68 px-3 pb-2 text-espresso
          ${id === 'receipt' ? 'max-h-[calc(100%-14rem)]' : 'max-h-[calc(50%-2.5rem)]'} ${style}`}>
          <button type="button" data-testid={`desk-object-${id}`} onClick={() => onOpen(id)}
            className="min-h-11 shrink-0 py-1 border-b border-dashed border-espresso/30 cursor-pointer hover:underline">
            <span className="flex items-baseline justify-center gap-1.5 font-serif font-bold text-lg">
              <span lang="en">{title}</span><span className="text-sm">{label}</span>
            </span>
            <span className="flex items-center justify-center gap-3 text-sm font-semibold">
              <span>{detail}</span>
              <span className="text-xs text-[#654d3d]">点击展开{label}</span>
            </span>
          </button>
          {id === 'receipt' && (
            <div className={widgetScroll}>
              <button type="button" onClick={() => onOpen(id)} className="w-full min-h-11 cursor-pointer divide-y divide-espresso/25 focus-visible:-outline-offset-2">
                <ReceiptPreview trip={trip} />
              </button>
            </div>
          )}
          {id === 'memo' && (
            <div className={`${widgetScroll} divide-y divide-espresso/15 text-sm`}>
              {!memos.length && <p className="py-2 text-center">暂无公开待办</p>}
              {memos.map(memo => {
                const members = getPublicMemoDoneMembers(memo, trip.members);
                return (
                  <label key={memo.id} className="flex items-center gap-2 min-h-11 py-1 cursor-pointer hover:bg-white/30">
                    <input type="checkbox" checked={isMemoTickedByMember(memo, currentMember.id)}
                      disabled={trip.status === 'locked'} onChange={() => onToggleMemo(memo.id)}
                      className="size-5 shrink-0 accent-[#385334] cursor-pointer disabled:cursor-not-allowed" />
                    <span className="min-w-0 wrap-anywhere">
                      <span className="block text-balance">{memo.text}</span>
                      <span className="flex flex-wrap items-center gap-1 mt-0.5 text-xs font-semibold">
                        {members.map(member => (
                          <span key={member.id} title={member.name} aria-label={member.name} role="img"
                            className="grid place-items-center rounded-full size-5 text-white bg-linear-to-b from-black/40 to-black/40"
                            style={{ backgroundColor: member.avatarBg }}>{member.name.slice(0, 1)}</span>
                        ))}
                        {formatPublicMemoProgress(members.length, trip.members.length)}
                      </span>
                    </span>
                  </label>
                );
              })}
            </div>
          )}
          {id === 'planner' && <PlannerPreview trip={trip} currentMember={currentMember} onVote={onVote} />}
        </div>
      ) : (
        <button key={id} type="button" data-testid={`${desktop ? 'desk-object' : 'mobile-edge'}-${id}`}
          onClick={() => onOpen(id)}
          className={`relative pointer-events-auto min-h-11 min-w-0 cursor-pointer text-espresso px-2 py-1.5
            lg:absolute lg:w-56 xl:w-64 lg:px-4 lg:py-4 ${desktop ? 'desktop-desk-object' : 'transition-transform'} ${style}`}>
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
