import React, { useMemo } from 'react';
import { MessageCircle } from 'lucide-react';
import type { Trip } from '../../types/trip';
import { sortItineraryItems } from '../../utils/tripRules';

interface SpiralPlannerCardProps {
  trip: Trip;
  mapDayFilter: number | 'all';
  selectedItemId: string | null;
  onChangeMapDayFilter: (day: number | 'all') => void;
  onFocusItem: (itemId: string) => void;
  onToggleItemCompleted: (itemId: string) => void;
  onExpand: (initialMode?: 'schedule' | 'polls') => void;
}

/**
 * Bottom-Right Planner (~22% map width):
 * Tilted brown leather hardcover backing + left twin-wire metal spiral coils + 0° crisp cream ruled inner page
 * showing multi-day summary in All-Days mode or focused Day schedule when a Day is active on the map.
 */
export function SpiralPlannerCard({
  trip,
  mapDayFilter,
  onChangeMapDayFilter,
  onExpand,
}: SpiralPlannerCardProps) {
  const sortedItems = useMemo(
    () => sortItineraryItems(trip.items),
    [trip.items]
  );

  const activePolls = useMemo(
    () => trip.polls.filter((p) => p.status === 'active'),
    [trip.polls]
  );

  // Build dynamic Day summary rows (DAY 1: A & B, DAY 2: C & D...) for All-Days overview
  const daySummaries = useMemo(() => {
    const grouped = new Map<number, string[]>();
    for (const item of sortedItems) {
      const list = grouped.get(item.day) ?? [];
      list.push(item.title);
      grouped.set(item.day, list);
    }
    const maxShownDays = Math.min(Math.max(trip.daysCount, grouped.size), 4);
    const rows: Array<{ day: number; text: string }> = [];
    for (let d = 1; d <= maxShownDays; d += 1) {
      const titles = grouped.get(d);
      if (titles && titles.length > 0) {
        rows.push({
          day: d,
          text: titles.slice(0, 2).join(' & '),
        });
      } else if (trip.dailyNotes?.[d]) {
        rows.push({
          day: d,
          text: trip.dailyNotes[d],
        });
      }
    }
    return rows;
  }, [sortedItems, trip.daysCount, trip.dailyNotes]);

  const focusedDayItems = useMemo(() => {
    if (mapDayFilter === 'all') return [];
    return sortedItems.filter((it) => it.day === mapDayFilter);
  }, [sortedItems, mapDayFilter]);

  return (
    <section aria-label="行程笔记本" className="group">
      <div className="relative">
      {/* Tilted Brown Leather Hardcover Backing (provides tactile scrapbook tilt while inner text stays 0° crisp) */}
      <div
        aria-hidden="true"
        className="leather-planner-cover absolute -inset-1.5 rounded-2xl rotate-[2.2deg] pointer-events-none transition-transform duration-200 group-hover:rotate-[1deg]"
      />

      {/* Left Realistic Metal Twin-Wire Spiral Binding Rings */}
      <div
        aria-hidden="true"
        className="absolute -left-2 top-3 bottom-3 w-5 z-30 flex flex-col justify-between pointer-events-none"
      >
        {Array.from({ length: 8 }).map((_, idx) => (
          <div key={idx} className="flex items-center">
            <span className="w-4.5 h-2 rounded-full bg-gradient-to-b from-[#7B6E64] via-[#E5DED5] to-[#4A3E35] border border-[#3E322B]/70 shadow-xs block" />
          </div>
        ))}
      </div>

      {/* 0° Crisp Cream Ruled Inner Page with Layered Paper Edge Thickness */}
      <div className="planner-notebook relative z-10 rounded-xl pl-5 pr-3.5 py-3 transition-[transform,box-shadow] duration-200 group-hover:-translate-y-0.5">
        <div className="planner-ruled-lines min-h-[168px] flex flex-col justify-between">
          <div>
            {/* Centered Header matching reference */}
            <button
              type="button"
              data-testid="desk-object-planner"
              onClick={() => onExpand('schedule')}
              aria-label="展开完整行程笔记本"
              className="w-full text-center pb-1.5 border-b border-[#49382C]/14 cursor-pointer"
            >
              <span className="block font-serif text-[16px] font-bold text-[#3D2F26] leading-tight group-hover:text-[#B85E47] transition-colors">
                Planner
              </span>
              <span className="block text-[11px] font-medium text-[#705C4E] mt-0.5">
                {mapDayFilter === 'all'
                  ? '行程笔记本'
                  : `行程笔记本 · Day ${mapDayFilter}`}
              </span>
            </button>

            {/* Body: Multi-Day Summary in All-Days mode OR Focused Day Schedule */}
            {mapDayFilter === 'all' ? (
              <ul className="mt-2 space-y-1.5">
                {daySummaries.map((row) => (
                  <li key={row.day}>
                    <button
                      type="button"
                      onClick={() => onChangeMapDayFilter(row.day)}
                      className="w-full text-left text-[11.5px] leading-snug text-[#3D2F26] hover:text-[#B85E47] truncate cursor-pointer block"
                    >
                      <span className="font-mono font-bold text-[#49382C] mr-1">
                        DAY {row.day}:
                      </span>
                      <span>{row.text}</span>
                    </button>
                  </li>
                ))}
                {daySummaries.length === 0 && (
                  <li className="text-[11px] text-[#7B6756] py-3 text-center">
                    点击展开笔记本开始规划每日行程
                  </li>
                )}
              </ul>
            ) : (
              <ul className="mt-2 space-y-1.5">
                {focusedDayItems.slice(0, 4).map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => onExpand('schedule')}
                      className="w-full text-left text-[11.5px] leading-snug text-[#3D2F26] hover:text-[#B85E47] flex items-center gap-1.5 cursor-pointer"
                    >
                      <span className="font-mono text-[10.5px] font-bold text-[#B85E47] shrink-0 tabular-nums">
                        {item.time}
                      </span>
                      <span className="truncate font-medium">{item.title}</span>
                    </button>
                  </li>
                ))}
                {focusedDayItems.length === 0 && (
                  <li className="text-[11px] text-[#7B6756] py-3 text-center">
                    Day {mapDayFilter} 暂无日程，点击添加
                  </li>
                )}
              </ul>
            )}
          </div>

          {/* Bottom Discussion / Poll Status Pill */}
          <div className="mt-2.5 pt-1.5 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => onExpand('polls')}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#F2E9D8] border border-[#D8C4A4] hover:border-[#B85E47] text-[11px] font-medium text-[#5A493B] hover:text-[#B85E47] transition-colors cursor-pointer"
            >
              <MessageCircle className="w-3.5 h-3.5 text-[#7B6756]" />
              <span>
                {activePolls.length > 0
                  ? `${activePolls.length}条建议讨论中`
                  : '查看成员讨论与投票'}
              </span>
            </button>

            {mapDayFilter !== 'all' && (
              <button
                type="button"
                onClick={() => onChangeMapDayFilter('all')}
                className="text-[10.5px] font-semibold text-[#7B6756] hover:text-[#B85E47] cursor-pointer whitespace-nowrap"
              >
                全览
              </button>
            )}
          </div>
        </div>
      </div>
      </div>

      {/* Subtle Grounded Caption below Card */}
      <p className="mt-3 text-center text-[11px] font-semibold text-[#49382C] drop-shadow-[0_1px_2px_rgba(250,245,232,0.95)] pointer-events-none">
        点击展开行程本
      </p>
    </section>
  );
}
