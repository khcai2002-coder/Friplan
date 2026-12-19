import { useEffect, useMemo, useState } from 'react';
import { ConfirmChip, StampButton } from '../StampButton';
import { isRealMode } from '../../../firebase/config';
import {
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  MapPin,
  MessageCircle,
  NotebookPen,
  Pencil,
  Plus,
  Send,
  Star,
  ThumbsDown,
  ThumbsUp,
  Vote,
  X,
} from 'lucide-react';
import {
  canEditTimelineItem,
  extractTextSegments,
  formatCurrencyAmount,
  getMajorityThreshold,
  buildGoogleMapsDirectionsUrl,
  getMapDisplayItems,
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
  activeDrawer,
  plannerInitialMode = 'schedule',
  trip,
  role,
  currentMember,
  mapDayFilter,
  onChangeMapDayFilter,
  onClose,
  onOpenAddItem,
  onConfirmItem,
  onEditItem,
  onToggleItemCompleted,
  onSetDayPrimaryItem,
  onUpdateDailyNote,
  onFocusMapItem,
  onOpenNewPoll,
  onVote,
  onAddComment,
}: DrawerProps) {
  // Planner notebook states
  const [plannerMode, setPlannerMode] = useState<'schedule' | 'polls'>(
    plannerInitialMode
  );
  const notebookDay = mapDayFilter === 'all' ? 1 : Math.min(mapDayFilter, availableDays.length);
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});

  useEffect(() => {
    setPlannerMode(plannerInitialMode);
  }, [plannerInitialMode, activeDrawer]);

  const dayScheduleItems = useMemo(
    () => getMapDisplayItems(trip.items, notebookDay),
    [trip.items, notebookDay]
  );

  const primaryDayItemId = useMemo(() => {
    if (dayScheduleItems.length === 0) return null;
    const explicit = dayScheduleItems.find((it) => it.isDayPrimary);
    return (explicit ?? dayScheduleItems[0]).id;
  }, [dayScheduleItems]);

  if (!shell) return null;
  const { originAnim, closeButton } = shell;

  const isLocked = trip.status === 'locked';

  const activePolls = trip.polls.filter((p) => p.status === 'active');
  const endedPolls = trip.polls.filter((p) => p.status !== 'active');

  const discussionPolls = isRealMode ? [...activePolls, ...endedPolls] : activePolls;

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

      {/* Notebook Header & Mode Switch (每日行程与手记 / 讨论与24h投票) */}
      <div className="px-5 py-3 bg-[#FBF7EE] border-b border-dashed border-[#49382C]/18 flex flex-wrap items-center justify-between gap-2.5">
        <div className="inline-flex rounded-xl bg-[#F5EDDC] border border-[#D8C4A4] p-0.5">
          <button
            type="button"
            data-testid="planner-tab-schedule"
            onClick={() => setPlannerMode('schedule')}
            className={`min-h-11 px-3.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
              plannerMode === 'schedule'
                ? 'bg-[#49382C] text-[#FBF7EE]'
                : 'text-[#705C4E]'
            }`}
          >
            <NotebookPen className="w-3.5 h-3.5" />
            <span>每日行程与自由手记</span>
          </button>
          <button
            type="button"
            data-testid="planner-tab-polls"
            onClick={() => setPlannerMode('polls')}
            className={`min-h-11 px-3.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
              plannerMode === 'polls'
                ? 'bg-[#B85E47] text-[#FBF7EE]'
                : 'text-[#705C4E]'
            }`}
          >
            <Vote className="w-3.5 h-3.5" />
            <span>讨论与24h投票</span>
            {activePolls.length > 0 && (
              <span className="font-mono text-[10px] px-1.5 py-0.5 rounded-full bg-[#FBF7EE]/20">
                {activePolls.length}
              </span>
            )}
          </button>
        </div>

        {plannerMode === 'schedule' ? (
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
        ) : (
          !isLocked && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenNewPoll();
              }}
              className="min-h-[36px] px-3.5 rounded-xl bg-[#B85E47] text-[#FBF7EE] hover:bg-[#A04E39] text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>发起24h新提议</span>
            </button>
          )
        )}
      </div>

      {/* Notebook Page Content */}
      <div className="flex-1 overflow-y-auto p-5 bg-[repeating-linear-gradient(to_bottom,transparent_0px,transparent_31px,rgba(73,56,44,0.06)_31px,rgba(73,56,44,0.06)_32px)]">
        {plannerMode === 'schedule' ? (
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
              {isRealMode && dayScheduleItems.length > 0 && (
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
                  const { Icon, colorClass } = resolveItineraryIcon(item.category, item.icon);
                  const readOnly = isRealMode && !!item.fromPollId;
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
                          {readOnly ? <span className="shrink-0 text-xs">已采纳 · 只读</span> : item.confirmed === false ? (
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

                        {!readOnly && <div className="flex flex-wrap items-center gap-2 mt-2">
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
        ) : (
          /* ==================== 24H POLLS & DISCUSSION PAGE ==================== */
          <div className="space-y-4">
            {isRealMode && (
              <p role="status" className="text-xs text-[#705C4E]">
                {trip.pollSync === 'synced' ? `已同步 · ${discussionPolls.length} 个提议`
                  : trip.pollSync === 'error' ? '投票同步失败' : '正在同步提议…'}
              </p>
            )}
            {discussionPolls.length === 0 ? (
              (!isRealMode || trip.pollSync === 'synced') &&
              <div className="rounded-xl bg-[#F5EDDC]/80 border border-dashed border-[#D8C4A4] p-6 text-center space-y-2">
                <p className="font-serif text-base font-bold text-[#49382C]">
                  当前没有进行中的 24 小时行程投票
                </p>
                <p className="text-xs text-[#7C6552]">
                  任何同行旅伴都可以发起新提议，超过半数赞成（≥{getMajorityThreshold(trip.members.length)}
                  票）将自动写入路线图与预算收据。
                </p>
              </div>
            ) : (
              discussionPolls.map((poll) => {
                const majorityThreshold = getMajorityThreshold(poll.memberCount);
                const yesCount = poll.yesVoterIds.length;
                const noCount = poll.noVoterIds.length;
                const votedYes = poll.yesVoterIds.includes(currentMember.id);
                const votedNo = poll.noVoterIds.includes(currentMember.id);
                const pct = Math.min(
                  100,
                  Math.round((yesCount / majorityThreshold) * 100)
                );
                const draft = commentDrafts[poll.id] ?? '';

                return (
                  <article
                    key={poll.id}
                    data-testid={`poll-card-${poll.id}`}
                    className="rounded-xl bg-[#FBF7EE] border border-[#D8C4A4] p-4 space-y-3 shadow-xs"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-1.5 text-[11px] font-mono text-[#B85E47] font-bold">
                          <span>
                            Day {poll.day} · {poll.time}
                          </span>
                          <span>•</span>
                          <span>{poll.category}</span>
                          <span>•</span>
                          <span>{poll.proposerName} 提议</span>
                        </div>
                        <h3 className="font-serif text-base font-bold text-[#49382C] mt-0.5">
                          {poll.title}
                        </h3>
                        <p className="text-xs text-[#705C4E] mt-0.5">
                          {poll.location} · 估算{' '}
                          {formatCurrencyAmount(
                            poll.currency,
                            poll.costAmount
                          )}
                        </p>
                      </div>
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FAECE7] text-[#B85E47] font-mono text-[11px] font-bold tabular-nums">
                        {poll.status === 'loading' ? '等待投票数据' : poll.status === 'active' ? (
                          <>
                            <Clock className="w-3 h-3" />
                            <span>投票中 · 剩余 {poll.remainingHours}h {poll.remainingMinutes}m</span>
                          </>
                        ) : poll.status === 'adopted' ? '已采纳'
                          : poll.status === 'expired' ? '已结束 (超时)' : '已结束 (未通过)'}
                      </span>
                    </div>

                    {poll.description && (
                      <p className="text-xs text-[#5E4A3D] leading-relaxed bg-[#F5EDDC]/65 rounded-lg p-2.5 break-words [overflow-wrap:anywhere]">
                        {poll.description}
                      </p>
                    )}

                    {/* Majority Progress */}
                    {!poll.votesPending && <div className="space-y-1">
                      <div className="flex items-center justify-between text-[11px] font-mono tabular-nums">
                        <span className="text-[#5C7756] font-bold">
                          赞成 {yesCount} / {majorityThreshold} 票
                          {poll.status === 'active' && ` · 还需 ${majorityThreshold - yesCount} 票自动采纳`}
                        </span>
                        <span className="text-[#8A7462]">反对 {noCount}</span>
                      </div>
                      <div className="h-2 rounded-full bg-[#EFE3CC] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#5C7756] transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>}

                    {/* Vote Buttons */}
                    {poll.status === 'active' && <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={isLocked}
                        data-testid={`poll-vote-yes-${poll.id}`}
                        onClick={() => onVote(poll.id, 'yes')}
                        className={`flex-1 min-h-[38px] px-3 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer border ${
                          votedYes
                            ? 'bg-[#5C7756] border-[#5C7756] text-[#FBF7EE]'
                            : 'bg-[#EDF3E7] border-[#A9B99A] text-[#3A4D36] hover:bg-[#DFEBD5]'
                        }`}
                      >
                        <ThumbsUp className="w-3.5 h-3.5" />
                        <span>{isRealMode ? '同意' : '赞成加入'} ({yesCount})</span>
                      </button>

                      <button
                        type="button"
                        disabled={isLocked}
                        data-testid={`poll-vote-no-${poll.id}`}
                        onClick={() => onVote(poll.id, 'no')}
                        className={`flex-1 min-h-[38px] px-3 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer border ${
                          votedNo
                            ? 'bg-[#B85E47] border-[#B85E47] text-[#FBF7EE]'
                            : 'bg-[#F5EDDC] border-[#D8C4A4] text-[#705C4E] hover:border-[#B85E47]'
                        }`}
                      >
                        <ThumbsDown className="w-3.5 h-3.5" />
                        <span>{isRealMode ? '反对' : '暂不考虑'} ({noCount})</span>
                      </button>
                    </div>}

                    {/* Comments */}
                    <div className="pt-2 border-t border-dashed border-[#49382C]/14 space-y-2">
                      <div className="flex items-center gap-1 text-[11px] font-bold text-[#705C4E]">
                        <MessageCircle className="w-3 h-3" />
                        <span>旅伴讨论 ({poll.comments.length})</span>
                      </div>
                      {poll.comments.map((c) => (
                        <div
                          key={c.id}
                          className="text-xs text-[#49382C] bg-[#F5EDDC]/60 rounded-lg px-2.5 py-1.5"
                        >
                          <span className="font-bold mr-1.5">
                            {c.authorName}
                          </span>
                          <span className="text-[10px] text-[#8A7462] mr-1.5">
                            {typeof c.createdAt === 'number' ? new Date(c.createdAt).toLocaleString('zh-CN') : c.createdAt}
                          </span>
                          <span className="[overflow-wrap:anywhere]">{c.content}</span>
                        </div>
                      ))}
                      {!isLocked && (
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            if (!draft.trim()) return;
                            onAddComment(poll.id, draft.trim());
                            setCommentDrafts((prev) => ({
                              ...prev,
                              [poll.id]: '',
                            }));
                          }}
                          className="flex items-center gap-1.5"
                        >
                          <input
                            type="text"
                            maxLength={isRealMode ? 500 : undefined}
                            value={draft}
                            onChange={(e) =>
                              setCommentDrafts((prev) => ({
                                ...prev,
                                [poll.id]: e.target.value,
                              }))
                            }
                            placeholder="补充一句讨论意见..."
                            className="flex-1 min-h-[34px] px-2.5 rounded-lg bg-[#F5EDDC] border border-[#D8C4A4] text-xs text-[#49382C] focus:outline-none focus:border-[#B85E47]"
                          />
                          <button
                            type="submit"
                            aria-label="发送讨论"
                            className="min-h-[34px] px-3 rounded-lg bg-[#49382C] text-[#FBF7EE] text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Send className="w-3 h-3" />
                          </button>
                        </form>
                      )}
                    </div>
                  </article>
                );
              })
            )}

            {!isRealMode && endedPolls.length > 0 && (
              <div className="space-y-2 pt-2">
                <p className="font-mono text-[10px] tracking-[0.16em] text-[#8A7462] uppercase">
                  已结束决议 ({endedPolls.length})
                </p>
                {endedPolls.map((p) => (
                  <div
                    key={p.id}
                    className="rounded-xl bg-[#F2F6EE] border border-[#A9B99A] px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-[#3A4D36] truncate">
                        {p.title}
                      </p>
                      <p className="text-[11px] text-[#5C7756]">
                        Day {p.day} · {p.location}
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1 font-bold text-[#5C7756] shrink-0">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>
                        {p.status === 'adopted' ? '已自动采纳' : p.status === 'expired' ? '超时' : '未通过'}
                      </span>
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
      </div>
    </div>
  );
}
