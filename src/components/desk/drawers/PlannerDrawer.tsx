import { useMemo } from 'react';
import { ConfirmChip, StampButton } from '../StampButton';
import { AdoptedActions, AdoptedTag } from '../AdoptedStop';
import { isRealMode } from '../../../firebase/config';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  MapPin,
  NotebookPen,
  Pencil,
  Plus,
  Star,
} from 'lucide-react';
import {
  canEditTimelineItem,
  extractTextSegments,
  formatCurrencyAmount,
  buildGoogleMapsDirectionsUrl,
  sortItineraryItems,
} from '../../../utils/tripRules';
import { resolveItineraryIcon } from '../../ItineraryIcons';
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
  onCancelProposal,
  onToggleItemCompleted,
  onSetDayPrimaryItem,
  onUpdateDailyNote,
  onFocusMapItem,
}: DrawerProps) {
  const notebookDay = mapDayFilter === 'all' ? 1 : Math.min(mapDayFilter, availableDays.length);
  const dayScheduleItems = useMemo(
    () => sortItineraryItems(trip.items.filter(item => item.day === notebookDay)),
    [trip.items, notebookDay]
  );

  const primaryDayItemId = useMemo(() => {
    const stops = dayScheduleItems.filter(item => !item.cancelled);
    return (stops.find(item => item.isDayPrimary) ?? stops[0])?.id;
  }, [dayScheduleItems]);

  if (!shell) return null;
  const { originAnim, closeButton } = shell;

  const isLocked = trip.status === 'locked';

  const handleFlipDay = (nextDay: number) => {
    const clamped = Math.max(1, Math.min(availableDays.length, nextDay));
    onChangeMapDayFilter(clamped);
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
              className="w-3.5 h-3.5 rounded-full border-[2px] border-[#6A584C] bg-[#F5EDDC] shadow-inner shrink-0"
            />
          ))}
        </div>
        {closeButton}
      </div>

      <div className="px-5 py-3 bg-[#FBF7EE] border-b border-dashed border-[#49382C]/18 flex flex-wrap items-center justify-between gap-2.5">
        <h2 className="inline-flex items-center gap-1.5 text-sm font-bold text-[#49382C]">
          <NotebookPen className="size-4" />
          每日行程与自由手记
        </h2>
          <div className="ml-auto flex items-center gap-1.5">
            <button
              type="button"
              data-testid="notebook-prev-day"
              disabled={notebookDay <= 1}
              onClick={() => handleFlipDay(notebookDay - 1)}
              className="min-h-11 px-2.5 rounded-lg bg-[#F5EDDC] border border-[#D8C4A4] text-xs font-bold text-[#49382C] disabled:opacity-40 inline-flex items-center gap-0.5 cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>上一页</span>
            </button>
            <span className="font-mono text-xs font-bold text-terracotta-dark px-2 tabular-nums">
              Day {notebookDay} / {availableDays.length}
            </span>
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
      <div className="flex-1 overflow-y-auto p-5 bg-[repeating-linear-gradient(to_bottom,transparent_0px,transparent_31px,rgba(73,56,44,0.06)_31px,rgba(73,56,44,0.06)_32px)]">
          <div className="space-y-4">
            {/* Day page header */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Calendar className="w-4 h-4 text-[#B85E47]" />
                <h3 className="font-serif text-lg font-bold text-[#49382C]">
                  Day {notebookDay} ·{' '}
                  {formatDayShortDate(trip.startDate, notebookDay)} 行程规划
                </h3>
              </div>
              {isRealMode && primaryDayItemId && (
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
              <ol className="-mx-2 sm:mx-0">
                {dayScheduleItems.map((item) => {
                  if (item.cancelled) return (
                    <li key={item.id} className="mb-3 flex items-center gap-3 rounded-xl border border-dashed border-[#D8C4A4] bg-[#FBF7EE] p-3 text-sm text-[#705C4E]">
                      <del className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                        <time className="font-mono">{item.time}</time> {item.title} · {item.location}
                      </del>
                      <AdoptedTag item={item} />
                    </li>
                  );
                  const { Icon, colorClass } = resolveItineraryIcon(item.category, item.icon);
                  const isPrimary = item.id === primaryDayItemId;
                  const segments = extractTextSegments(item.description);
                  const note = segments
                    .filter((segment) => segment.type === 'text')
                    .map((segment) => segment.text)
                    .join(' ')
                    .trim();
                  const links = segments.filter((segment) => segment.type === 'link');

                  return (
                    <li key={item.id} className="group flex gap-2 sm:gap-3">
                      <time className="mt-6 w-10 shrink-0 text-right font-mono text-xs font-bold text-terracotta-dark sm:w-14 sm:text-sm">
                        {item.time}
                      </time>
                      <div aria-hidden="true" className="relative w-3 shrink-0">
                        <span className="absolute left-1/2 top-8 h-full -translate-x-1/2 border-l-2 border-[#D8C4A4] group-last:hidden" />
                        <span className={`absolute top-8 -translate-y-1/2 size-3 rounded-full border-2 border-[#FBF7EE] ring-1 ${
                          item.completed ? 'bg-[#386340] ring-[#386340]' : 'bg-[#B85E47] ring-[#B85E47]'
                        }`} />
                      </div>

                      <article
                        className={`mb-3 min-w-0 flex-1 rounded-xl border p-2.5 shadow-xs group-last:mb-0 [overflow-wrap:anywhere] ${
                          item.completed
                            ? 'border-[#A9B99A] bg-[#F2F6EE]'
                            : item.confirmed === false
                              ? 'border-dashed border-[#B85E47] bg-[#FBF7EE] opacity-70'
                              : 'border-[#D8C4A4] bg-[#FBF7EE]'
                        }`}
                      >
                        <div className="flex items-start gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              onFocusMapItem(item.id, item.day);
                              onClose();
                            }}
                            className="flex min-h-11 min-w-0 flex-1 items-center gap-2 text-left text-sm font-bold text-[#49382C] hover:text-terracotta-dark cursor-pointer sm:text-base"
                          >
                            <span className={`grid size-10 shrink-0 place-items-center rounded-xl border ${colorClass}`}>
                              <Icon className="size-5" />
                              <span className="sr-only">{item.category}</span>
                            </span>
                            <span>{item.title}</span>
                          </button>
                          {item.fromPollId ? <AdoptedTag item={item} /> : item.confirmed === false ? (
                            <ConfirmChip disabled={!canEditTimelineItem(role, trip.status, item.addedBy, currentMember.id)}
                              onConfirm={() => onConfirmItem(item)} />
                          ) : (
                            <StampButton
                              completed={!!item.completed}
                              disabled={isLocked}
                              onToggle={() => onToggleItemCompleted(item.id)}
                            />
                          )}
                        </div>

                        <p className="mt-1 flex items-start gap-1 text-xs leading-5 text-[#705C4E]">
                          <MapPin className="mt-0.5 size-3.5 shrink-0" />
                          <span>{item.location}</span>
                        </p>
                        {item.addedBy && (
                          <p className="mt-1 text-xs text-[#705C4E]">
                            {trip.members.find(member => member.id === item.addedBy)?.name ?? '旅伴'} 添加
                          </p>
                        )}
                        {note && (
                          <p className="mt-1 line-clamp-2 text-xs leading-5 text-[#5E4A3D]">{note}</p>
                        )}

                        <div className="mt-2 flex flex-wrap items-center gap-2 text-xs font-semibold">
                          <span className="rounded-md bg-[#F5EDDC] px-2 py-1 text-[#49382C]">
                            估算 <span className="font-mono">{formatCurrencyAmount(item.currency, item.costAmount)}</span>
                          </span>
                          {links.map(({ url, platform }, index) => (
                            <a
                              key={index}
                              href={url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex min-h-11 items-center gap-1 rounded-full border border-[#A5C6CC] bg-[#E8F1F2] px-2.5 text-[#34595F] hover:underline"
                            >
                              <ExternalLink className="size-3.5" />
                              {platform}
                            </a>
                          ))}
                        </div>

                        {item.fromPollId ? (
                          <AdoptedActions trip={trip} item={item} memberId={currentMember.id}
                            onEditItem={onEditItem} onCancelProposal={onCancelProposal} />
                        ) : <div className="flex flex-wrap items-center gap-2 mt-2">
                          <button
                            type="button"
                            data-testid={`set-day-primary-${item.id}`}
                            disabled={isLocked}
                            onClick={() =>
                              onSetDayPrimaryItem(item.day, item.id)
                            }
                            className={`min-h-11 px-2.5 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                              isPrimary
                                ? 'bg-[#FAECE7] text-terracotta-dark border border-[#B85E47]/40'
                                : 'bg-[#F5EDDC] text-[#705C4E] border border-[#D8C4A4] hover:border-[#B85E47] hover:text-terracotta-dark'
                            }`}
                          >
                            <Star
                              className={`w-3 h-3 ${
                                isPrimary ? 'fill-[#B85E47]' : ''
                              }`}
                            />
                            <span>
                              {isPrimary
                                ? '当前为全览地图该日主位置'
                                : '设为当天地图主位置'}
                            </span>
                          </button>

                          {canEditTimelineItem(role, trip.status, item.addedBy, currentMember.id) && (
                            <button
                              type="button"
                              onClick={() => onEditItem(item)}
                              className="min-h-11 px-2.5 rounded-lg bg-[#FBF7EE] border border-[#D8C4A4] text-[11px] font-semibold text-[#49382C] hover:border-[#B85E47] inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Pencil className="w-3 h-3" />
                              <span>编辑</span>
                            </button>
                          )}
                        </div>}
                      </article>
                    </li>
                  );
                })}
              </ol>
            )}

            {/* Freeform Daily Journal Note */}
            <div className="rounded-xl bg-[#FAF3E3] border border-[#D8C4A4] p-3.5 space-y-2">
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
            </div>
          </div>
      </div>
      </div>
    </div>
  );
}
