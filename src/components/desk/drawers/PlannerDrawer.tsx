import { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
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
import type { ItineraryCategory } from '../../../types/trip';
import { DESTINATION_PRESETS } from '../../../data/mockTrips';
import {
  canEditTimelineItem,
  formatCurrencyAmount,
  getMajorityThreshold,
  sortItineraryItems,
} from '../../../utils/tripRules';
import { resolveItineraryIcon } from '../../ItineraryIcons';
import type { PendingSearchPlace } from '../LiveMap';
import type { DrawerProps } from '../DeskModuleDrawers';

const PLAN_CATEGORIES: ItineraryCategory[] = [
  '景点',
  '餐饮',
  '咖啡馆',
  '交通',
  '购物',
  '住宿',
  '活动',
  '机场',
  '其他',
];

const PLAN_CURRENCIES = ['EUR', 'CNY', 'JPY', 'MYR', 'USD'] as const;

function inferCategoryFromIcon(icon?: PendingSearchPlace['icon']): ItineraryCategory {
  switch (icon) {
    case 'plane':
      return '机场';
    case 'bed':
      return '住宿';
    case 'utensils':
      return '餐饮';
    case 'coffee':
      return '咖啡馆';
    case 'train':
      return '交通';
    case 'shopping':
      return '购物';
    case 'compass':
      return '活动';
    case 'camera':
    case 'ticket':
      return '景点';
    default:
      return '景点';
  }
}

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
  pendingSearchPlace = null,
  onClearPendingSearchPlace,
  trip,
  role,
  currentMember,
  mapDayFilter,
  onChangeMapDayFilter,
  onClose,
  onOpenAddItem,
  onSaveDirectItem,
  onSubmitPollProposal,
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
  const [notebookDay, setNotebookDay] = useState<number>(
    mapDayFilter === 'all' ? 1 : mapDayFilter
  );
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});

  // Notebook inline Plan Setup form state (when triggered from Map Location Search)
  const [planTitle, setPlanTitle] = useState('');
  const [planLocation, setPlanLocation] = useState('');
  const [planDay, setPlanDay] = useState<number>(1);
  const [planTime, setPlanTime] = useState('14:00');
  const [planCategory, setPlanCategory] = useState<ItineraryCategory>('景点');
  const [planCost, setPlanCost] = useState('0');
  const [planCurrency, setPlanCurrency] = useState('EUR');
  const [planConfirmed, setPlanConfirmed] = useState(true);
  const [planNote, setPlanNote] = useState('');

  useEffect(() => {
    setPlannerMode(plannerInitialMode);
  }, [plannerInitialMode, activeDrawer]);

  useEffect(() => {
    if (mapDayFilter !== 'all') {
      setNotebookDay(mapDayFilter);
    }
  }, [mapDayFilter]);

  useEffect(() => {
    if (!pendingSearchPlace) return;
    const defaultCurr =
      DESTINATION_PRESETS.find((p) =>
        trip.destination.includes(p.city) || trip.destination.includes(p.country)
      )?.defaultCurrency ??
      trip.items[0]?.currency ??
      'EUR';
    const targetDay = mapDayFilter === 'all' ? notebookDay : mapDayFilter;
    setPlanTitle(pendingSearchPlace.name);
    setPlanLocation(pendingSearchPlace.area);
    setPlanDay(targetDay);
    setPlanTime('14:30');
    setPlanCategory(inferCategoryFromIcon(pendingSearchPlace.icon));
    setPlanCost('120');
    setPlanCurrency(defaultCurr);
    setPlanConfirmed(true);
    setPlanNote('');
    setPlannerMode('schedule');
  }, [pendingSearchPlace, trip.destination, trip.items, mapDayFilter, notebookDay]);

  const dayScheduleItems = useMemo(
    () => sortItineraryItems(trip.items).filter((it) => it.day === notebookDay),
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
  const canEdit = canEditTimelineItem(role, trip.status);

  const activePolls = trip.polls.filter((p) => p.status === 'active');
  const endedPolls = trip.polls.filter((p) => p.status !== 'active');
  const majorityThreshold = getMajorityThreshold(trip.members.length);

  const handleFlipDay = (nextDay: number) => {
    const clamped = Math.max(1, Math.min(availableDays.length, nextDay));
    setNotebookDay(clamped);
    onChangeMapDayFilter(clamped);
  };

  const handleSubmitNotebookPlan = (mode: 'direct' | 'poll') => {
    if (!pendingSearchPlace || isLocked) return;
    const cleanedTitle = planTitle.trim() || pendingSearchPlace.name;
    const cleanedLoc = planLocation.trim() || pendingSearchPlace.area;
    const parsedCost = Math.max(0, Number(planCost) || 0);

    if (mode === 'direct') {
      onSaveDirectItem({
        day: planDay,
        time: planTime || '14:00',
        title: cleanedTitle,
        location: cleanedLoc,
        description:
          planNote.trim() || `从地图搜索加入 Day ${planDay} 行程计划。`,
        costAmount: parsedCost,
        currency: planCurrency,
        lat: pendingSearchPlace.lat,
        lng: pendingSearchPlace.lng,
        category: planCategory,
        icon: pendingSearchPlace.icon,
        confirmed: planConfirmed,
        completed: false,
      });
      setNotebookDay(planDay);
      onChangeMapDayFilter(planDay);
      onClearPendingSearchPlace?.();
      return;
    }

    onSubmitPollProposal({
      title: cleanedTitle,
      day: planDay,
      time: planTime || '14:00',
      location: cleanedLoc,
      description:
        planNote.trim() || `从地图搜索发起 24 小时旅伴投票。`,
      costAmount: parsedCost,
      currency: planCurrency,
      category: planCategory,
      icon: pendingSearchPlace.icon,
      lat: pendingSearchPlace.lat,
      lng: pendingSearchPlace.lng,
    });
    setPlannerMode('polls');
    onClearPendingSearchPlace?.();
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
            className={`min-h-[36px] px-3.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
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
            className={`min-h-[36px] px-3.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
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
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              data-testid="notebook-prev-day"
              disabled={notebookDay <= 1}
              onClick={() => handleFlipDay(notebookDay - 1)}
              className="min-h-[34px] px-2.5 rounded-lg bg-[#F5EDDC] border border-[#D8C4A4] text-xs font-bold text-[#49382C] disabled:opacity-40 inline-flex items-center gap-0.5 cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>上一页</span>
            </button>
            <span className="font-mono text-xs font-bold text-[#B85E47] px-2 tabular-nums">
              Day {notebookDay} / {availableDays.length}
            </span>
            <button
              type="button"
              data-testid="notebook-next-day"
              disabled={notebookDay >= availableDays.length}
              onClick={() => handleFlipDay(notebookDay + 1)}
              className="min-h-[34px] px-2.5 rounded-lg bg-[#F5EDDC] border border-[#D8C4A4] text-xs font-bold text-[#49382C] disabled:opacity-40 inline-flex items-center gap-0.5 cursor-pointer"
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
            {/* Map-Search Linked Plan Setup Panel */}
            {pendingSearchPlace && !isLocked && (
              <div
                data-testid="notebook-plan-setup-card"
                className="rounded-xl bg-[#FAF1DE] border-2 border-[#B85E47]/45 p-4 space-y-3 shadow-sm"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-mono text-[10px] font-bold tracking-[0.16em] text-[#B85E47] uppercase">
                      MAP SEARCH → NOTEBOOK PLANNER
                    </p>
                    <h3 className="font-serif text-base font-bold text-[#3E2F25]">
                      新地点计划设置 · 直接写入日程或发起投票
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => onClearPendingSearchPlace?.()}
                    aria-label="关闭新地点计划设置"
                    className="w-7 h-7 rounded-lg hover:bg-[#ECE0C7] text-[#705C4E] flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label
                      htmlFor="nb-plan-title"
                      className="block text-[10.5px] font-bold text-[#705C4E] mb-1"
                    >
                      地点 / 活动名称
                    </label>
                    <input
                      id="nb-plan-title"
                      data-testid="nb-plan-title-input"
                      type="text"
                      value={planTitle}
                      onChange={(e) => setPlanTitle(e.target.value)}
                      className="w-full h-9 px-2.5 rounded-lg bg-[#FCF8EE] border border-[#D8C4A4] text-xs font-semibold text-[#3E2F25]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="nb-plan-location"
                      className="block text-[10.5px] font-bold text-[#705C4E] mb-1"
                    >
                      区域 / 地址
                    </label>
                    <input
                      id="nb-plan-location"
                      type="text"
                      value={planLocation}
                      onChange={(e) => setPlanLocation(e.target.value)}
                      className="w-full h-9 px-2.5 rounded-lg bg-[#FCF8EE] border border-[#D8C4A4] text-xs text-[#3E2F25]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <div>
                    <label
                      htmlFor="nb-plan-day"
                      className="block text-[10.5px] font-bold text-[#705C4E] mb-1"
                    >
                      安排到第几天
                    </label>
                    <select
                      id="nb-plan-day"
                      data-testid="nb-plan-day-select"
                      value={planDay}
                      onChange={(e) => setPlanDay(Number(e.target.value))}
                      className="w-full h-9 px-2 rounded-lg bg-[#FCF8EE] border border-[#D8C4A4] text-xs font-mono font-bold text-[#3E2F25]"
                    >
                      {availableDays.map((d) => (
                        <option key={d} value={d}>
                          Day {d}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="nb-plan-time"
                      className="block text-[10.5px] font-bold text-[#705C4E] mb-1"
                    >
                      时间
                    </label>
                    <input
                      id="nb-plan-time"
                      type="time"
                      value={planTime}
                      onChange={(e) => setPlanTime(e.target.value)}
                      className="w-full h-9 px-2 rounded-lg bg-[#FCF8EE] border border-[#D8C4A4] text-xs font-mono text-[#3E2F25]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="nb-plan-category"
                      className="block text-[10.5px] font-bold text-[#705C4E] mb-1"
                    >
                      地点分类
                    </label>
                    <select
                      id="nb-plan-category"
                      value={planCategory}
                      onChange={(e) =>
                        setPlanCategory(e.target.value as ItineraryCategory)
                      }
                      className="w-full h-9 px-2 rounded-lg bg-[#FCF8EE] border border-[#D8C4A4] text-xs font-semibold text-[#3E2F25]"
                    >
                      {PLAN_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="nb-plan-cost"
                      className="block text-[10.5px] font-bold text-[#705C4E] mb-1"
                    >
                      预估预算
                    </label>
                    <div className="flex items-center gap-1">
                      <input
                        id="nb-plan-cost"
                        data-testid="nb-plan-cost-input"
                        type="number"
                        min={0}
                        value={planCost}
                        onChange={(e) => setPlanCost(e.target.value)}
                        className="w-full h-9 px-2 rounded-lg bg-[#FCF8EE] border border-[#D8C4A4] text-xs font-mono text-[#3E2F25]"
                      />
                      <select
                        aria-label="选择币种"
                        value={planCurrency}
                        onChange={(e) => setPlanCurrency(e.target.value)}
                        className="h-9 px-1.5 rounded-lg bg-[#FCF8EE] border border-[#D8C4A4] text-[11px] font-mono font-bold text-[#3E2F25]"
                      >
                        {PLAN_CURRENCIES.map((cur) => (
                          <option key={cur} value={cur}>
                            {cur}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#49382C] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={planConfirmed}
                      onChange={(e) => setPlanConfirmed(e.target.checked)}
                      className="accent-[#5C7756]"
                    />
                    <span>已确认地点（取消勾选则在地图显示半透明待定贴纸）</span>
                  </label>
                </div>

                <input
                  type="text"
                  value={planNote}
                  onChange={(e) => setPlanNote(e.target.value)}
                  placeholder="备注或贴入小红书 / Instagram 攻略链接..."
                  className="w-full h-9 px-2.5 rounded-lg bg-[#FCF8EE] border border-[#D8C4A4] text-xs text-[#3E2F25]"
                />

                <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    data-testid="notebook-plan-submit-poll"
                    onClick={() => handleSubmitNotebookPlan('poll')}
                    className="min-h-[38px] px-3.5 rounded-xl bg-[#FCF8EE] border border-[#49382C]/25 text-xs font-bold text-[#49382C] hover:border-[#B85E47] hover:text-[#B85E47] cursor-pointer"
                  >
                    发起 24h 投票
                  </button>
                  <button
                    type="button"
                    data-testid="notebook-plan-save-direct"
                    onClick={() => handleSubmitNotebookPlan('direct')}
                    className="min-h-[38px] px-4 rounded-xl bg-[#B85E47] hover:bg-[#A04E39] text-[#FBF7EE] text-xs font-bold cursor-pointer"
                  >
                    加入日程并落点地图
                  </button>
                </div>
              </div>
            )}

            {/* Day Page Header + Quick Day Tabs */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Calendar className="w-4 h-4 text-[#B85E47]" />
                <h3 className="font-serif text-lg font-bold text-[#49382C]">
                  Day {notebookDay} ·{' '}
                  {formatDayShortDate(trip.startDate, notebookDay)} 行程规划
                </h3>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {availableDays.map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => handleFlipDay(d)}
                    className={`px-2.5 py-1 rounded-md font-mono text-[11px] font-bold cursor-pointer shrink-0 ${
                      notebookDay === d
                        ? 'bg-[#B85E47] text-[#FBF7EE]'
                        : 'bg-[#F5EDDC] text-[#705C4E] border border-[#D8C4A4]'
                    }`}
                  >
                    D{d}
                  </button>
                ))}
                {!isLocked && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenAddItem();
                    }}
                    className="min-h-[30px] px-2.5 rounded-lg bg-[#49382C] text-[#FBF7EE] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Plus className="w-3 h-3 shrink-0" />
                    <span>加景点</span>
                  </button>
                )}
              </div>
            </div>

            {/* Day Items List with "Set as Day's Map Primary Anchor" Toggle */}
            <div className="space-y-2.5">
              {dayScheduleItems.length === 0 ? (
                <div className="rounded-xl bg-[#F5EDDC]/80 border border-dashed border-[#D8C4A4] p-5 text-center text-xs text-[#7C6552]">
                  Day {notebookDay} 还没有安排具体站点，点击右上角「加景点」即可落点到地图。
                </div>
              ) : (
                dayScheduleItems.map((item) => {
                  const iconOpt = resolveItineraryIcon(
                    item.category,
                    item.icon
                  );
                  const IconComp = iconOpt.Icon;
                  const isPrimary = item.id === primaryDayItemId;
                  return (
                    <div
                      key={item.id}
                      className={`rounded-xl border p-3 bg-[#FBF7EE]/95 transition-colors ${
                        item.completed
                          ? 'border-[#A9B99A] bg-[#F2F6EE]/90'
                          : item.confirmed === false
                            ? 'border-dashed border-[#B85E47]/45 bg-[#FBF7EE]/80'
                            : 'border-[#D8C4A4]'
                      }`}
                    >
                      <div className="flex items-start gap-2.5">
                        <button
                          type="button"
                          disabled={isLocked}
                          onClick={() => onToggleItemCompleted(item.id)}
                          aria-label={
                            item.completed ? '取消打卡' : '盖绿色打卡印章'
                          }
                          className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 cursor-pointer ${
                            item.completed
                              ? 'bg-[#5C7756] border-[#5C7756] text-[#FBF7EE]'
                              : 'bg-[#FBF7EE] border-[#49382C]/35 hover:border-[#5C7756]'
                          }`}
                        >
                          {item.completed && (
                            <Check className="w-3.5 h-3.5 stroke-[3]" />
                          )}
                        </button>

                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-mono text-xs font-bold text-[#B85E47] tabular-nums">
                              {item.time}
                            </span>
                            <span
                              className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-semibold border ${iconOpt.colorClass}`}
                            >
                              <IconComp className="w-2.5 h-2.5" />
                              <span>{item.category}</span>
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                onFocusMapItem(item.id, item.day);
                                onClose();
                              }}
                              className={`text-sm font-bold text-left hover:text-[#B85E47] cursor-pointer ${
                                item.completed
                                  ? 'line-through text-[#5A6D55]'
                                  : 'text-[#49382C]'
                              }`}
                            >
                              {item.title}
                            </button>
                            {item.confirmed === false && (
                              <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#FAECE7] text-[#B85E47]">
                                待确认
                              </span>
                            )}
                          </div>

                          <p className="text-xs text-[#705C4E] mt-1">
                            {item.location} · 估算{' '}
                            <span className="font-mono font-semibold text-[#49382C]">
                              {formatCurrencyAmount(
                                item.currency,
                                item.costAmount
                              )}
                            </span>
                          </p>

                          {item.description && (
                            <p className="text-xs text-[#5E4A3D] mt-1 leading-relaxed break-words [overflow-wrap:anywhere]">
                              {item.description}
                            </p>
                          )}

                          <div className="flex flex-wrap items-center gap-2 mt-2">
                            <button
                              type="button"
                              data-testid={`set-day-primary-${item.id}`}
                              disabled={isLocked}
                              onClick={() =>
                                onSetDayPrimaryItem(item.day, item.id)
                              }
                              className={`min-h-[28px] px-2.5 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                                isPrimary
                                  ? 'bg-[#FAECE7] text-[#B85E47] border border-[#B85E47]/40'
                                  : 'bg-[#F5EDDC] text-[#705C4E] border border-[#D8C4A4] hover:border-[#B85E47] hover:text-[#B85E47]'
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

                            {canEdit && (
                              <button
                                type="button"
                                onClick={() => {
                                  onClose();
                                  onEditItem(item);
                                }}
                                className="min-h-[28px] px-2.5 rounded-lg bg-[#FBF7EE] border border-[#D8C4A4] text-[11px] font-semibold text-[#49382C] hover:border-[#B85E47] inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Pencil className="w-3 h-3" />
                                <span>编辑</span>
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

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
            {activePolls.length === 0 ? (
              <div className="rounded-xl bg-[#F5EDDC]/80 border border-dashed border-[#D8C4A4] p-6 text-center space-y-2">
                <p className="font-serif text-base font-bold text-[#49382C]">
                  当前没有进行中的 24 小时行程投票
                </p>
                <p className="text-xs text-[#7C6552]">
                  任何同行旅伴都可以发起新提议，超过半数赞成（≥{majorityThreshold}
                  票）将自动写入路线图与预算收据。
                </p>
              </div>
            ) : (
              activePolls.map((poll) => {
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
                        <Clock className="w-3 h-3" />
                        <span>
                          剩余 {poll.remainingHours}h {poll.remainingMinutes}m
                        </span>
                      </span>
                    </div>

                    {poll.description && (
                      <p className="text-xs text-[#5E4A3D] leading-relaxed bg-[#F5EDDC]/65 rounded-lg p-2.5 break-words [overflow-wrap:anywhere]">
                        {poll.description}
                      </p>
                    )}

                    {/* Majority Progress */}
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[11px] font-mono tabular-nums">
                        <span className="text-[#5C7756] font-bold">
                          赞成 {yesCount} / 需 {majorityThreshold} 票自动采纳
                        </span>
                        <span className="text-[#8A7462]">反对 {noCount}</span>
                      </div>
                      <div className="h-2 rounded-full bg-[#EFE3CC] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#5C7756] transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>

                    {/* Vote Buttons */}
                    <div className="flex items-center gap-2">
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
                        <span>赞成加入 ({yesCount})</span>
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
                        <span>暂不考虑 ({noCount})</span>
                      </button>
                    </div>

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
                            {c.createdAt}
                          </span>
                          <span>{c.content}</span>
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

            {endedPolls.length > 0 && (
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
                        {p.status === 'adopted' ? '已自动采纳' : '未通过'}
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
