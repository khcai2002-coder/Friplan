import React, { useEffect, useState } from 'react';
import {
  Crosshair,
  ExternalLink,
  FolderOpen,
  Link2,
  Lock,
  MapPin,
  X,
} from 'lucide-react';
import type { ItineraryIconKey, ItineraryItem, Trip } from '../types/trip';
import {
  buildGoogleMapsSearchUrl,
  filterPlaceSuggestions,
  mockCityCenter,
  type PlaceSuggestion,
} from '../data/mockPlaces';
import {
  getCategoryForIcon,
  getDefaultIconForCategory,
  ITINERARY_ICON_OPTIONS,
} from './ItineraryIcons';
import { previewProjection } from '../utils/tripRules';
import { StickerButton } from './NotebookDecor';

function ModalBackdrop({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#2B1F1B]/45 backdrop-blur-[2px] p-0 sm:p-4"
    >
      <div className="w-full sm:max-w-lg bg-[#FFFDF8] border-t-2 sm:border-2 border-[#3B2E2A]/20 rounded-t-3xl sm:rounded-3xl shadow-2xl max-h-[88vh] flex flex-col overflow-hidden">
        <div className="px-5 pt-4 pb-3 border-b border-dashed border-[#3B2E2A]/15 flex items-center justify-between gap-2">
          <h2 className="font-serif text-lg font-bold text-[#3B2E2A]">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭弹窗"
            className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-[#6E5D57] hover:bg-[#F5EDE0] hover:text-[#3B2E2A] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-5 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

function calcDaysInclusive(startStr: string, endStr: string): number {
  const [sy, sm, sd] = startStr.split('-').map(Number);
  const [ey, em, ed] = endStr.split('-').map(Number);
  if (!sy || !sm || !sd || !ey || !em || !ed) return 1;
  const startUtc = Date.UTC(sy, sm - 1, sd);
  const endUtc = Date.UTC(ey, em - 1, ed);
  return Math.round((endUtc - startUtc) / 86400000) + 1;
}

export function CreateTripModal({
  onClose,
  onCreate,
}: {
  onClose: () => void;
  onCreate: (input: {
    title: string;
    destination: string;
    startDate: string;
    endDate: string;
    daysCount: number;
  }) => void;
}) {
  const [title, setTitle] = useState('');
  const [destination, setDestination] = useState('');
  const [startDate, setStartDate] = useState('2027-03-10');
  const [endDate, setEndDate] = useState('2027-03-13');
  const [error, setError] = useState('');

  const computedDays = calcDaysInclusive(startDate, endDate);

  const handleStartDateChange = (nextStart: string) => {
    setStartDate(nextStart);
    if (nextStart && endDate && nextStart > endDate) {
      setEndDate(nextStart);
    }
    setError('');
  };

  const handleEndDateChange = (nextEnd: string) => {
    setEndDate(nextEnd);
    setError('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !destination.trim()) {
      setError('请填写行程名称和目的地');
      return;
    }
    if (!startDate || !endDate || computedDays < 1) {
      setError('返回日期不能早于出发日期');
      return;
    }
    onCreate({
      title: title.trim(),
      destination: destination.trim(),
      startDate,
      endDate,
      daysCount: Math.max(1, Math.min(30, computedDays)),
    });
  };

  return (
    <ModalBackdrop title="新建一本结伴旅行手账" onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="new-trip-title"
            className="block text-xs font-semibold text-[#3B2E2A] mb-1.5"
          >
            行程标题 *
          </label>
          <input
            id="new-trip-title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="例如：清迈慢生活与周末市集"
            className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#FAF5EB] border border-[#3B2E2A]/20 text-sm text-[#3B2E2A] focus:outline-none focus:border-[#C85A32]"
          />
        </div>

        <div>
          <label
            htmlFor="new-trip-dest"
            className="block text-xs font-semibold text-[#3B2E2A] mb-1.5"
          >
            目的地 *
          </label>
          <input
            id="new-trip-dest"
            type="text"
            value={destination}
            onChange={(e) => setDestination(e.target.value)}
            placeholder="例如：泰国 · 清迈"
            className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#FAF5EB] border border-[#3B2E2A]/20 text-sm text-[#3B2E2A] focus:outline-none focus:border-[#C85A32]"
          />
        </div>

        <div className="space-y-1.5">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="new-trip-date"
                className="block text-xs font-semibold text-[#3B2E2A] mb-1.5"
              >
                出发日期
              </label>
              <input
                id="new-trip-date"
                type="date"
                value={startDate}
                onChange={(e) => handleStartDateChange(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-[#FAF5EB] border border-[#3B2E2A]/20 text-sm font-mono text-[#3B2E2A] focus:outline-none focus:border-[#C85A32]"
              />
            </div>
            <div>
              <label
                htmlFor="new-trip-end-date"
                className="block text-xs font-semibold text-[#3B2E2A] mb-1.5"
              >
                返回日期
              </label>
              <input
                id="new-trip-end-date"
                type="date"
                min={startDate}
                value={endDate}
                onChange={(e) => handleEndDateChange(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-[#FAF5EB] border border-[#3B2E2A]/20 text-sm font-mono text-[#3B2E2A] focus:outline-none focus:border-[#C85A32]"
              />
            </div>
          </div>

          {computedDays >= 1 && (
            <p className="text-[11px] text-[#6E5D57] font-mono tabular-nums">
              将自动生成共 <strong className="text-[#C85A32]">{Math.min(30, computedDays)}</strong> 天行程（{startDate} ~ {endDate}）
            </p>
          )}
        </div>

        {error && <p className="text-xs text-[#8F3524] font-medium">{error}</p>}

        <div className="pt-2 flex gap-2.5">
          <StickerButton type="submit" variant="primary" size="md" className="flex-1">
            创建并进入手账
          </StickerButton>
          <StickerButton
            type="button"
            variant="neutral"
            size="md"
            onClick={onClose}
          >
            取消
          </StickerButton>
        </div>
      </form>
    </ModalBackdrop>
  );
}

export function InviteJoinModal({
  onClose,
  onConfirmJoin,
}: {
  onClose: () => void;
  onConfirmJoin: () => void;
}) {
  return (
    <ModalBackdrop title="通过熟人邀请链接加入预览" onClose={onClose}>
      <div className="space-y-4">
        <div className="rounded-2xl bg-[#FAF5EB] border border-dashed border-[#C85A32]/40 p-4 space-y-2">
          <p className="text-xs font-semibold text-[#C85A32] inline-flex items-center gap-1.5">
            <Link2 className="w-4 h-4" />
            收到来自「阿木」的行程邀请
          </p>
          <h3 className="font-serif text-lg font-bold text-[#3B2E2A]">
            里斯本暖阳与电车之行（4天）
          </h3>
          <p className="text-xs text-[#6E5D57] leading-relaxed">
            仅持有专属邀请链接的受邀旅伴可加入。加入后你将以「同行朋友」身份参与行程添加、24小时投票与行前备忘协作。
          </p>
        </div>

        <div className="flex gap-2.5">
          <StickerButton
            variant="primary"
            size="md"
            className="flex-1"
            onClick={onConfirmJoin}
          >
            以同行朋友身份加入并进入
          </StickerButton>
          <StickerButton variant="neutral" size="md" onClick={onClose}>
            稍后
          </StickerButton>
        </div>
      </div>
    </ModalBackdrop>
  );
}

export function AddOrEditItemModal({
  mode,
  daysCount,
  destination,
  existingItems,
  initialItem,
  defaultSubmissionMode = 'direct',
  onClose,
  onSaveDirect,
  onSubmitPoll,
}: {
  mode: 'add' | 'edit';
  daysCount: number;
  destination: string;
  existingItems: ItineraryItem[];
  initialItem?: ItineraryItem | null;
  defaultSubmissionMode?: 'direct' | 'poll';
  onClose: () => void;
  onSaveDirect: (item: Omit<ItineraryItem, 'id' | 'createdBy'> & { id?: string }) => void;
  onSubmitPoll: (proposal: {
    title: string;
    day: number;
    time: string;
    location: string;
    description: string;
    costAmount: number;
    currency: string;
    category: ItineraryItem['category'];
    icon?: ItineraryIconKey;
    lat: number;
    lng: number;
  }) => void;
}) {
  const [submitMode, setSubmitMode] = useState<'direct' | 'poll'>(
    mode === 'edit' ? 'direct' : defaultSubmissionMode
  );
  const [title, setTitle] = useState(initialItem?.title ?? '');
  const [day, setDay] = useState(initialItem?.day ?? 1);
  const [time, setTime] = useState(initialItem?.time ?? '10:30');
  const [location, setLocation] = useState(initialItem?.location ?? '');
  const [selectedIcon, setSelectedIcon] = useState<ItineraryIconKey>(
    initialItem?.icon ??
      (initialItem ? getDefaultIconForCategory(initialItem.category) : 'camera')
  );
  const center = mockCityCenter(destination);
  const [lat, setLat] = useState(initialItem?.lat ?? center?.lat ?? existingItems[0]?.lat ?? 0);
  const [lng, setLng] = useState(initialItem?.lng ?? center?.lng ?? existingItems[0]?.lng ?? 0);
  const [preview, setPreview] = useState(() => previewProjection([...existingItems, { lat, lng }]));
  const [pinPlaced, setPinPlaced] = useState<boolean>(Boolean(initialItem));
  const [showSuggestions, setShowSuggestions] = useState<boolean>(false);
  const [costAmount, setCostAmount] = useState(
    initialItem ? String(initialItem.costAmount) : '30'
  );
  const [currency, setCurrency] = useState(initialItem?.currency ?? 'EUR');
  const [confirmed, setConfirmed] = useState<boolean>(
    initialItem?.confirmed !== false
  );
  const [description, setDescription] = useState(initialItem?.description ?? '');
  const [error, setError] = useState('');

  const suggestions = filterPlaceSuggestions(destination, location);
  const otherItems = existingItems.filter((it) => it.id !== initialItem?.id);

  const handlePickSuggestion = (place: PlaceSuggestion) => {
    setLocation(`${place.name} · ${place.area}`);
    if (!title.trim()) {
      setTitle(place.name);
    }
    setSelectedIcon(place.icon);
    const point = { lat: place.lat ?? preview.lat(50), lng: place.lng ?? preview.lng(50) };
    setLat(point.lat);
    setLng(point.lng);
    setPreview(previewProjection([...existingItems, point]));
    setPinPlaced(true);
    setShowSuggestions(false);
  };

  const handleMiniMapClick = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const rawX = ((e.clientX - rect.left) / rect.width) * 100;
    const rawY = ((e.clientY - rect.top) / rect.height) * 100;
    setLng(preview.lng(Math.round(Math.max(10, Math.min(90, rawX)))));
    setLat(preview.lat(Math.round(Math.max(14, Math.min(86, rawY)))));
    setPinPlaced(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !location.trim()) {
      setError('请填写景点/事项名称以及地点位置');
      return;
    }
    const parsedCost = Number(costAmount);
    if (Number.isNaN(parsedCost) || parsedCost < 0) {
      setError('请输入有效的预算数字');
      return;
    }

    const derivedCategory = getCategoryForIcon(selectedIcon);

    const payload = {
      title: title.trim(),
      day,
      time,
      location: location.trim(),
      description: description.trim(),
      costAmount: parsedCost,
      currency: currency.trim().toUpperCase() || 'EUR',
      category: derivedCategory,
      icon: selectedIcon,
      lat,
      lng,
    };

    if (mode === 'add' && submitMode === 'poll') {
      onSubmitPoll(payload);
    } else {
      onSaveDirect({
        ...payload,
        id: initialItem?.id,
        completed: initialItem?.completed,
        confirmed,
        isDayPrimary: initialItem?.isDayPrimary,
      });
    }
  };

  return (
    <ModalBackdrop
      title={mode === 'edit' ? '编辑行程事项' : '添加景点 / 发起24小时投票'}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-3.5">
        {mode === 'add' && (
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#F5EDE0] border border-[#3B2E2A]/12">
            <button
              type="button"
              onClick={() => setSubmitMode('direct')}
              className={`min-h-[38px] rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                submitMode === 'direct'
                  ? 'bg-[#FFFDF8] text-[#C85A32] shadow-xs'
                  : 'text-[#6E5D57]'
              }`}
            >
              直接加入行程
            </button>
            <button
              type="button"
              onClick={() => setSubmitMode('poll')}
              className={`min-h-[38px] rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                submitMode === 'poll'
                  ? 'bg-[#FFFDF8] text-[#C85A32] shadow-xs'
                  : 'text-[#6E5D57]'
              }`}
            >
              提交24小时投票
            </button>
          </div>
        )}

        <div>
          <label
            htmlFor="item-title"
            className="block text-xs font-semibold text-[#3B2E2A] mb-1"
          >
            景点 / 事项名称 *
          </label>
          <input
            id="item-title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="例如：粉色街角早午餐馆"
            className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#FAF5EB] border border-[#3B2E2A]/20 text-sm text-[#3B2E2A] focus:outline-none focus:border-[#C85A32]"
          />
        </div>

        {/* Day & Time Row (Category merged into unified Icon & Type Picker below) */}
        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label
              htmlFor="item-day"
              className="block text-xs font-semibold text-[#3B2E2A] mb-1"
            >
              天数
            </label>
            <select
              id="item-day"
              value={day}
              onChange={(e) => setDay(Number(e.target.value))}
              className="w-full min-h-[44px] px-2.5 rounded-xl bg-[#FAF5EB] border border-[#3B2E2A]/20 text-sm text-[#3B2E2A]"
            >
              {Array.from({ length: daysCount }, (_, i) => (
                <option key={i + 1} value={i + 1}>
                  第{i + 1}天
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="item-time"
              className="block text-xs font-semibold text-[#3B2E2A] mb-1"
            >
              时间
            </label>
            <input
              id="item-time"
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className="w-full min-h-[44px] px-2.5 rounded-xl bg-[#FAF5EB] border border-[#3B2E2A]/20 text-sm font-mono text-[#3B2E2A]"
            />
          </div>
        </div>

        {/* Unified Type & Icon Picker (3x3 compact grid, zero duplication) */}
        <div>
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <span className="text-xs font-semibold text-[#3B2E2A]">
              类型与图标标记
            </span>
            <span className="text-[11px] text-[#85726B]">
              归类：{getCategoryForIcon(selectedIcon)}
            </span>
          </div>
          <div
            role="group"
            aria-label="选择类型与时间轴图标标记"
            className="grid grid-cols-3 gap-1.5"
          >
            {/* Ticket and compass both mean 活动. Preserve existing ticket icons. */}
            {ITINERARY_ICON_OPTIONS.filter(
              (opt) => opt.key !== (initialItem?.icon === 'ticket' ? 'compass' : 'ticket')
            ).map((opt) => {
              const OptIcon = opt.Icon;
              const active = selectedIcon === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setSelectedIcon(opt.key)}
                  aria-pressed={active}
                  className={`min-h-11 px-2.5 py-1.5 rounded-xl border flex items-center justify-center gap-1.5 text-xs font-medium cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#FCEEE8] border-[#C85A32] text-[#963F24] shadow-2xs'
                      : 'bg-[#FAF5EB] border-[#3B2E2A]/15 text-[#6E5D57] hover:border-[#C85A32]/45'
                  }`}
                >
                  <OptIcon className="w-3.5 h-3.5 shrink-0" />
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Location Search + Interactive Mini-Map Pin Picker */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="item-location"
              className="text-xs font-semibold text-[#3B2E2A]"
            >
              地点位置与地图落点 *
            </label>
            {location.trim() && (
              <a
                href={buildGoogleMapsSearchUrl(location, destination)}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[11px] font-medium text-[#C85A32] hover:underline inline-flex items-center gap-0.5 whitespace-nowrap"
              >
                <span>Google 地图核对</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </div>

          <div className="relative">
            <MapPin className="w-4 h-4 text-[#C85A32] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="item-location"
              type="text"
              value={location}
              onFocus={() => setShowSuggestions(true)}
              onChange={(e) => {
                setLocation(e.target.value);
                setShowSuggestions(true);
              }}
              placeholder={`输入或选择 ${destination} 地标，如：贝伦塔、Time Out Market...`}
              className="w-full min-h-[44px] pl-9 pr-3.5 rounded-xl bg-[#FAF5EB] border border-[#3B2E2A]/20 text-sm text-[#3B2E2A] focus:outline-none focus:border-[#C85A32]"
            />
          </div>

          {/* Local Place Candidate Suggestions */}
          {showSuggestions && suggestions.length > 0 && (
            <div
              role="listbox"
              aria-label="推荐地点列表"
              data-testid="location-suggestions"
              className="rounded-xl bg-[#FFFDF8] border border-[#3B2E2A]/18 shadow-sm divide-y divide-dashed divide-[#3B2E2A]/10 overflow-hidden"
            >
              <div className="px-3 py-1.5 bg-[#FAF5EB] flex items-center justify-between text-[11px] text-[#6E5D57]">
                <span>匹配到的内置常用地标（点选自动落点到地图）</span>
                <button
                  type="button"
                  onClick={() => setShowSuggestions(false)}
                  className="text-[#C85A32] font-medium hover:underline cursor-pointer"
                >
                  收起
                </button>
              </div>
              {suggestions.map((place) => (
                <button
                  key={place.id}
                  type="button"
                  role="option"
                  aria-selected={location.includes(place.name)}
                  onClick={() => handlePickSuggestion(place)}
                  className="w-full px-3 py-2 text-left hover:bg-[#FCEEE8]/60 transition-colors flex items-center justify-between gap-2 cursor-pointer"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#3B2E2A] truncate">
                      {place.name}
                    </p>
                    <p className="text-[11px] text-[#85726B] truncate">
                      {place.area}
                    </p>
                  </div>
                  <span className="text-[11px] font-medium text-[#C85A32] whitespace-nowrap shrink-0">
                    选定落点
                  </span>
                </button>
              ))}
            </div>
          )}

          {/* Interactive Hand-Drawn Mini-Map to place/adjust the pin directly */}
          <div className="rounded-xl border border-[#3B2E2A]/15 bg-[#F4EAD8] overflow-hidden">
            <div className="px-3 py-1.5 bg-[#FAF5EB]/90 border-b border-[#3B2E2A]/10 flex items-center justify-between gap-2 text-[11px]">
              <span className="text-[#4A3B36] font-medium inline-flex items-center gap-1">
                <Crosshair className="w-3.5 h-3.5 text-[#C85A32]" />
                <span>点击下方手绘地图可直接调整落点</span>
              </span>
              <span className="font-mono text-[#6E5D57] tabular-nums">
                {pinPlaced ? `已定标 (${lat.toFixed(4)}, ${lng.toFixed(4)})` : '默认中心落点'}
              </span>
            </div>
            <svg
              viewBox="0 0 400 180"
              data-testid="modal-mini-map"
              onClick={handleMiniMapClick}
              role="img"
              aria-label="点击手绘地图放置新地点标记"
              className="w-full h-32 block cursor-crosshair select-none"
            >
              <rect x="0" y="0" width="400" height="180" fill="#F5ECD9" />
              <path
                d="M-10 142 Q 95 124, 185 148 T 415 130 L 415 190 L -10 190 Z"
                fill="#DCE5DF"
                opacity="0.72"
              />
              <path
                d="M-10 42 Q 115 24, 215 52 T 410 34"
                fill="none"
                stroke="#DFD0B7"
                strokeWidth="1.2"
                strokeDasharray="4 4"
              />
              <path
                d="M110 -10 Q 125 80, 95 190"
                fill="none"
                stroke="#E5D8C0"
                strokeWidth="1.2"
              />
              <path
                d="M275 -10 Q 255 85, 290 190"
                fill="none"
                stroke="#E5D8C0"
                strokeWidth="1.2"
              />

              {/* Existing trip stops for spatial reference */}
              {otherItems.length > 1 && (
                <polyline
                  points={otherItems
                    .map((it) => `${preview.x(it.lng) * 4},${preview.y(it.lat) * 1.8}`)
                    .join(' ')}
                  fill="none"
                  stroke="#C8B69E"
                  strokeWidth="1.6"
                  strokeDasharray="4 4"
                />
              )}
              {otherItems.map((it, idx) => (
                <g
                  key={it.id}
                  transform={`translate(${preview.x(it.lng) * 4}, ${preview.y(it.lat) * 1.8})`}
                  opacity="0.7"
                >
                  <circle r="8" fill="#6E5D57" stroke="#FFFDF8" strokeWidth="1.5" />
                  <text
                    textAnchor="middle"
                    dy="3.2"
                    fill="#FFFDF8"
                    fontSize="8.5"
                    fontWeight="700"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {idx + 1}
                  </text>
                </g>
              ))}

              {/* New / Edited stop live pin */}
              <g transform={`translate(${preview.x(lng) * 4}, ${preview.y(lat) * 1.8})`}>
                <circle r="18" fill="#C85A32" opacity="0.22" />
                <circle r="11" fill="#C85A32" stroke="#FFFDF8" strokeWidth="2.5" />
                <text
                  textAnchor="middle"
                  dy="3.5"
                  fill="#FFFDF8"
                  fontSize="9.5"
                  fontWeight="700"
                >
                  新
                </text>
              </g>
            </svg>
          </div>
          <p className="text-[11px] text-[#85726B] leading-relaxed">
            提示：本原型未接入付费地图接口，点选上方地标或点击手绘地图即可确定路线图落点；保存后会自动连入行程路线图，并在「打开 Google 地图」中按地点名自动生成导航路径。
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label
              htmlFor="item-currency"
              className="block text-xs font-semibold text-[#3B2E2A] mb-1"
            >
              币种代码
            </label>
            <select
              id="item-currency"
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl bg-[#FAF5EB] border border-[#3B2E2A]/20 text-sm font-mono text-[#3B2E2A]"
            >
              <option value="EUR">EUR（欧元）</option>
              <option value="MYR">MYR（马币）</option>
              <option value="JPY">JPY（日元）</option>
              <option value="CNY">CNY（人民币）</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="item-cost"
              className="block text-xs font-semibold text-[#3B2E2A] mb-1"
            >
              估算预算
            </label>
            <input
              id="item-cost"
              type="number"
              min={0}
              step="1"
              value={costAmount}
              onChange={(e) => setCostAmount(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl bg-[#FAF5EB] border border-[#3B2E2A]/20 text-sm font-mono text-[#3B2E2A]"
            />
          </div>
        </div>

        {(mode === 'edit' || submitMode === 'direct') && (
          <div className="flex items-center justify-between gap-2 rounded-xl bg-[#F5EDDC]/80 border border-[#D8C4A4] px-3 py-2">
            <div>
              <p className="text-xs font-semibold text-[#49382C]">地点确认状态</p>
              <p className="text-[11px] text-[#7C6552]">
                待确认地点将在地图上以半透明贴纸展示
              </p>
            </div>
            <div className="inline-flex rounded-lg bg-[#FBF7EE] border border-[#D8C4A4] p-0.5 shrink-0">
              <button
                type="button"
                onClick={() => setConfirmed(true)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-bold cursor-pointer ${
                  confirmed
                    ? 'bg-[#5C7756] text-[#FBF7EE]'
                    : 'text-[#705C4E]'
                }`}
              >
                已确认
              </button>
              <button
                type="button"
                onClick={() => setConfirmed(false)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-bold cursor-pointer ${
                  !confirmed
                    ? 'bg-[#B85E47] text-[#FBF7EE]'
                    : 'text-[#705C4E]'
                }`}
              >
                待确认
              </button>
            </div>
          </div>
        )}

        <div>
          <label
            htmlFor="item-desc"
            className="block text-xs font-semibold text-[#3B2E2A] mb-1"
          >
            备注与攻略链接（自动识别小红书 / Instagram 链接）
          </label>
          <textarea
            id="item-desc"
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="贴入小红书或 Instagram 链接会自动高亮，如 https://www.xiaohongshu.com/explore/..."
            className="w-full p-3 rounded-xl bg-[#FAF5EB] border border-[#3B2E2A]/20 text-sm text-[#3B2E2A] focus:outline-none focus:border-[#C85A32]"
          />
        </div>

        {error && <p className="text-xs text-[#8F3524] font-medium">{error}</p>}

        <div className="pt-2 flex gap-2.5">
          <StickerButton type="submit" variant="primary" size="md" className="flex-1">
            {mode === 'edit'
              ? '保存修改'
              : submitMode === 'poll'
                ? '发起24小时投票'
                : '确认加入行程'}
          </StickerButton>
          <StickerButton type="button" variant="neutral" size="md" onClick={onClose}>
            取消
          </StickerButton>
        </div>
      </form>
    </ModalBackdrop>
  );
}

export function AlbumNoticeModal({
  trip,
  onClose,
}: {
  trip: Trip;
  onClose: () => void;
}) {
  return (
    <ModalBackdrop title="跳转外部网盘 / 共享相册" onClose={onClose}>
      <div className="space-y-4">
        <div className="rounded-2xl bg-[#FAF5EB] border border-dashed border-[#D98A3C]/45 p-4 space-y-2">
          <p className="text-xs font-semibold text-[#C85A32] inline-flex items-center gap-1.5">
            <FolderOpen className="w-4 h-4" />
            {trip.albumLabel}
          </p>
          <p className="text-xs font-mono text-[#6E5D57] break-all">
            {trip.albumUrl}
          </p>
          <p className="text-xs text-[#4A3B36] leading-relaxed">
            为保持手账轻量与离线秒开，Friplan 不提供应用内照片/视频上传与托管，请直接跳转至团队熟悉的网盘或云相册查看原图与视频。
          </p>
        </div>

        <div className="flex gap-2.5">
          <a
            href={trip.albumUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={onClose}
            className="sticker-btn flex-1 min-h-[44px] px-4 py-2 rounded-2xl bg-[#C85A32] text-[#FFFDF8] hover:bg-[#B44D28] inline-flex items-center justify-center gap-1.5 text-sm font-semibold"
          >
            <span>继续前往外部相册</span>
            <ExternalLink className="w-4 h-4" />
          </a>
          <StickerButton variant="neutral" size="md" onClick={onClose}>
            留在本页
          </StickerButton>
        </div>
      </div>
    </ModalBackdrop>
  );
}

export function LockConfirmModal({
  tripTitle,
  onClose,
  onConfirm,
}: {
  tripTitle: string;
  onClose: () => void;
  onConfirm: () => void;
}) {
  return (
    <ModalBackdrop title="确认锁定为历史记录？" onClose={onClose}>
      <div className="space-y-4">
        <div className="rounded-2xl bg-[#FAF5EB] border border-[#8F3524]/25 p-4 text-sm text-[#3B2E2A] leading-relaxed space-y-2">
          <p className="font-semibold flex items-center gap-1.5 text-[#8F3524]">
            <Lock className="w-4 h-4" />
            即将封存「{tripTitle}」
          </p>
          <p className="text-xs text-[#6E5D57]">
            锁定后，全体成员在 P2 行程主页、P4 投票与备忘录页中的编辑、新增景点与投票按钮都将严格转为只读状态，但仍可随时浏览路线与生成纯行程分享。
          </p>
        </div>

        <div className="flex gap-2.5">
          <StickerButton
            variant="danger"
            size="md"
            className="flex-1"
            onClick={onConfirm}
          >
            确认锁定归档
          </StickerButton>
          <StickerButton variant="neutral" size="md" onClick={onClose}>
            先不锁定
          </StickerButton>
        </div>
      </div>
    </ModalBackdrop>
  );
}
