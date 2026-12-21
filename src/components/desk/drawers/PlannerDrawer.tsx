import { StopRow } from '../StopRow';
import { isRealMode } from '../../../firebase/config';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  NotebookPen,
  Plus,
} from 'lucide-react';
import {
  buildGoogleMapsDirectionsUrl,
  getDeskDays,
} from '../../../utils/tripRules';
import type { DrawerProps } from '../DeskModuleDrawers';

function formatDayShortDate(startDate: string, day: number): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(startDate);
  if (!match) return `Day ${day}`;
  const d = new Date(
    Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]) + (day - 1))
  );
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(d.getUTCDate()).padStart(2, '0');
  return `${mm}.${dd}`;
}

export function PlannerDrawer({
  shell,
  availableDays,
  trip,
  role,
  currentMember,
  mapDayFilter,
  onChangeMapDayFilter,
  onClose,
  onOpenAddItem,
  onConfirmItem,
  onEditItem,
  onDeleteItem,
  onCancelProposal,
  onSetDayPrimaryItem,
  onUpdateDailyNote,
  onFocusMapItem,
}: DrawerProps) {
  const notebookDay = mapDayFilter === 'all' ? 0 : mapDayFilter;
  if (!shell) return null;
  const { originAnim, closeButton } = shell;

  const isLocked = trip.status === 'locked';

  const handleFlipDay = (nextDay: number) => {
    onChangeMapDayFilter(nextDay || 'all');
  };

  return shell.render(
    <div
      onClick={(e) => e.stopPropagation()}
      className={`${originAnim} w-full max-w-3xl max-h-[90dvh] leather-planner-cover p-1.5 sm:p-2 rounded-2xl shadow-[0_26px_64px_rgba(73,56,44,0.38)] flex flex-col`}
    >
      <div className="w-full flex-1 min-h-0 flex flex-col rounded-xl bg-[#FBF7EE] border border-[#49382C]/24 overflow-hidden">
      {/* Spiral Metal Rings Top Binding */}
      <div className="bg-[#EFE3CC] border-b border-[#D8C4A4] px-5 pt-2.5 pb-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-3 overflow-hidden" aria-hidden="true">
          {Array.from({ length: 12 }).map((_, i) => (
            <span
              key={i}
              className="w-3 h-6 rounded-full border-[3px] border-[#796452] bg-[#EBDBC2] shadow-[1px_2px_1px_#bba17e] shrink-0"
            />
          ))}
        </div>
        {closeButton}
      </div>

      <div className="px-3 py-1.5 border-b border-dashed border-[#49382C]/25 flex flex-wrap items-center justify-center sm:justify-between gap-2">
        <h2 className="hidden sm:inline-flex items-center gap-1.5 text-sm font-bold text-[#49382C]">
          <NotebookPen className="size-4" />
          每日行程与自由手记
        </h2>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              data-testid="notebook-prev-day"
              disabled={notebookDay === 0}
              onClick={() => handleFlipDay(notebookDay - 1)}
              className="min-h-11 px-2.5 rounded-lg bg-[#F5EDDC] border border-[#D8C4A4] text-xs font-bold text-[#49382C] disabled:opacity-40 inline-flex items-center gap-0.5 cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>上一页</span>
            </button>
            <select aria-label="选择行程天数" value={mapDayFilter}
              className="min-h-11 px-2 text-sm font-bold text-terracotta-dark cursor-pointer"
              onChange={e => onChangeMapDayFilter(e.target.value === 'all' ? 'all' : Number(e.target.value))}>
              <option value="all">全部</option>
              {availableDays.map(day => <option key={day} value={day}>Day {day}</option>)}
            </select>
            <button
              type="button"
              data-testid="notebook-next-day"
              disabled={notebookDay >= availableDays.length}
              onClick={() => handleFlipDay(notebookDay + 1)}
              className="min-h-11 px-2.5 rounded-lg bg-[#F5EDDC] border border-[#D8C4A4] text-xs font-bold text-[#49382C] disabled:opacity-40 inline-flex items-center gap-0.5 cursor-pointer"
            >
              <span>下一页</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
      </div>

      {/* Notebook Page Content */}
      <div key={mapDayFilter} className="planner-ruled-lines flex-1 overflow-y-auto px-3 py-2 sm:px-5 space-y-5">
        {getDeskDays(trip.items, trip.daysCount, mapDayFilter).map(({ day: notebookDay, stops: dayScheduleItems }) => (
          <section key={notebookDay} className="space-y-2">
            {/* Day page header */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Calendar className="w-4 h-4 text-[#B85E47]" />
                <h3 className="font-signature text-3xl font-bold text-[#49382C]">
                  Day {notebookDay} · {formatDayShortDate(trip.startDate, notebookDay)}
                </h3>
              </div>
              {isRealMode && dayScheduleItems.some(item => !item.cancelled) && (
                <a href={buildGoogleMapsDirectionsUrl(dayScheduleItems, trip.destination)}
                  target="_blank" rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center gap-1 text-xs font-bold text-terracotta-dark">
                  打开 Google 地图 <ExternalLink size={14} />
                </a>
              )}

              {!isLocked && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenAddItem(notebookDay);
                  }}
                  className="min-h-11 px-2.5 rounded-lg bg-[#49382C] text-[#FBF7EE] text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="size-3.5" />
                  <span>加景点</span>
                </button>
              )}
            </div>

            {/* Daily timeline */}
            {dayScheduleItems.length === 0 ? (
              <div className="rounded-xl bg-[#F5EDDC]/80 border border-dashed border-[#D8C4A4] p-5 text-center text-xs text-[#705C4E]">
                Day {notebookDay} 还没有安排具体站点。{!isLocked && '点击右上角「加景点」即可落点到地图。'}
              </div>
            ) : (
              <ol className="divide-y divide-dashed divide-[#BBA17E]">
                {dayScheduleItems.map(item => (
                  <li key={item.id}>
                    <StopRow item={item} trip={trip} role={role} memberId={currentMember.id}
                      onConfirmItem={onConfirmItem} onEditItem={onEditItem} onCancelProposal={onCancelProposal}
                      onDeleteItem={onDeleteItem} onSetDayPrimaryItem={onSetDayPrimaryItem}
                      onFocus={() => { onFocusMapItem(item.id, item.day); onClose(); }} />
                  </li>
                ))}
              </ol>
            )}

            {/* Freeform Daily Journal Note */}
            {mapDayFilter !== 'all' && <div className="rounded-xl bg-[#FAF3E3] border border-[#D8C4A4] p-3.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="planner-daily-note"
                  className="text-xs font-bold text-[#49382C] inline-flex items-center gap-1.5"
                >
                  <NotebookPen className="w-3.5 h-3.5 text-[#B85E47]" />
                  <span>Day {notebookDay} 自由文字记录与灵感草稿</span>
                </label>
                <span className="font-mono text-[10px] text-[#8A7462]">
                  实时本地保存
                </span>
              </div>
              <textarea
                id="planner-daily-note"
                data-testid="planner-daily-note-input"
                rows={3}
                disabled={isLocked}
                value={trip.dailyNotes?.[notebookDay] ?? ''}
                onChange={(e) =>
                  onUpdateDailyNote(notebookDay, e.target.value)
                }
                placeholder={`随手记下 Day ${notebookDay} 的穿搭建议、集合暗号、顺路小店或雨天备选方案...`}
                className="w-full rounded-lg bg-[#FBF7EE] border border-[#D8C4A4] p-2.5 text-xs sm:text-sm text-[#49382C] placeholder:text-[#96816F] leading-relaxed focus:outline-none focus:border-[#B85E47]"
              />
            </div>}
          </section>
        ))}
      </div>
      </div>
    </div>
  );
}
