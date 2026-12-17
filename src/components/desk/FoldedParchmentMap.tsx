import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Circle,
  Compass,
  ExternalLink,
  MapPin,
  Minus,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Star,
  X,
} from 'lucide-react';
import type {
  ItineraryIconKey,
  ItineraryItem,
  Trip,
  UserRole,
} from '../../types/trip';
import { resolveParchmentMap } from '../../data/mockTrips';
import {
  MIN_PLACE_SEARCH_LENGTH,
  PLACE_SEARCH_DEBOUNCE_MS,
  searchPlaces,
} from '../../utils/placeSearch';
import {
  buildGoogleMapsDirectionsUrl,
  canEditTimelineItem,
  computeMapCameraFocus,
  extractTextSegments,
  formatCurrencyAmount,
  getMapDisplayItems,
} from '../../utils/tripRules';
import { resolveItineraryIcon } from '../ItineraryIcons';

export interface PendingSearchPlace {
  name: string;
  area: string;
  mapX: number;
  mapY: number;
  icon: ItineraryIconKey;
}

export type MapSearchSelection =
  | { type: 'existing'; item: ItineraryItem }
  | { type: 'new'; place: PendingSearchPlace };

const CIRCLED_NUMS = ['①', '②', '③', '④', '⑤', '⑥', '⑦', '⑧', '⑨', '⑩', '⑪', '⑫'];

function getCircledNumber(index: number): string {
  return CIRCLED_NUMS[index] ?? `${index + 1}`;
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

function GreenCheckinStamp({ className = 'w-6 h-6' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 36 36"
      aria-label="已打卡绿色印章"
      className={className}
      fill="none"
    >
      <circle
        cx="18"
        cy="18"
        r="15.5"
        fill="#EDF3E7"
        fillOpacity="0.95"
        stroke="#5C7756"
        strokeWidth="2"
        strokeDasharray="3 2"
      />
      <circle cx="18" cy="18" r="12" stroke="#5C7756" strokeWidth="1.2" />
      <path
        d="M11.5 18.5 L16 23 L25 13.5"
        stroke="#5C7756"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

interface FoldedParchmentMapProps {
  trip: Trip;
  role: UserRole;
  mapDayFilter: number | 'all';
  onChangeMapDayFilter: (day: number | 'all') => void;
  selectedItemId: string | null;
  onSelectItem: (itemId: string | null) => void;
  onToggleItemCompleted: (itemId: string) => void;
  onEditItem: (item: ItineraryItem) => void;
  onOpenPollFromMap?: () => void;
  onSelectSearchPlace?: (selection: MapSearchSelection) => void;
  dimmed?: boolean;
  variant: 'desktop' | 'mobile';
}

export function FoldedParchmentMap({
  trip,
  role,
  mapDayFilter,
  onChangeMapDayFilter,
  selectedItemId,
  onSelectItem,
  onToggleItemCompleted,
  onEditItem,
  onOpenPollFromMap,
  onSelectSearchPlace,
  dimmed = false,
  variant,
}: FoldedParchmentMapProps) {
  const mapSrc = resolveParchmentMap(trip.destination, trip.mapImage);

  // Map-top location search: 400ms debounced live suggestions (>= 2 chars, max 5 results) + Enter/submit
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);
  const searchBoxRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const debounceTimerRef = useRef<number | null>(null);

  const clearPendingDebounce = () => {
    if (debounceTimerRef.current !== null) {
      window.clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
  };

  const closeSearch = (clearText: boolean) => {
    clearPendingDebounce();
    setSuggestionsOpen(false);
    if (clearText) {
      setSearchQuery('');
      setDebouncedQuery('');
    }
    searchInputRef.current?.blur();
  };

  useEffect(() => {
    clearPendingDebounce();
    setSearchQuery('');
    setDebouncedQuery('');
    setSuggestionsOpen(false);
  }, [trip.id, trip.destination]);

  useEffect(() => {
    clearPendingDebounce();
    const trimmed = searchQuery.trim();
    if (trimmed.length < MIN_PLACE_SEARCH_LENGTH) {
      setDebouncedQuery('');
      setSuggestionsOpen(false);
      return;
    }

    debounceTimerRef.current = window.setTimeout(() => {
      setDebouncedQuery(trimmed);
      setSuggestionsOpen(true);
      debounceTimerRef.current = null;
    }, PLACE_SEARCH_DEBOUNCE_MS);

    return () => clearPendingDebounce();
  }, [searchQuery]);

  useEffect(() => {
    if (!suggestionsOpen) return;
    const handleOutside = (e: MouseEvent | TouchEvent) => {
      if (
        searchBoxRef.current &&
        !searchBoxRef.current.contains(e.target as Node)
      ) {
        closeSearch(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeSearch(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside, { passive: true });
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [suggestionsOpen]);

  const placeResults = useMemo(() => {
    if (!suggestionsOpen || debouncedQuery.trim().length < MIN_PLACE_SEARCH_LENGTH) {
      return [];
    }
    return searchPlaces(debouncedQuery, trip.destination);
  }, [suggestionsOpen, debouncedQuery, trip.destination]);

  const handleSubmitSearch = (e: React.FormEvent) => {
    e.preventDefault();
    clearPendingDebounce();
    const trimmed = searchQuery.trim();
    if (trimmed.length < MIN_PLACE_SEARCH_LENGTH) {
      setDebouncedQuery('');
      setSuggestionsOpen(false);
      return;
    }
    setDebouncedQuery(trimmed);
    setSuggestionsOpen(true);
  };

  const handlePickSuggestedPlace = (place: PendingSearchPlace) => {
    closeSearch(true);
    onSelectSearchPlace?.({ type: 'new', place });
  };

  const handlePickCustomQuery = () => {
    const cleaned = (debouncedQuery || searchQuery).trim();
    if (!cleaned) return;
    const hash = Array.from(cleaned).reduce(
      (acc, ch) => acc + ch.charCodeAt(0),
      0
    );
    handlePickSuggestedPlace({
      name: cleaned,
      area: trip.destination,
      mapX: 34 + (hash % 32),
      mapY: 34 + ((hash * 7) % 34),
      icon: 'pin',
    });
  };

  // Determine displayed stops according to "All Days" primary-anchor rule vs Single-Day full route
  const displayedItems = useMemo(
    () => getMapDisplayItems(trip.items, mapDayFilter),
    [trip.items, mapDayFilter]
  );

  // Active 24h poll proposals on the currently focused Day appear as semi-transparent candidate stickers
  const dayPollCandidates = useMemo(() => {
    if (mapDayFilter === 'all') return [];
    return trip.polls.filter(
      (p) => p.status === 'active' && p.day === mapDayFilter
    );
  }, [trip.polls, mapDayFilter]);

  const selectedItem = useMemo(
    () => trip.items.find((it) => it.id === selectedItemId) ?? null,
    [trip.items, selectedItemId]
  );

  const canEdit = canEditTimelineItem(role, trip.status);
  const isLocked = trip.status === 'locked';

  const googleMapsUrl = useMemo(
    () => buildGoogleMapsDirectionsUrl(displayedItems, trip.destination),
    [displayedItems, trip.destination]
  );

  // Interactive Zoom & Pan Camera State
  const [scale, setScale] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const containerRef = useRef<HTMLDivElement>(null);

  // Smoothly auto-focus camera whenever mapDayFilter changes
  useEffect(() => {
    const focusPoints = [
      ...displayedItems.map((i) => ({ mapX: i.mapX, mapY: i.mapY })),
      ...dayPollCandidates.map((p) => ({ mapX: p.mapX, mapY: p.mapY })),
    ];
    const cam = computeMapCameraFocus(focusPoints, mapDayFilter === 'all');
    setScale(cam.scale);

    const rect = containerRef.current?.getBoundingClientRect();
    const w = rect?.width || (variant === 'mobile' ? 390 : 1440);
    const h = rect?.height || (variant === 'mobile' ? 788 : 832);
    setPan({
      x: Math.round((cam.offsetXPercent / 100) * w),
      y: Math.round((cam.offsetYPercent / 100) * h),
    });
  }, [
    mapDayFilter,
    trip.id,
    displayedItems.length,
    dayPollCandidates.length,
    variant,
  ]);

  const clampPan = (nx: number, ny: number, nextScale: number) => {
    const baseLimitX = variant === 'mobile' ? 180 : 160;
    const baseLimitY = variant === 'mobile' ? 140 : 120;
    const extra = Math.max(0, nextScale - 1) * 280;
    const maxX = baseLimitX + extra;
    const maxY = baseLimitY + extra;
    return {
      x: Math.max(-maxX, Math.min(maxX, nx)),
      y: Math.max(-maxY, Math.min(maxY, ny)),
    };
  };

  const adjustZoom = (delta: number) => {
    setScale((prev) => {
      const next = Number(
        Math.max(0.85, Math.min(2.4, prev + delta)).toFixed(2)
      );
      setPan((p) => clampPan(p.x, p.y, next));
      return next;
    });
  };

  const resetCamera = () => {
    setScale(1);
    setPan({ x: 0, y: 0 });
  };

  // Pointer drag + two-finger pinch-to-zoom tracking
  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchStartRef = useRef<{ dist: number; scale: number } | null>(null);
  const dragRef = useRef<{
    dragging: boolean;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  }>({
    dragging: false,
    startX: 0,
    startY: 0,
    originX: 0,
    originY: 0,
  });

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (
      (e.target as HTMLElement).closest(
        '[role="dialog"], [data-map-search-box="true"]'
      )
    ) {
      return;
    }
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.14 : -0.14;
    adjustZoom(delta);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (
      (e.target as HTMLElement).closest(
        'button, a, input, [role="dialog"], [data-map-search-box="true"]'
      )
    ) {
      return;
    }
    if (document.activeElement === searchInputRef.current) {
      searchInputRef.current?.blur();
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointersRef.current.size === 2) {
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      pinchStartRef.current = { dist: Math.max(dist, 10), scale };
      dragRef.current.dragging = false;
    } else if (pointersRef.current.size === 1) {
      dragRef.current = {
        dragging: true,
        startX: e.clientX,
        startY: e.clientY,
        originX: pan.x,
        originY: pan.y,
      };
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!pointersRef.current.has(e.pointerId)) return;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointersRef.current.size === 2 && pinchStartRef.current) {
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      const ratio = dist / pinchStartRef.current.dist;
      const nextScale = Number(
        Math.max(0.85, Math.min(2.4, pinchStartRef.current.scale * ratio)).toFixed(2)
      );
      setScale(nextScale);
      setPan((p) => clampPan(p.x, p.y, nextScale));
      return;
    }

    if (dragRef.current.dragging) {
      const dx = e.clientX - dragRef.current.startX;
      const dy = e.clientY - dragRef.current.startY;
      setPan(
        clampPan(
          dragRef.current.originX + dx,
          dragRef.current.originY + dy,
          scale
        )
      );
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size < 2) {
      pinchStartRef.current = null;
    }
    if (pointersRef.current.size === 0) {
      dragRef.current.dragging = false;
    }
  };

  const getDesktopPopoverStyle = (item: ItineraryItem): React.CSSProperties => {
    const placeLeft = item.mapX > 55;
    const placeAbove = item.mapY > 64;
    return {
      left: placeLeft
        ? undefined
        : `${Math.min(Math.max(item.mapX + 6, 30), 54)}%`,
      right: placeLeft ? `${Math.max(100 - item.mapX + 6, 26)}%` : undefined,
      top: placeAbove
        ? undefined
        : `${Math.min(Math.max(item.mapY - 10, 14), 44)}%`,
      bottom: placeAbove ? `${Math.max(100 - item.mapY + 6, 12)}%` : undefined,
    };
  };

  const isNeutralCamera = scale === 1 && pan.x === 0 && pan.y === 0;

  // Interactive watercolor map layer (no GPU transform when at default 100% for razor-sharp rendering)
  const mapCanvas = (
    <div
      data-testid="map-transform-layer"
      data-zoom={scale}
      className="relative w-full h-full select-none transition-transform duration-300 ease-out"
      style={
        isNeutralCamera
          ? undefined
          : {
              transform: `translate(${Math.round(pan.x)}px, ${Math.round(pan.y)}px) scale(${scale})`,
              transformOrigin: 'center center',
            }
      }
    >
      <div className="relative w-full h-full parchment-map-fold">
        {/* Authentic Hand-Drawn Watercolor Map Artwork (switches dynamically with destination) */}
        <img
          src={mapSrc}
          data-testid="parchment-map-image"
          alt={`${trip.title} 手绘水彩旅行地图`}
          referrerPolicy="no-referrer"
          draggable={false}
          className="w-full h-full object-cover object-center pointer-events-none"
        />

        {/* Gentle paper warmth & soft edge vignette */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-b from-[#FAF5E8]/10 via-transparent to-[#49382C]/10 pointer-events-none"
        />

        {/* Hand-Drawn Dark-Charcoal Dashed Route Lines + Dots + Directional Arrowheads */}
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          aria-hidden="true"
          className="absolute inset-0 w-full h-full pointer-events-none z-10"
        >
          <defs>
            <marker
              id={`route-arrow-active-${variant}`}
              viewBox="0 0 10 10"
              refX="7"
              refY="5"
              markerWidth="4.2"
              markerHeight="4.2"
              orient="auto-start-reverse"
            >
              <path d="M 1 1.5 L 8.5 5 L 1 8.5 z" fill="#4E4A45" />
            </marker>
            <marker
              id={`route-arrow-done-${variant}`}
              viewBox="0 0 10 10"
              refX="7"
              refY="5"
              markerWidth="4.2"
              markerHeight="4.2"
              orient="auto-start-reverse"
            >
              <path d="M 1 1.5 L 8.5 5 L 1 8.5 z" fill="#5C7756" />
            </marker>
          </defs>

          {displayedItems.map((item, idx) => {
            const next = displayedItems[idx + 1];
            if (!next) return null;
            const isDoneLeg = Boolean(item.completed && next.completed);
            const isTentativeLeg =
              item.confirmed === false || next.confirmed === false;
            const midX = (item.mapX + next.mapX) / 2;
            const midY = (item.mapY + next.mapY) / 2;
            const dx = next.mapX - item.mapX;
            const dy = next.mapY - item.mapY;
            const curveX = midX - dy * 0.09;
            const curveY = midY + dx * 0.09;

            return (
              <g key={`${item.id}-${next.id}`}>
                <path
                  d={`M ${item.mapX} ${item.mapY} Q ${curveX} ${curveY} ${next.mapX} ${next.mapY}`}
                  fill="none"
                  stroke={isDoneLeg ? '#5C7756' : '#4E4A45'}
                  strokeWidth={isDoneLeg ? '0.62' : '0.56'}
                  strokeDasharray={isDoneLeg ? '1.9 0.9' : '1.2 1.2'}
                  strokeLinecap="round"
                  strokeOpacity={isTentativeLeg ? '0.45' : '0.82'}
                  markerEnd={
                    isDoneLeg
                      ? `url(#route-arrow-done-${variant})`
                      : `url(#route-arrow-active-${variant})`
                  }
                />
                <circle
                  cx={item.mapX}
                  cy={item.mapY}
                  r="0.7"
                  fill={isDoneLeg ? '#5C7756' : '#4E4A45'}
                  fillOpacity="0.85"
                />
              </g>
            );
          })}
        </svg>

        {/* Die-Cut White-Bordered Hand-Drawn Sticker Markers */}
        {displayedItems.map((item, idx) => {
          const iconOpt = resolveItineraryIcon(item.category, item.icon);
          const IconComp = iconOpt.Icon;
          const isAllDays = mapDayFilter === 'all';
          const isSelected = !isAllDays && selectedItem?.id === item.id;
          const isDone = Boolean(item.completed);
          const isUnconfirmed = item.confirmed === false;

          return (
            <button
              key={item.id}
              type="button"
              data-testid={`map-marker-${idx + 1}`}
              data-day={item.day}
              data-confirmed={isUnconfirmed ? 'false' : 'true'}
              data-completed={isDone ? 'true' : 'false'}
              onClick={() => {
                if (isAllDays) {
                  onSelectItem(null);
                  onChangeMapDayFilter(item.day);
                } else {
                  onSelectItem(isSelected ? null : item.id);
                }
              }}
              aria-label={
                isAllDays
                  ? `进入 Day ${item.day} 地图：${item.title}`
                  : `地点 ${idx + 1}：${item.title}，Day ${item.day} ${item.time}${
                      isDone ? '，已打卡' : isUnconfirmed ? '，待确认' : ''
                    }`
              }
              aria-pressed={isSelected}
              style={{
                left: `${item.mapX}%`,
                top: `${item.mapY}%`,
                transform:
                  scale === 1
                    ? 'translate(-50%, -50%)'
                    : `translate(-50%, -50%) scale(${Number((1 / Math.sqrt(scale)).toFixed(2))})`,
              }}
              className={`map-sticker-pin absolute z-20 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold whitespace-nowrap cursor-pointer ${
                variant === 'mobile' ? 'min-h-[34px]' : 'min-h-[30px]'
              } ${
                isUnconfirmed
                  ? 'opacity-68 border-dashed bg-[#FBF7EE]/90 text-[#705C4E]'
                  : isSelected
                    ? 'bg-[#B85E47] text-[#FBF7EE] z-30'
                    : isDone
                      ? 'bg-[#F2F6EE] text-[#3A4D36]'
                      : 'bg-[#FBF7EE]/98 text-[#49382C]'
              }`}
            >
              <span
                className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 ${
                  isSelected
                    ? 'bg-[#FBF7EE]/22 text-[#FBF7EE]'
                    : isDone
                      ? 'bg-[#A9B99A]/45 text-[#425B3D]'
                      : 'bg-[#F5EDDC] text-[#B85E47]'
                }`}
              >
                <IconComp className="w-3 h-3" />
              </span>

              <span className="font-mono text-[10.5px] leading-none">
                {mapDayFilter === 'all' ? `D${item.day}` : getCircledNumber(idx)}
              </span>

              <span className="leading-none max-w-[112px] truncate">
                {item.title}
              </span>

              {isUnconfirmed && (
                <span className="text-[9.5px] font-medium text-[#705C4E] ml-0.5">
                  待定
                </span>
              )}

              {/* Sage Green Check-In Rubber Stamp Badge on Completed Stops */}
              {isDone && (
                <span
                  data-testid={`stamp-done-${item.id}`}
                  className="absolute -top-2.5 -right-2.5 pointer-events-none rotate-12 drop-shadow-xs"
                >
                  <GreenCheckinStamp className="w-6 h-6" />
                </span>
              )}
            </button>
          );
        })}

        {/* Semi-transparent Stickers for Active Poll Candidates on Focused Day */}
        {dayPollCandidates.map((poll) => {
          const iconOpt = resolveItineraryIcon(poll.category, poll.icon);
          const IconComp = iconOpt.Icon;
          return (
            <button
              key={poll.id}
              type="button"
              onClick={() => onOpenPollFromMap?.()}
              aria-label={`投票待定地点：${poll.title}，点击在笔记本中投票`}
              style={{
                left: `${poll.mapX}%`,
                top: `${poll.mapY}%`,
                transform:
                  scale === 1
                    ? 'translate(-50%, -50%)'
                    : `translate(-50%, -50%) scale(${Number((1 / Math.sqrt(scale)).toFixed(2))})`,
              }}
              className="map-sticker-pin absolute z-20 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap cursor-pointer opacity-70 bg-[#F5EDDC]/92 text-[#49382C]"
            >
              <IconComp className="w-3.5 h-3.5 text-[#B85E47]" />
              <span className="max-w-[100px] truncate">{poll.title}</span>
              <span className="text-[9.5px] text-[#B85E47] font-bold">投票中</span>
            </button>
          );
        })}
      </div>
    </div>
  );

  // Map-Top Location Search Bar (Submit-Only) + Single-Day Back Button + Reference-Style Vertical Zoom Buttons
  const mapControls = (
    <>
      {/* Top-Center Floating Submit-Only Location Search (No Day Pills Row) */}
      <div
        className={`absolute z-30 flex flex-col items-center pointer-events-none ${
          variant === 'desktop'
            ? 'top-3.5 left-1/2 -translate-x-1/2 w-[380px] xl:w-[440px]'
            : 'top-2.5 left-3 right-3'
        }`}
      >
        {/* Map Location Search Input Linked to Spiral Notebook */}
        <div
          ref={searchBoxRef}
          data-map-search-box="true"
          className="relative w-full pointer-events-auto"
        >
          <form
            onSubmit={handleSubmitSearch}
            className="flex items-center gap-1.5 min-h-[44px] pl-3.5 pr-1.5 rounded-full bg-[#FCF8EE]/96 border border-[#49382C]/22 shadow-[0_6px_16px_rgba(73,56,44,0.14)] focus-within:border-[#B85E47]"
          >
            <Search className="w-4 h-4 text-[#8A7462] shrink-0" />
            <input
              ref={searchInputRef}
              type="text"
              data-testid={
                variant === 'desktop'
                  ? 'map-location-search-input'
                  : 'mobile-map-search-input'
              }
              aria-label="搜索地图地点并链接笔记本计划设置"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                variant === 'desktop'
                  ? '输入至少2个字搜索地点，点击规划日程...'
                  : '输入地点（至少2字）...'
              }
              className="flex-1 min-w-0 h-10 bg-transparent text-xs sm:text-[13px] text-[#3E2F25] placeholder:text-[#8E7A69] focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                data-testid="map-search-clear-btn"
                aria-label="清空搜索"
                onClick={() => closeSearch(true)}
                className="w-8 h-8 rounded-full hover:bg-[#ECE1CA] text-[#7B6756] flex items-center justify-center shrink-0 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="submit"
              data-testid="map-search-submit-btn"
              aria-label="搜索地点"
              className="h-8 px-3 rounded-full bg-[#B85E47] hover:bg-[#A04E39] text-[#FBF7EE] text-xs font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer transition-colors"
            >
              <Search className="w-3.5 h-3.5" />
              <span>搜索</span>
            </button>
          </form>

          {/* Live Debounced Search Suggestions Dropdown (<=5 rows, >=44px rows, <=40% visible height, internal scroll) */}
          {suggestionsOpen && debouncedQuery.trim().length >= MIN_PLACE_SEARCH_LENGTH && (
            <div
              role="listbox"
              aria-label="地图地点搜索结果"
              data-testid="map-search-results"
              className="absolute top-[50px] inset-x-0 rounded-xl bg-[#FCF8EE] border border-[#49382C]/22 shadow-[0_14px_32px_rgba(73,56,44,0.22)] overflow-hidden z-40 flex flex-col max-h-[40dvh]"
            >
              <div className="p-1.5 divide-y divide-dashed divide-[#49382C]/12 overflow-y-auto overscroll-contain touch-pan-y flex-1 min-h-0">
                {placeResults.length > 0 ? (
                  placeResults.map((place) => {
                    const iconOpt = resolveItineraryIcon('景点', place.icon);
                    const IconComp = iconOpt.Icon;
                    return (
                      <button
                        key={place.id}
                        type="button"
                        role="option"
                        data-testid={`map-search-place-${place.id}`}
                        onClick={() =>
                          handlePickSuggestedPlace({
                            name: place.name,
                            area: place.area,
                            mapX: place.mapX,
                            mapY: place.mapY,
                            icon: place.icon,
                          })
                        }
                        className="w-full min-h-[44px] px-2.5 py-2 rounded-lg hover:bg-[#F3E9D4] flex items-center justify-between gap-2 text-left cursor-pointer"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="w-6 h-6 rounded-full bg-[#F5EDDC] text-[#B85E47] flex items-center justify-center shrink-0">
                            <IconComp className="w-3.5 h-3.5" />
                          </span>
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-[#3E2F25] truncate">
                              {place.name}
                            </p>
                            <p className="text-[11px] text-[#7D6A5B] truncate">
                              {place.area}
                            </p>
                          </div>
                        </div>
                        <span className="shrink-0 text-[10.5px] font-bold text-[#B85E47] px-2 py-0.5 rounded bg-[#FAECE7]">
                          + 规划
                        </span>
                      </button>
                    );
                  })
                ) : (
                  <button
                    type="button"
                    role="option"
                    data-testid="map-search-custom-place"
                    onClick={handlePickCustomQuery}
                    className="w-full min-h-[44px] px-2.5 py-2 rounded-lg hover:bg-[#F3E9D4] flex items-center justify-between gap-2 text-left cursor-pointer"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <MapPin className="w-4 h-4 text-[#B85E47] shrink-0" />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#3E2F25] truncate">
                          {debouncedQuery}
                        </p>
                        <p className="text-[11px] text-[#7D6A5B] truncate">
                          {trip.destination}
                        </p>
                      </div>
                    </div>
                    <span className="shrink-0 text-[10.5px] font-bold text-[#B85E47] px-2 py-0.5 rounded bg-[#FAECE7]">
                      + 规划
                    </span>
                  </button>
                )}
              </div>
              <div className="shrink-0 px-3 py-1.5 bg-[#F5EDDC]/80 border-t border-dashed border-[#49382C]/14 text-[10px] font-mono text-[#8A7462] text-right">
                © OpenStreetMap contributors
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Single-Day Floating "← 返回全部天数" Paper Pill at Top-Left of Map */}
      {mapDayFilter !== 'all' && (
        <button
          type="button"
          data-testid="map-back-all-days"
          onClick={() => onChangeMapDayFilter('all')}
          className={`absolute z-30 min-h-[44px] px-4 rounded-full bg-[#FCF8EE]/96 border border-[#49382C]/22 hover:border-[#B85E47] text-[#3E2F25] shadow-[0_6px_16px_rgba(73,56,44,0.16)] inline-flex items-center gap-2 cursor-pointer transition-colors ${
            variant === 'desktop' ? 'top-[214px] left-5' : 'top-[62px] left-3'
          }`}
        >
          <span className="text-xs font-bold text-[#B85E47]">← 返回全部天数</span>
          <span
            aria-hidden="true"
            className="h-3.5 w-px bg-[#49382C]/20"
          />
          <span className="font-mono text-xs font-bold text-[#3E2F25] tabular-nums">
            Day {mapDayFilter} · {formatDayShortDate(trip.startDate, mapDayFilter)}
          </span>
        </button>
      )}

      {/* Reference-Style Vertical Stacked + / - Zoom Controls */}
      <div
        className={`absolute z-30 flex flex-col items-center gap-1.5 ${
          variant === 'desktop'
            ? 'bottom-5 right-[324px] xl:right-[354px]'
            : 'bottom-[184px] right-3'
        }`}
      >
        <div className="flex flex-col rounded-xl bg-[#FCF8EE]/96 border border-[#49382C]/22 shadow-[0_6px_16px_rgba(73,56,44,0.16)] overflow-hidden">
          <button
            type="button"
            data-testid="map-zoom-in"
            onClick={() => adjustZoom(0.2)}
            aria-label="放大地图"
            className="w-9 h-9 hover:bg-[#ECE1CA] text-[#49382C] flex items-center justify-center cursor-pointer border-b border-[#49382C]/14"
          >
            <Plus className="w-4 h-4" />
          </button>
          <button
            type="button"
            data-testid="map-zoom-out"
            onClick={() => adjustZoom(-0.2)}
            aria-label="缩小地图"
            className="w-9 h-9 hover:bg-[#ECE1CA] text-[#49382C] flex items-center justify-center cursor-pointer"
          >
            <Minus className="w-4 h-4" />
          </button>
        </div>

        {(scale !== 1 || Math.abs(pan.x) > 8 || Math.abs(pan.y) > 8) && (
          <button
            type="button"
            data-testid="map-zoom-reset"
            onClick={resetCamera}
            aria-label="重置地图缩放与视角"
            className="px-2 h-7 rounded-lg bg-[#FCF8EE]/96 border border-[#49382C]/22 shadow-xs text-[10px] font-mono font-bold text-[#B85E47] inline-flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            <span>{Math.round(scale * 100)}%</span>
          </button>
        )}
      </div>

      {/* Desktop Lightweight Google Maps Link beside Receipt */}
      {variant === 'desktop' && (
        <a
          href={googleMapsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="absolute bottom-5 left-[246px] xl:left-[270px] z-30 h-8 px-3 rounded-full bg-[#FCF8EE]/95 border border-[#49382C]/20 text-[11px] font-semibold text-[#49382C] hover:text-[#B85E47] hover:border-[#B85E47] inline-flex items-center gap-1.5 shadow-xs transition-colors whitespace-nowrap"
        >
          <Compass className="w-3.5 h-3.5 text-[#B85E47]" />
          <span>Google Maps 路线</span>
          <ExternalLink className="w-3 h-3 opacity-75" />
        </a>
      )}
    </>
  );

  return (
    <section
      ref={containerRef}
      aria-label="可缩放手绘水彩旅行地图"
      onWheel={handleWheel}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      className="relative w-full h-full overflow-hidden touch-none select-none cursor-grab active:cursor-grabbing bg-[#DFD3BA]"
    >
      {/* Oversized pannable canvas on mobile; full-bleed canvas on desktop */}
      <div
        className={
          variant === 'mobile'
            ? 'absolute -left-[24%] -top-[4%] w-[148%] h-[108%]'
            : 'w-full h-full'
        }
      >
        {mapCanvas}
      </div>

      {/* Map-Top Location Search, Day Filter & Vertical Zoom Controls */}
      {mapControls}

      {/* Desktop Nearby Photo Sticky-Note Popover (only shown in single-Day map after click) */}
      {variant === 'desktop' && mapDayFilter !== 'all' && selectedItem && (
        <MarkerPhotoStickyNote
          item={selectedItem}
          startDate={trip.startDate}
          memberCount={trip.members.length}
          canEdit={canEdit}
          isLocked={isLocked}
          googleMapsUrl={buildGoogleMapsDirectionsUrl(
            [selectedItem],
            trip.destination
          )}
          onClose={() => onSelectItem(null)}
          onToggleCompleted={() => onToggleItemCompleted(selectedItem.id)}
          onEdit={() => onEditItem(selectedItem)}
          style={getDesktopPopoverStyle(selectedItem)}
          className="absolute z-40 w-[288px]"
        />
      )}

      {/* Mobile Compact Nearby Sticky-Note Popover (sits cleanly above bottom 2-row deck) */}
      {variant === 'mobile' && mapDayFilter !== 'all' && selectedItem && (
        <div className="absolute left-3 right-3 bottom-[184px] z-40 flex justify-center pointer-events-none">
          <div className="pointer-events-auto w-full max-w-[356px]">
            <MarkerPhotoStickyNote
              item={selectedItem}
              startDate={trip.startDate}
              memberCount={trip.members.length}
              canEdit={canEdit}
              isLocked={isLocked}
              googleMapsUrl={buildGoogleMapsDirectionsUrl(
                [selectedItem],
                trip.destination
              )}
              onClose={() => onSelectItem(null)}
              onToggleCompleted={() => onToggleItemCompleted(selectedItem.id)}
              onEdit={() => onEditItem(selectedItem)}
            />
          </div>
        </div>
      )}

      {/* Subtle warm dim overlay when any corner object expands */}
      {dimmed && (
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[#49382C]/22 pointer-events-none transition-opacity duration-200 z-30"
        />
      )}
    </section>
  );
}

interface MarkerPhotoStickyNoteProps {
  item: ItineraryItem;
  startDate: string;
  memberCount: number;
  canEdit: boolean;
  isLocked: boolean;
  googleMapsUrl: string;
  onClose: () => void;
  onToggleCompleted: () => void;
  onEdit: () => void;
  style?: React.CSSProperties;
  className?: string;
}

function MarkerPhotoStickyNote({
  item,
  startDate,
  memberCount,
  canEdit,
  isLocked,
  googleMapsUrl,
  onClose,
  onToggleCompleted,
  onEdit,
  style,
  className = '',
}: MarkerPhotoStickyNoteProps) {
  const segments = useMemo(
    () => extractTextSegments(item.description),
    [item.description]
  );
  const perPerson =
    item.costAmount > 0
      ? Number((item.costAmount / Math.max(1, memberCount)).toFixed(0))
      : 0;
  const dateLabel = formatDayShortDate(startDate, item.day);
  const isUnconfirmed = item.confirmed === false;

  return (
    <div
      role="dialog"
      aria-label={`${item.title} 地点详情便签`}
      style={style}
      className={`rounded-xl bg-[#FBF7EE] border border-[#49382C]/22 shadow-[0_14px_34px_rgba(73,56,44,0.24)] overflow-hidden text-left ${className}`}
    >
      {/* Clean Paper Sticky-Note Header (No Per-Stop Photo) */}
      <div className="px-3.5 pt-3 pb-2 border-b border-dashed border-[#49382C]/14 flex items-start justify-between gap-2">
        <div className="flex items-start gap-1.5 min-w-0">
          {item.completed ? (
            <GreenCheckinStamp className="w-6 h-6 shrink-0 -ml-0.5" />
          ) : (
            <MapPin className="w-4 h-4 text-[#B85E47] shrink-0 mt-0.5" />
          )}
          <div className="min-w-0">
            <h3 className="font-serif text-sm font-bold text-[#49382C] leading-snug">
              {item.title}
            </h3>
            <p className="text-[11px] font-mono text-[#705C4E]">
              Day {item.day} ({dateLabel}) · {item.time} · {item.category}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="关闭地点详情便签"
          className="w-6 h-6 rounded-full hover:bg-[#ECE1CA] text-[#705C4E] flex items-center justify-center shrink-0 cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Body Metadata & Notes */}
      <div className="p-3 space-y-2">
        <div className="flex items-center justify-between gap-2 text-[11px] text-[#705C4E]">
          <span className="truncate">{item.location}</span>
          <span
            className={`shrink-0 font-semibold ${
              item.completed
                ? 'text-[#5C7756]'
                : isUnconfirmed
                  ? 'text-[#B85E47]'
                  : 'text-[#49382C]'
            }`}
          >
            {item.completed ? '已打卡' : isUnconfirmed ? '待确认' : '已确认'}
          </span>
        </div>

        {/* Budget & Booking Summary */}
        <div className="rounded-lg bg-[#F5EDDC] border border-dashed border-[#49382C]/18 px-2.5 py-1.5 text-[11px] text-[#49382C] font-medium flex items-center justify-between gap-2">
          <span className="truncate">
            {item.bookingNote ||
              (item.costAmount > 0
                ? `预估 ${formatCurrencyAmount(item.currency, item.costAmount)} · 人均 ${formatCurrencyAmount(item.currency, perPerson)}`
                : '免费游览')}
          </span>
          {item.isDayPrimary && (
            <Star
              className="w-3.5 h-3.5 text-[#B85E47] fill-[#B85E47] shrink-0"
              aria-label="当天地图主位置"
            />
          )}
        </div>

        {/* Companion Notes + Auto-linked Guides */}
        <div className="text-[11.5px] leading-relaxed text-[#49382C]/90">
          {segments.map((seg, i) =>
            seg.type === 'text' ? (
              <span key={i}>{seg.text}</span>
            ) : (
              <a
                key={i}
                href={seg.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-0.5 mx-0.5 px-1.5 py-0.5 rounded bg-[#FAECE7] text-[#B85E47] font-semibold text-[10.5px] hover:underline"
              >
                <span>{seg.platform}</span>
                <ExternalLink className="w-2.5 h-2.5" />
              </a>
            )
          )}
        </div>

        {/* Action Row */}
        <div className="pt-2 border-t border-dashed border-[#49382C]/15 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={isLocked}
              onClick={onToggleCompleted}
              className={`h-7 px-2.5 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-50 ${
                item.completed
                  ? 'bg-[#5C7756] text-[#FBF7EE]'
                  : 'bg-[#ECE1CA] text-[#49382C] hover:bg-[#5C7756] hover:text-[#FBF7EE]'
              }`}
            >
              {item.completed ? (
                <CheckCircle2 className="w-3.5 h-3.5" />
              ) : (
                <Circle className="w-3.5 h-3.5" />
              )}
              <span>{item.completed ? '已盖章打卡' : '打卡盖章'}</span>
            </button>

            {canEdit && (
              <button
                type="button"
                onClick={onEdit}
                className="h-7 px-2 rounded-lg bg-[#F5EDDC] border border-[#49382C]/18 hover:border-[#B85E47] hover:text-[#B85E47] text-[11px] font-semibold text-[#49382C] inline-flex items-center gap-1 cursor-pointer"
              >
                <Pencil className="w-3 h-3" />
                <span>编辑</span>
              </button>
            )}
          </div>

          <a
            href={googleMapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[11px] font-semibold text-[#B85E47] hover:underline inline-flex items-center gap-0.5 shrink-0"
          >
            <span>Google Maps</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      </div>
    </div>
  );
}
