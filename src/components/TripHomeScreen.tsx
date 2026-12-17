import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Calendar,
  Check,
  ChevronDown,
  Clock,
  ExternalLink,
  FolderOpen,
  Lock,
  MapPin,
  Pencil,
  Plane,
  Plus,
  Users,
} from 'lucide-react';
import type { ItineraryItem, Trip, UserRole } from '../types/trip';
import {
  canAddOrVote,
  canEditTimelineItem,
  extractTextSegments,
  formatCurrencyAmount,
  getTimelineProgress,
  sortItineraryItems,
} from '../utils/tripRules';
import {
  formatBoardingPassDate,
  generateBarcodeBars,
  getTicketCountryMeta,
} from '../utils/tripTicketMeta';
import { resolveItineraryIcon } from './ItineraryIcons';
import {
  DoodleNotebook,
  EditorialImage,
  StickerButton,
} from './NotebookDecor';
import { RouteMapCard } from './RouteMapCard';

interface TripHomeScreenProps {
  trip: Trip;
  role: UserRole;
  selectedDay: number | 'all';
  onSelectDay: (day: number | 'all') => void;
  onOpenAlbumNotice: () => void;
  onOpenAddItem: () => void;
  onEditItem: (item: ItineraryItem) => void;
  onToggleItemCompleted: (itemId: string) => void;
}

export function TripHomeScreen({
  trip,
  role,
  selectedDay,
  onSelectDay,
  onOpenAlbumNotice,
  onOpenAddItem,
  onEditItem,
  onToggleItemCompleted,
}: TripHomeScreenProps) {
  const isLocked = trip.status === 'locked';
  const editable = canEditTimelineItem(role, trip.status);
  const addable = canAddOrVote(trip.status);
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [highlightedId, setHighlightedId] = useState<string | null>(null);
  const itemRefs = useRef<Record<string, HTMLElement | null>>({});
  const highlightTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (highlightTimerRef.current !== null) {
        window.clearTimeout(highlightTimerRef.current);
      }
    };
  }, []);

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleJumpToStop = (item: ItineraryItem) => {
    setExpandedIds((prev) => ({ ...prev, [item.id]: true }));
    setHighlightedId(item.id);
    if (highlightTimerRef.current !== null) {
      window.clearTimeout(highlightTimerRef.current);
    }
    highlightTimerRef.current = window.setTimeout(() => {
      setHighlightedId(null);
    }, 2200);

    window.requestAnimationFrame(() => {
      const targetEl = itemRefs.current[item.id];
      if (targetEl) {
        targetEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
        const expandBtn = targetEl.querySelector<HTMLButtonElement>(
          'button[aria-expanded]'
        );
        expandBtn?.focus({ preventScroll: true });
      }
    });
  };

  const sortedItems = sortItineraryItems(trip.items);
  const filteredItems =
    selectedDay === 'all'
      ? sortedItems
      : sortedItems.filter((item) => item.day === selectedDay);

  const progress = getTimelineProgress(filteredItems);
  const ticketMeta = getTicketCountryMeta(trip.destination);
  const departureParts = formatBoardingPassDate(trip.startDate);
  const returnParts = formatBoardingPassDate(trip.endDate);
  const barcodeBars = useMemo(
    () => generateBarcodeBars(`${trip.id}-${trip.startDate}-${trip.endDate}`, 216),
    [trip.id, trip.startDate, trip.endDate]
  );

  const dayTabs: Array<{ value: number | 'all'; label: string }> = [
    { value: 'all', label: '全部' },
    ...Array.from({ length: trip.daysCount }, (_, idx) => ({
      value: idx + 1,
      label: `第${idx + 1}天`,
    })),
  ];

  return (
    <div className="max-w-3xl mx-auto px-4 pt-4 pb-24">
      {/* Compact Trip Title + Countdown & Offline Sync Strip */}
      <section className="mb-4">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="min-w-0">
            <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#3B2E2A] leading-tight [text-wrap:balance]">
              <span className="ink-highlight">{trip.title}</span>
            </h1>
          </div>

          <div className="flex items-center gap-2 flex-wrap shrink-0">
            <span className="text-xs text-[#5A7D66] font-medium whitespace-nowrap">
              离线可用 · 已缓存
            </span>
            <span className="font-serif text-xs sm:text-sm font-bold text-[#C85A32] bg-[#FFFDF8] border border-dashed border-[#C85A32]/45 rounded-xl px-2.5 py-1 whitespace-nowrap">
              {trip.countdownLabel}
            </span>
          </div>
        </div>

        {isLocked && (
          <div className="mt-3 rounded-xl bg-[#F5EDE0] border border-[#3B2E2A]/20 px-3.5 py-2.5 flex items-center gap-2 text-xs text-[#3B2E2A]">
            <Lock className="w-4 h-4 text-[#C85A32] shrink-0" />
            <span>
              本行程已由发起人锁定为历史只读记录，日程、投票与备忘均已封存归档。
            </span>
          </div>
        )}
      </section>

      {/* Focused Single-Column Travel Notebook Flow */}
      <div className="space-y-5">
        {/* Boarding-Pass Ticket Style Hero Card */}
        <section
          aria-label="行程登机牌票根概览"
          data-testid="trip-boarding-pass"
          className="rounded-2xl bg-[#FFFDF8] border-2 border-[#3B2E2A]/85 shadow-[0_4px_0_rgba(59,46,42,0.18),0_10px_24px_rgba(59,46,42,0.08)] overflow-hidden"
        >
          {/* Top Scenic Cover Image with Boarding Pass Badge & Country Overlay */}
          <div className="relative h-48 sm:h-60 bg-[#EFE3CE] overflow-hidden">
            <EditorialImage
              src={trip.coverImage}
              alt={trip.title}
              className="w-full h-full"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#241915]/82 via-[#241915]/22 to-[#241915]/10" />

            {/* Top-left Boarding Pass Tag */}
            <div className="absolute top-3.5 left-3.5">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FFFDF8]/95 border-[1.5px] border-[#3B2E2A] text-[#3B2E2A] text-xs font-bold shadow-[0_2px_0_rgba(59,46,42,0.22)]">
                <Plane className="w-3.5 h-3.5 text-[#3B2E2A]" />
                <span>{isLocked ? '已归档登机牌' : '登机牌'}</span>
              </span>
            </div>

            {/* Bottom-left Large Country Headline + English Sublabel */}
            <div className="absolute bottom-3.5 left-4 right-4 text-[#FFFDF8]">
              <p className="font-serif text-3xl sm:text-4xl font-bold leading-none tracking-tight drop-shadow-sm">
                {ticketMeta.country}
              </p>
              <p className="mt-1.5 font-mono text-[11px] sm:text-xs font-semibold tracking-[0.22em] text-[#FFFDF8]/90 uppercase drop-shadow-xs">
                {ticketMeta.countryEn}
                {ticketMeta.city ? ` · ${ticketMeta.city}` : ''}
              </p>
            </div>
          </div>

          {/* Ticket Tear Perforation Seam */}
          <div className="relative border-t-2 border-dashed border-[#3B2E2A]/22">
            <span
              aria-hidden="true"
              className="w-4 h-4 rounded-full bg-[#FAF5EB] border-r-2 border-[#3B2E2A]/75 absolute -top-2 -left-2 pointer-events-none"
            />
            <span
              aria-hidden="true"
              className="w-4 h-4 rounded-full bg-[#FAF5EB] border-l-2 border-[#3B2E2A]/75 absolute -top-2 -right-2 pointer-events-none"
            />
          </div>

          {/* Lower Ticket Body */}
          <div className="px-4 sm:px-5 pt-4 pb-4 space-y-4">
            {/* Departure -> Flight Curve -> Return Row */}
            <div className="grid grid-cols-[auto_1fr_auto] items-center gap-2 sm:gap-4">
              {/* Departure */}
              <div className="text-left">
                <p className="text-[11px] font-medium text-[#7D6C65]">出发</p>
                <p className="mt-0.5 font-mono text-2xl sm:text-[28px] font-bold text-[#3B2E2A] leading-none tabular-nums tracking-tight">
                  {departureParts.monthDay}
                </p>
                <p className="mt-1 text-[11px] text-[#7D6C65] font-medium whitespace-nowrap">
                  {departureParts.weekdayYear}
                </p>
              </div>

              {/* Curved Flight Arc with Airplane */}
              <div className="px-1 sm:px-3 flex items-center justify-center">
                <svg
                  viewBox="0 0 180 42"
                  aria-hidden="true"
                  className="w-full max-w-[190px] h-10 overflow-visible"
                  fill="none"
                >
                  <path
                    d="M 10 34 Q 90 4 170 34"
                    stroke="#8E7E76"
                    strokeWidth="2"
                    strokeDasharray="5 5"
                    strokeLinecap="round"
                  />
                  <circle cx="10" cy="34" r="3.5" fill="#7D6C65" />
                  <circle cx="170" cy="34" r="3.5" fill="#7D6C65" />
                  {/* Airplane emblem centered on flight apex */}
                  <g transform="translate(90 17) rotate(6)">
                    <path
                      d="M -9 0 L -2 -1.6 L 2 -8 L 4.5 -8 L 2.2 -1.2 L 8 -0.6 L 10 -3.5 L 11.6 -3.5 L 10.6 0 L 11.6 3.5 L 10 3.5 L 8 0.6 L 2.2 1.2 L 4.5 8 L 2 8 L -2 1.6 Z"
                      fill="#E5B24C"
                      stroke="#3B2E2A"
                      strokeWidth="1.2"
                      strokeLinejoin="round"
                    />
                  </g>
                </svg>
              </div>

              {/* Return */}
              <div className="text-right">
                <p className="text-[11px] font-medium text-[#7D6C65]">返程</p>
                <p className="mt-0.5 font-mono text-2xl sm:text-[28px] font-bold text-[#3B2E2A] leading-none tabular-nums tracking-tight">
                  {returnParts.monthDay}
                </p>
                <p className="mt-1 text-[11px] text-[#7D6C65] font-medium whitespace-nowrap">
                  {returnParts.weekdayYear}
                </p>
              </div>
            </div>

            {/* Three Pastel Summary Tiles: Days / Companions / Stops */}
            <div className="grid grid-cols-3 gap-2.5">
              <div className="rounded-xl bg-[#EBF2E6] px-2.5 py-2.5 text-center">
                <p className="text-lg sm:text-xl font-bold text-[#3B2E2A] leading-tight tabular-nums">
                  {trip.daysCount} <span className="text-sm font-semibold">天</span>
                </p>
                <p className="mt-1 text-[11px] font-medium text-[#5E6959] inline-flex items-center justify-center gap-1">
                  <Calendar className="w-3 h-3 shrink-0" />
                  <span>旅行天数</span>
                </p>
              </div>

              <div className="rounded-xl bg-[#FDF0CC] px-2.5 py-2.5 text-center">
                <p className="text-lg sm:text-xl font-bold text-[#3B2E2A] leading-tight tabular-nums">
                  {trip.members.length} <span className="text-sm font-semibold">人</span>
                </p>
                <p className="mt-1 text-[11px] font-medium text-[#7C6740] inline-flex items-center justify-center gap-1">
                  <Users className="w-3 h-3 shrink-0" />
                  <span>旅伴</span>
                </p>
              </div>

              <div className="rounded-xl bg-[#E7EFF7] px-2.5 py-2.5 text-center">
                <p className="text-lg sm:text-xl font-bold text-[#3B2E2A] leading-tight tabular-nums">
                  {trip.items.length} <span className="text-sm font-semibold">个</span>
                </p>
                <p className="mt-1 text-[11px] font-medium text-[#52657A] inline-flex items-center justify-center gap-1">
                  <MapPin className="w-3 h-3 shrink-0" />
                  <span>地点</span>
                </p>
              </div>
            </div>

            {/* Bottom Barcode & Country/Date Code Strip */}
            <div className="pt-3 border-t border-[#3B2E2A]/12 flex items-center justify-between gap-3">
              <svg
                viewBox="0 0 216 26"
                aria-hidden="true"
                className="h-6 sm:h-7 flex-1 max-w-[260px] text-[#3B2E2A]"
                preserveAspectRatio="none"
              >
                {barcodeBars.map((bar, idx) => (
                  <rect
                    key={idx}
                    x={bar.x}
                    y={0}
                    width={bar.width}
                    height={26}
                    rx={0.35}
                    fill="currentColor"
                  />
                ))}
              </svg>
              <span className="font-mono text-xs sm:text-sm font-semibold tracking-[0.14em] text-[#7D6C65] whitespace-nowrap shrink-0 tabular-nums">
                {ticketMeta.countryCode} · {departureParts.codeDigits}
              </span>
            </div>
          </div>
        </section>

        {/* Horizontal Day Filter Tabs + Add Button */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div
            role="tablist"
            aria-label="按天数筛选日程"
            className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5 max-w-full"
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

          <StickerButton
            variant="primary"
            size="sm"
            disabled={!addable}
            onClick={onOpenAddItem}
            title={isLocked ? '行程已锁定，无法新增事项' : '直接添加或发起24小时投票'}
          >
            <Plus className="w-4 h-4" />
            <span>添加景点/事项</span>
          </StickerButton>
        </div>

        {/* Unified Route Map + Live Check-in Progress Card */}
        <RouteMapCard
          items={filteredItems}
          destination={trip.destination}
          compact
          isLocked={isLocked}
          onSelectStop={handleJumpToStop}
        />

        {/* Daily Connected Vertical Timeline */}
        <section aria-label="每日行程时间轴" className="pt-1">
          {filteredItems.length === 0 ? (
            <div className="notebook-card rounded-2xl p-8 text-center">
              <DoodleNotebook className="w-8 h-8 text-[#D98A3C] mx-auto mb-2" />
              <p className="text-sm font-medium text-[#3B2E2A]">这一天还是空白手账页</p>
              <p className="text-xs text-[#6E5D57] mt-1">
                点击右上角「+ 添加景点/事项」写入新计划或发起旅伴投票。
              </p>
            </div>
          ) : (
            filteredItems.map((item, idx) => (
              <TimelineItemCard
                key={item.id}
                item={item}
                index={idx + 1}
                isFirst={idx === 0}
                isLast={idx === filteredItems.length - 1}
                isDone={Boolean(item.completed)}
                isNext={item.id === progress.nextStopId}
                isHighlighted={highlightedId === item.id}
                prevDone={idx > 0 && Boolean(filteredItems[idx - 1]?.completed)}
                expanded={Boolean(expandedIds[item.id])}
                onToggleExpand={() => toggleExpand(item.id)}
                canToggleComplete={!isLocked}
                onToggleComplete={() => onToggleItemCompleted(item.id)}
                canEdit={editable}
                onEdit={() => onEditItem(item)}
                articleRef={(el) => {
                  itemRefs.current[item.id] = el;
                }}
              />
            ))
          )}
        </section>

        {/* Bottom Shared Album / Cloud Drive Link Section */}
        <section
          aria-label="行程共享相册与网盘入口"
          data-testid="trip-bottom-album-card"
          className="notebook-card rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5"
        >
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[#C85A32] tracking-wide">
              旅伴共享素材 · 外链相册
            </p>
            <h2 className="font-serif text-base font-bold text-[#3B2E2A] mt-0.5 truncate">
              {trip.albumLabel}
            </h2>
            <p className="text-xs text-[#6E5D57] mt-1">
              同行成员：{trip.members.map((m) => m.name).join(' / ')}
            </p>
          </div>

          <StickerButton
            variant="secondary"
            size="md"
            onClick={onOpenAlbumNotice}
            className="self-start sm:self-auto shrink-0"
          >
            <FolderOpen className="w-4 h-4 text-[#C85A32]" />
            <span>跳去网盘/相册看照片视频</span>
          </StickerButton>
        </section>
      </div>
    </div>
  );
}

function TimelineItemCard({
  item,
  index,
  isFirst,
  isLast,
  isDone,
  isNext,
  isHighlighted,
  prevDone,
  expanded,
  onToggleExpand,
  canToggleComplete,
  onToggleComplete,
  canEdit,
  onEdit,
  articleRef,
}: {
  item: ItineraryItem;
  index: number;
  isFirst: boolean;
  isLast: boolean;
  isDone: boolean;
  isNext: boolean;
  isHighlighted: boolean;
  prevDone: boolean;
  expanded: boolean;
  onToggleExpand: () => void;
  canToggleComplete: boolean;
  onToggleComplete: () => void;
  canEdit: boolean;
  onEdit: () => void;
  articleRef: (el: HTMLElement | null) => void;
}) {
  const segments = extractTextSegments(item.description);
  const iconOption = resolveItineraryIcon(item.category, item.icon);
  const ItemIcon = iconOption.Icon;

  return (
    <article
      ref={articleRef}
      data-item-id={item.id}
      className="flex items-stretch gap-2.5 sm:gap-3.5 scroll-mt-24"
    >
      {/* Left Time & Day Column */}
      <div className="w-[50px] sm:w-[58px] shrink-0 pt-3 text-right select-none">
        <p
          className={`font-mono text-xs sm:text-[13px] font-bold leading-none tabular-nums ${
            isNext ? 'text-[#C85A32]' : isDone ? 'text-[#6E5D57]' : 'text-[#3B2E2A]'
          }`}
        >
          {item.time}
        </p>
        <p className="text-[11px] text-[#6E5D57] mt-1 leading-none whitespace-nowrap">
          第{item.day}天
        </p>
        {isDone && (
          <p className="text-[10px] font-semibold text-[#5A7D66] mt-1 leading-none whitespace-nowrap">
            已打卡
          </p>
        )}
      </div>

      {/* Center Vertical Progress Track + Interactive Icon Node */}
      <div className="w-9 shrink-0 flex flex-col items-center relative">
        {/* Top progress rail segment from previous stop */}
        <span
          aria-hidden="true"
          className={`w-[4px] h-2.5 shrink-0 transition-colors duration-300 ${
            isFirst
              ? 'bg-transparent'
              : prevDone
                ? 'bg-[#C85A32]'
                : 'bg-[#E6D8C3]'
          }`}
        />

        {/* Clickable icon circle to mark visited / highlight next stop */}
        <button
          type="button"
          disabled={!canToggleComplete}
          onClick={onToggleComplete}
          aria-pressed={isDone}
          aria-label={
            isDone
              ? `取消「${item.title}」已到达标记`
              : `标记「${item.title}」为已到达`
          }
          title={
            !canToggleComplete
              ? '行程已锁定'
              : isDone
                ? '已打卡（点击取消标记）'
                : isNext
                  ? '下一站（点击打卡已到达）'
                  : '点击打卡标记为已到达'
          }
          className={`w-9 h-9 rounded-full border-2 flex items-center justify-center shrink-0 z-10 relative transition-all focus-visible:outline-2 focus-visible:outline-[#C85A32] ${
            canToggleComplete ? 'cursor-pointer' : 'cursor-default opacity-85'
          } ${
            isDone
              ? 'bg-[#5A7D66] text-[#FFFDF8] border-[#FFFDF8] shadow-xs'
              : isNext
                ? 'bg-[#C85A32] text-[#FFFDF8] border-[#FFFDF8] ring-4 ring-[#C85A32]/20 shadow-sm'
                : `${iconOption.colorClass} hover:border-[#C85A32]/70`
          }`}
        >
          <ItemIcon className="w-4 h-4" />
          {isDone && (
            <span
              aria-hidden="true"
              className="w-3.5 h-3.5 rounded-full bg-[#FFFDF8] text-[#5A7D66] border border-[#5A7D66]/40 flex items-center justify-center absolute -bottom-0.5 -right-0.5"
            >
              <Check className="w-2.5 h-2.5 stroke-[3]" />
            </span>
          )}
        </button>

        {/* Bottom progress rail segment to next stop */}
        {!isLast && (
          <span
            aria-hidden="true"
            className={`w-[4px] flex-1 min-h-[22px] relative overflow-hidden transition-colors duration-300 ${
              isDone ? 'bg-[#C85A32]' : 'bg-[#E6D8C3]'
            }`}
          >
            {isNext && (
              <span className="absolute top-0 left-0 right-0 h-4 bg-gradient-to-b from-[#C85A32] via-[#D98A3C]/55 to-transparent" />
            )}
          </span>
        )}
      </div>

      {/* Right Title Card (Collapsed by default, expands on tap) */}
      <div className={`min-w-0 flex-1 ${isLast ? 'pb-1' : 'pb-3.5'}`}>
        <div
          className={`notebook-card rounded-2xl transition-all duration-300 ${
            isHighlighted
              ? 'border-[#C85A32] bg-[#FFFDF8] ring-2 ring-[#C85A32]/45 shadow-md'
              : isNext
                ? 'border-[#C85A32]/55 bg-[#FFFDF8] shadow-xs'
                : expanded
                  ? 'border-[#C85A32]/40 bg-[#FFFDF8]'
                  : 'hover:bg-[#FBF6EC]'
          }`}
        >
          <button
            type="button"
            onClick={onToggleExpand}
            aria-expanded={expanded}
            aria-label={`${expanded ? '收起' : '展开'}「${item.title}」完整资料`}
            className="w-full min-h-[54px] px-4 py-3 flex items-center justify-between gap-3 text-left cursor-pointer rounded-2xl focus-visible:outline-2 focus-visible:outline-[#C85A32]"
          >
            <div className="min-w-0 flex flex-wrap items-center gap-1.5">
              <h3
                className={`font-serif text-base sm:text-[17px] font-bold leading-snug ${
                  isDone
                    ? 'text-[#6E5D57] line-through decoration-[#5A7D66]/45'
                    : 'text-[#3B2E2A]'
                }`}
              >
                {item.title}
              </h3>
              {isNext && (
                <span className="text-[11px] font-bold text-[#C85A32] bg-[#FCEEE8] border border-[#C85A32]/35 rounded-md px-1.5 py-0.5 whitespace-nowrap">
                  下一站
                </span>
              )}
            </div>

            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#C85A32] whitespace-nowrap shrink-0">
              <span>{expanded ? '收起' : '展开'}</span>
              <ChevronDown
                className={`w-4 h-4 transition-transform duration-200 ${
                  expanded ? 'rotate-180' : ''
                }`}
              />
            </span>
          </button>

          {expanded && (
            <div className="px-4 pb-4 pt-3 border-t border-dashed border-[#3B2E2A]/15 space-y-2.5">
              {/* Location, Category & Per-item Budget */}
              <div className="flex items-start justify-between gap-2.5">
                <p className="text-xs text-[#6E5D57] flex items-center gap-1.5 flex-wrap pt-0.5">
                  <MapPin className="w-3.5 h-3.5 text-[#C85A32] shrink-0" />
                  <span>{item.location}</span>
                  <span aria-hidden="true">·</span>
                  <span>{item.category}</span>
                  <span aria-hidden="true">·</span>
                  <span>图标：{iconOption.label}</span>
                  {item.fromPollId && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#5A7D66] font-medium">投票采纳</span>
                    </>
                  )}
                </p>

                <span className="font-mono text-xs font-semibold text-[#C85A32] bg-[#FAF5EB] border border-[#D98A3C]/40 rounded-lg px-2 py-0.5 whitespace-nowrap shrink-0 tabular-nums">
                  {formatCurrencyAmount(item.currency, item.costAmount)}
                </span>
              </div>

              {/* Description + Auto-highlighted Guide Links */}
              {item.description && (
                <p className="text-sm text-[#4A3B36] leading-relaxed break-words">
                  {segments.map((seg, i) =>
                    seg.type === 'link' && seg.url ? (
                      <a
                        key={i}
                        href={seg.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 mx-0.5 px-1.5 py-0.5 rounded-md bg-[#F5EDE0] text-[#C85A32] font-medium text-xs underline decoration-[#C85A32]/50 hover:bg-[#ECDCC3]"
                      >
                        <span>{seg.platform}</span>
                        <ExternalLink className="w-3 h-3 shrink-0" />
                      </a>
                    ) : (
                      <React.Fragment key={i}>{seg.text}</React.Fragment>
                    )
                  )}
                </p>
              )}

              {/* Footer Meta + Arrival Toggle + Organizer Edit Action */}
              <div className="pt-2 border-t border-dashed border-[#3B2E2A]/12 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#85726B]">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    添加人：{item.createdBy}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    第 {String(index).padStart(2, '0')} 站
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  {canToggleComplete && (
                    <button
                      type="button"
                      onClick={onToggleComplete}
                      className={`min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-medium border inline-flex items-center gap-1 whitespace-nowrap cursor-pointer ${
                        isDone
                          ? 'text-[#5A7D66] bg-[#EEF4F0] border-[#5A7D66]/35 hover:bg-[#E2ECE6]'
                          : 'text-[#C85A32] bg-[#FCEEE8] border-[#C85A32]/30 hover:bg-[#F7E0D6]'
                      }`}
                    >
                      <Check className="w-3 h-3" />
                      <span>{isDone ? '已到达' : '标为已到达'}</span>
                    </button>
                  )}

                  {canEdit && (
                    <button
                      type="button"
                      onClick={onEdit}
                      aria-label={`编辑「${item.title}」`}
                      className="min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-medium text-[#3B2E2A] bg-[#FAF5EB] hover:bg-[#F5EDE0] border border-[#3B2E2A]/15 inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                    >
                      <Pencil className="w-3 h-3 text-[#C85A32]" />
                      <span>编辑</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </article>
  );
}
