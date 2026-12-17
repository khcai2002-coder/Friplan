import React, { useState } from 'react';
import {
  Check,
  ExternalLink,
  ListOrdered,
  MapPin,
  Navigation,
} from 'lucide-react';
import type { ItineraryItem } from '../types/trip';
import {
  buildGoogleMapsDirectionsUrl,
  getTimelineProgress,
  previewProjection,
  sortItineraryItems,
} from '../utils/tripRules';
import { DoodleCompass } from './NotebookDecor';

interface RouteMapCardProps {
  items: ItineraryItem[];
  destination: string;
  compact?: boolean;
  isLocked?: boolean;
  onSelectStop?: (item: ItineraryItem) => void;
}

export function RouteMapCard({
  items,
  destination,
  compact = false,
  isLocked = false,
  onSelectStop,
}: RouteMapCardProps) {
  const [offlineMode, setOfflineMode] = useState(false);
  const ordered = sortItineraryItems(items);
  const preview = previewProjection(ordered);
  const progress = getTimelineProgress(ordered);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const focusedId =
    selectedId && ordered.some((item) => item.id === selectedId)
      ? selectedId
      : progress.nextStopId ?? ordered[0]?.id ?? null;

  const mapsUrl = buildGoogleMapsDirectionsUrl(ordered, destination);

  const handleStopSelect = (item: ItineraryItem) => {
    setSelectedId(item.id);
    onSelectStop?.(item);
  };

  const nextStopItem = progress.nextStopId
    ? ordered.find((it) => it.id === progress.nextStopId) ?? null
    : null;

  return (
    <section
      aria-label="行程路线地图预览"
      className="notebook-card rounded-2xl p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2 min-w-0">
          <DoodleCompass className="w-5 h-5 text-[#C85A32] shrink-0" />
          <div className="min-w-0">
            <h3 className="font-serif text-base font-bold text-[#3B2E2A] truncate">
              {compact ? '路线顺序与打卡进度' : '交互路线手绘预览'}
            </h3>
            <p className="text-xs text-[#6E5D57] truncate">
              共 {ordered.length} 站 · 点击地图标记可直达对应事项
            </p>
          </div>
        </div>

        {!compact && (
          <button
            type="button"
            onClick={() => setOfflineMode((prev) => !prev)}
            aria-pressed={offlineMode}
            className="min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-medium border border-[#3B2E2A]/20 bg-[#FAF5EB] text-[#3B2E2A] hover:bg-[#F5EDE0] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#C85A32]"
          >
            {offlineMode ? (
              <>
                <MapPin className="w-3.5 h-3.5 text-[#C85A32]" />
                <span>切回手绘路线图</span>
              </>
            ) : (
              <>
                <ListOrdered className="w-3.5 h-3.5 text-[#C85A32]" />
                <span>离线地点顺序列表</span>
              </>
            )}
          </button>
        )}
      </div>

      {ordered.length === 0 ? (
        <div className="rounded-xl bg-[#FAF5EB] border border-dashed border-[#3B2E2A]/20 py-10 px-4 text-center">
          <p className="text-sm text-[#6E5D57]">
            当前筛选天数暂无地点，添加行程后将自动绘制路线。
          </p>
        </div>
      ) : offlineMode ? (
        <div
          className="rounded-xl bg-[#FAF5EB] border border-[#3B2E2A]/15 p-3.5 space-y-2.5"
          data-testid="offline-route-list"
        >
          <p className="text-xs text-[#6E5D57] pb-1 border-b border-dashed border-[#3B2E2A]/15">
            无网络离线降级视图 · 按先后顺序保存于本地缓存（点击可定位事项）
          </p>
          <ol className="space-y-1.5">
            {ordered.map((item, idx) => {
              const isDone = Boolean(item.completed);
              const isNext = item.id === progress.nextStopId;
              return (
                <li
                  key={item.id}
                  className="border-b border-[#3B2E2A]/8 last:border-b-0"
                >
                  <button
                    type="button"
                    onClick={() => handleStopSelect(item)}
                    className="w-full flex items-start gap-3 py-2 px-1.5 rounded-lg text-left hover:bg-[#F5EDE0] transition-colors cursor-pointer"
                  >
                    <span
                      className={`w-6 h-6 rounded-full text-[#FFFDF8] font-mono text-xs font-semibold flex items-center justify-center shrink-0 mt-0.5 tabular-nums ${
                        isDone
                          ? 'bg-[#5A7D66]'
                          : isNext
                            ? 'bg-[#C85A32]'
                            : 'bg-[#3B2E2A]'
                      }`}
                    >
                      {isDone ? <Check className="w-3.5 h-3.5 stroke-[2.8]" /> : idx + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`text-sm font-semibold truncate ${
                            isDone ? 'text-[#6E5D57] line-through' : 'text-[#3B2E2A]'
                          }`}
                        >
                          {item.title}
                        </span>
                        <span className="text-xs font-mono text-[#6E5D57] whitespace-nowrap shrink-0 tabular-nums">
                          第{item.day}天 {item.time}
                        </span>
                      </div>
                      <p className="text-xs text-[#6E5D57] truncate mt-0.5">
                        {item.location}
                        {isNext ? ' · 下一站' : isDone ? ' · 已打卡' : ''}
                      </p>
                    </div>
                  </button>
                </li>
              );
            })}
          </ol>
        </div>
      ) : (
        <div className="space-y-3">
          <div
            className={`relative rounded-xl overflow-hidden border border-[#3B2E2A]/15 bg-[#F4EAD8] ${
              compact ? 'h-48 sm:h-52' : 'h-64 sm:h-72'
            }`}
            data-testid="svg-route-map"
          >
            <svg
              viewBox="0 0 400 240"
              className="w-full h-full select-none"
              role="img"
              aria-label={`${destination} 路线进度预览图，共 ${ordered.length} 个站点，已打卡 ${progress.completedCount} 站`}
            >
              {/* Hand-drawn cream paper topography & water edge */}
              <rect x="0" y="0" width="400" height="240" fill="#F5ECD9" />
              <path
                d="M-10 185 Q 90 165, 175 190 T 415 170 L 415 250 L -10 250 Z"
                fill="#DCE5DF"
                opacity="0.72"
              />
              <path
                d="M-10 50 Q 110 30, 210 62 T 410 40"
                fill="none"
                stroke="#DFD0B7"
                strokeWidth="1.2"
                strokeDasharray="4 4"
              />
              <path
                d="M-10 118 Q 130 98, 245 128 T 410 112"
                fill="none"
                stroke="#DFD0B7"
                strokeWidth="1.2"
                strokeDasharray="4 4"
              />
              <path
                d="M95 -10 Q 115 95, 88 250"
                fill="none"
                stroke="#E5D8C0"
                strokeWidth="1.4"
              />
              <path
                d="M250 -10 Q 230 100, 268 250"
                fill="none"
                stroke="#E5D8C0"
                strokeWidth="1.4"
              />

              {/* Per-segment route progress lines: solid terracotta for completed leg, dashed muted sand for upcoming */}
              {ordered.slice(0, -1).map((fromItem, idx) => {
                const toItem = ordered[idx + 1];
                const x1 = preview.x(fromItem.lng) * 4;
                const y1 = preview.y(fromItem.lat) * 2.4;
                const x2 = preview.x(toItem.lng) * 4;
                const y2 = preview.y(toItem.lat) * 2.4;
                const legCompleted = Boolean(fromItem.completed);

                return (
                  <g key={`${fromItem.id}-${toItem.id}`}>
                    {/* Pale base track for clear route continuity */}
                    <line
                      x1={x1}
                      y1={y1}
                      x2={x2}
                      y2={y2}
                      stroke="#E2D3BC"
                      strokeWidth={legCompleted ? 5.5 : 2.2}
                      strokeLinecap="round"
                      strokeDasharray={legCompleted ? undefined : '5 5'}
                    />
                    {/* Terracotta progress fill along completed legs leading into the next stop */}
                    {legCompleted ? (
                      <line
                        x1={x1}
                        y1={y1}
                        x2={x2}
                        y2={y2}
                        stroke="#C85A32"
                        strokeWidth="3.2"
                        strokeLinecap="round"
                        data-route-segment="completed"
                      />
                    ) : (
                      <line
                        x1={x1}
                        y1={y1}
                        x2={x2}
                        y2={y2}
                        stroke="#B89E82"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeDasharray="5 5"
                        data-route-segment="upcoming"
                      />
                    )}
                  </g>
                );
              })}

              {/* Numbered interactive pins reflecting visited / next / upcoming status */}
              {ordered.map((item, idx) => {
                const cx = preview.x(item.lng) * 4;
                const cy = preview.y(item.lat) * 2.4;
                const isDone = Boolean(item.completed);
                const isNext = item.id === progress.nextStopId;
                const isFocused = focusedId === item.id;

                const pinFill = isDone
                  ? '#5A7D66'
                  : isNext
                    ? '#C85A32'
                    : '#3B2E2A';

                return (
                  <g
                    key={item.id}
                    transform={`translate(${cx}, ${cy})`}
                    className="cursor-pointer"
                    role="button"
                    tabIndex={0}
                    aria-label={`定位到第 ${idx + 1} 站：${item.title}${
                      isDone ? '（已打卡）' : isNext ? '（下一站）' : ''
                    }`}
                    onClick={() => handleStopSelect(item)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleStopSelect(item);
                      }
                    }}
                  >
                    {isNext && (
                      <circle
                        r="19"
                        fill="#C85A32"
                        opacity="0.22"
                      />
                    )}
                    {isFocused && !isNext && (
                      <circle
                        r="16.5"
                        fill="none"
                        stroke="#D98A3C"
                        strokeWidth="2"
                        strokeDasharray="3 2"
                      />
                    )}
                    <circle
                      r={isNext ? 13 : 11}
                      fill={pinFill}
                      stroke="#FFFDF8"
                      strokeWidth="2.5"
                    />
                    <text
                      textAnchor="middle"
                      dy="4"
                      fill="#FFFDF8"
                      fontSize="10.5"
                      fontWeight="700"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {idx + 1}
                    </text>
                  </g>
                );
              })}
            </svg>

            {/* Minimal route legend tucked cleanly at top-left of map canvas */}
            <div className="absolute top-2.5 left-2.5 px-2.5 py-1 rounded-lg bg-[#FFFDF8]/90 backdrop-blur-[2px] border border-[#3B2E2A]/12 flex items-center gap-2.5 text-[10px] font-medium text-[#4A3B36] pointer-events-none">
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-[#5A7D66]" />
                已打卡
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-[#C85A32]" />
                下一站
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-[#3B2E2A]" />
                待前往
              </span>
            </div>

            {/* Accessible stop selector strip for screen readers & keyboard users */}
            <div className="sr-only">
              {ordered.map((item, idx) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleStopSelect(item)}
                >
                  跳至第 {idx + 1} 站：{item.title}
                </button>
              ))}
            </div>
          </div>

          {/* Integrated Check-in Progress Bar (replaces the old Stop #1 preview box) */}
          <div
            data-testid="timeline-progress-bar"
            className="rounded-xl bg-[#FAF5EB] border border-[#3B2E2A]/12 px-3.5 py-3 space-y-2"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-[#3B2E2A] inline-flex items-center gap-1.5">
                <Navigation className="w-3.5 h-3.5 text-[#C85A32] shrink-0" />
                <span>
                  已打卡{' '}
                  <strong className="font-mono tabular-nums text-[#C85A32]">
                    {progress.completedCount} / {progress.totalCount}
                  </strong>{' '}
                  站
                </span>
              </span>

              {nextStopItem ? (
                <button
                  type="button"
                  onClick={() => handleStopSelect(nextStopItem)}
                  className="text-[#C85A32] font-semibold truncate max-w-full sm:max-w-[68%] hover:underline cursor-pointer text-left"
                  title="点击定位到下一站事项"
                >
                  下一站：第{progress.nextStopDay}天 {progress.nextStopTime} ·{' '}
                  {progress.nextStopTitle}
                </button>
              ) : (
                <span className="text-[#5A7D66] font-semibold">
                  本段行程已全部打卡完成
                </span>
              )}
            </div>

            <div
              role="progressbar"
              aria-label="行程打卡进度"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={progress.progressPercent}
              className="h-2 w-full rounded-full bg-[#E8DCC8] overflow-hidden"
            >
              <div
                className="h-full rounded-full bg-[#C85A32] transition-all duration-300"
                style={{ width: `${progress.progressPercent}%` }}
              />
            </div>

            <p className="text-[11px] text-[#85726B]">
              {isLocked
                ? '行程已锁定，路线与打卡进度为历史归档状态。'
                : '点击地图上编号圆点可直接跳转并展开对应事项；轻点时间轴图标圆点可一键打卡。'}
            </p>
          </div>
        </div>
      )}

      <div className="mt-3.5 flex flex-wrap items-center gap-2.5">
        <a
          href={mapsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="sticker-btn min-h-[44px] px-4 py-2 rounded-2xl bg-[#C85A32] text-[#FFFDF8] hover:bg-[#B44D28] inline-flex items-center justify-center gap-2 text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C85A32]"
        >
          <Navigation className="w-4 h-4" />
          <span>打开 Google 地图</span>
          <ExternalLink className="w-3.5 h-3.5 opacity-85" />
        </a>
      </div>
    </section>
  );
}
