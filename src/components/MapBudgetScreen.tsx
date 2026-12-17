import React, { useEffect, useRef, useState } from 'react';
import { Coins, Info, Receipt } from 'lucide-react';
import type { ItineraryItem, Trip } from '../types/trip';
import {
  aggregateBudgetByCurrency,
  formatCurrencyAmount,
  sortItineraryItems,
} from '../utils/tripRules';
import { RouteMapCard } from './RouteMapCard';

interface MapBudgetScreenProps {
  trip: Trip;
  selectedDay: number | 'all';
  onSelectDay: (day: number | 'all') => void;
}

export function MapBudgetScreen({
  trip,
  selectedDay,
  onSelectDay,
}: MapBudgetScreenProps) {
  const [highlightedId, setHighlightedId] = useState<string | null>(null);
  const rowRefs = useRef<Record<string, HTMLLIElement | null>>({});
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const handleSelectStop = (item: ItineraryItem) => {
    setHighlightedId(item.id);
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }
    timerRef.current = window.setTimeout(() => setHighlightedId(null), 2200);
    const el = rowRefs.current[item.id];
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const sortedItems = sortItineraryItems(trip.items);
  const filteredItems =
    selectedDay === 'all'
      ? sortedItems
      : sortedItems.filter((item) => item.day === selectedDay);

  const budgetGroups = aggregateBudgetByCurrency(sortedItems, selectedDay);

  const dayTabs: Array<{ value: number | 'all'; label: string }> = [
    { value: 'all', label: '全部天数' },
    ...Array.from({ length: trip.daysCount }, (_, idx) => ({
      value: idx + 1,
      label: `第${idx + 1}天`,
    })),
  ];

  return (
    <div className="max-w-5xl mx-auto px-4 pt-4 pb-24">
      <header className="mb-4">
        <p className="text-xs text-[#6E5D57]">
          {trip.title} · 地图与预算
        </p>
        <h1 className="font-serif text-2xl font-bold text-[#3B2E2A] mt-0.5">
          路线串联与多币种预算估算
        </h1>
      </header>

      {/* Day Filter Tabs */}
      <div
        role="tablist"
        aria-label="按天数筛选路线与预算"
        className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 mb-5"
      >
        {dayTabs.map((tab) => {
          const active = selectedDay === tab.value;
          return (
            <button
              key={String(tab.value)}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onSelectDay(tab.value)}
              className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#C85A32] ${
                active
                  ? 'bg-[#3B2E2A] text-[#FFFDF8] shadow-sm'
                  : 'bg-[#FFFDF8] text-[#6E5D57] border border-[#3B2E2A]/15 hover:text-[#3B2E2A] hover:bg-[#F5EDE0]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Responsive 2-column layout on desktop, stacked cleanly on mobile */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Route Map + Offline Ordered Fallback */}
        <div className="lg:col-span-7">
          <RouteMapCard
            items={filteredItems}
            destination={trip.destination}
            compact={false}
            isLocked={trip.status === 'locked'}
            onSelectStop={handleSelectStop}
          />
        </div>

        {/* Right: Multi-Currency Budget Summary & Itemized Breakdown */}
        <div className="lg:col-span-5 space-y-5">
          <section
            aria-label="多币种预算汇总"
            className="notebook-card rounded-2xl p-4 sm:p-5"
          >
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2">
                <Coins className="w-5 h-5 text-[#C85A32] shrink-0" />
                <h2 className="font-serif text-lg font-bold text-[#3B2E2A]">
                  多币种预算汇总
                </h2>
              </div>
              <span className="text-xs text-[#6E5D57]">
                {selectedDay === 'all' ? '全程汇总' : `第${selectedDay}天`}
              </span>
            </div>

            {budgetGroups.length === 0 ? (
              <div className="rounded-xl bg-[#FAF5EB] border border-dashed border-[#3B2E2A]/20 py-6 px-4 text-center text-sm text-[#6E5D57]">
                当前筛选天数暂无预算金额记录。
              </div>
            ) : (
              <div className="space-y-2.5" data-testid="budget-summary-list">
                {budgetGroups.map((group) => (
                  <div
                    key={group.currency}
                    className="rounded-xl bg-[#FAF5EB] border border-[#3B2E2A]/12 px-4 py-3 flex items-center justify-between gap-3"
                  >
                    <div>
                      <span className="font-mono text-xs font-bold tracking-wider text-[#6E5D57]">
                        {group.currency}
                      </span>
                      <p className="text-xs text-[#85726B] mt-0.5">
                        包含 {group.itemCount} 项行程开销
                      </p>
                    </div>
                    <p className="font-mono text-xl font-bold text-[#C85A32] tabular-nums">
                      {formatCurrencyAmount(group.currency, group.total)}
                    </p>
                  </div>
                ))}
              </div>
            )}

            <div className="mt-4 pt-3 border-t border-dashed border-[#3B2E2A]/15 flex items-center gap-2 text-xs text-[#6E5D57]">
              <Info className="w-4 h-4 text-[#D98A3C] shrink-0" />
              <span className="font-medium text-[#3B2E2A]">
                仅供估算，不作分账
              </span>
              <span className="text-[#85726B]">· 自动随日程与投票采纳实时汇总</span>
            </div>
          </section>

          {/* Itemized Breakdown */}
          <section
            aria-label="分项预算明细"
            className="notebook-card rounded-2xl p-4 sm:p-5"
          >
            <div className="flex items-center gap-2 mb-3">
              <Receipt className="w-4 h-4 text-[#D98A3C]" />
              <h2 className="font-serif text-base font-bold text-[#3B2E2A]">
                行程费用明细
              </h2>
            </div>

            {filteredItems.length === 0 ? (
              <p className="text-xs text-[#6E5D57] py-4 text-center">暂无费用明细。</p>
            ) : (
              <ul className="divide-y divide-dashed divide-[#3B2E2A]/12">
                {filteredItems.map((item) => (
                  <li
                    key={item.id}
                    ref={(el) => {
                      rowRefs.current[item.id] = el;
                    }}
                    className={`py-2.5 px-2 -mx-2 rounded-xl flex items-center justify-between gap-3 transition-colors scroll-mt-24 ${
                      highlightedId === item.id ? 'bg-[#FCEEE8]' : ''
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#3B2E2A] truncate">
                        {item.title}
                      </p>
                      <p className="text-xs text-[#6E5D57] mt-0.5">
                        第{item.day}天{' '}
                        <span className="font-mono tabular-nums">{item.time}</span> ·{' '}
                        {item.category}
                      </p>
                    </div>
                    <span className="font-mono text-sm font-semibold text-[#3B2E2A] whitespace-nowrap shrink-0 tabular-nums">
                      {formatCurrencyAmount(item.currency, item.costAmount)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
