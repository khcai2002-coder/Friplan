import { isAlbumUrl } from '../firebase/tripData';
import { LocationPicker, MapSearch, type PendingSearchPlace } from './desk/LiveMap';
import { stopFields } from '../search/providers';
import { isRealMode } from '../firebase/config';
import { createSearchClient, readSearchConfig } from '../search/client';
import { DestinationFields } from './DestinationFields';
import { formatDestination, splitDestination } from '../utils/tripTicketMeta';
import { validateTripDates } from '../utils/tripDates';
import { parseCents } from '../utils/money';
import { listCurrencies, searchCurrencies } from '../utils/currencies';
import React, { useEffect, useState } from 'react';
import {
  Crosshair,
  ChevronDown,
  ExternalLink,
  FolderOpen,
  Link2,
  Lock,
  X,
} from 'lucide-react';
import type { ItineraryIconKey, ItineraryItem, Trip } from '../types/trip';
import {
  buildGoogleMapsSearchUrl,
} from '../data/mockPlaces';
import { normalizeCategory, stepCategory, stickerCategories, swipeDirection } from '../utils/categories';
import { CategorySticker } from './ItineraryIcons';
import { getDestinationPreset } from '../data/destinations';
import { DeleteStopButton } from './desk/StopRow';
import { StickerButton } from './NotebookDecor';

function ModalBackdrop({
  title,
  showMapPreview = false,
  onClose,
  children,
}: {
  title: string;
  showMapPreview?: boolean;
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
      style={showMapPreview ? { alignItems: 'flex-end', backdropFilter: 'none', backgroundColor: '#2b1f1b22' } : undefined}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#2B1F1B]/45 backdrop-blur-[2px] p-0 sm:p-4"
    >
      <div style={showMapPreview ? { maxHeight: '65dvh' } : undefined} className="w-full sm:max-w-lg bg-[#FFFDF8] border-t-2 sm:border-2 border-[#3B2E2A]/20 rounded-t-3xl sm:rounded-3xl shadow-2xl max-h-[88vh] flex flex-col overflow-hidden">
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

export function CreateTripModal({
  creating,
  onClose,
  onCreate,
}: {
  creating: boolean;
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
  const [destination, setDestination] = useState({ country: '', city: '' });
  const [startDate, setStartDate] = useState('2027-03-10');
  const [endDate, setEndDate] = useState('2027-03-13');
  const [error, setError] = useState('');

  const dates = validateTripDates(startDate, endDate);

  const handleStartDateChange = (nextStart: string) => {
    setStartDate(nextStart);
    setError('');
  };

  const handleEndDateChange = (nextEnd: string) => {
    setEndDate(nextEnd);
    setError('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !destination.country) {
      setError('请填写行程名称和目的地');
      return;
    }
    if (!dates.ok) return;
    onCreate({
      title: title.trim(),
      destination: formatDestination(destination),
      startDate,
      endDate,
      daysCount: dates.days,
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

        <DestinationFields value={destination} onChange={setDestination} />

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
                value={endDate}
                onChange={(e) => handleEndDateChange(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-[#FAF5EB] border border-[#3B2E2A]/20 text-sm font-mono text-[#3B2E2A] focus:outline-none focus:border-[#C85A32]"
              />
            </div>
          </div>

          {dates.ok === false ? (
            <p role="alert" className="text-xs text-[#8F3524]">{dates.error}</p>
          ) : (
            <p className="text-[11px] text-[#6E5D57] font-mono tabular-nums">
              将自动生成共 <strong className="text-[#C85A32]">{dates.days}</strong> 天行程（{startDate} ~ {endDate}）
            </p>
          )}
        </div>

        {error && <p className="text-xs text-[#8F3524] font-medium">{error}</p>}

        <div className="pt-2 flex gap-2.5">
          <StickerButton type="submit" disabled={creating || !dates.ok} variant="primary" size="md" className="flex-1">
            {creating ? '创建中…' : '创建并进入手账'}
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
  initialDay = 1,
  initialPlace,
  defaultSubmissionMode = 'direct',
  onClose,
  onDeleteItem,
  onSaveDirect,
  onSubmitPoll,
}: {
  mode: 'add' | 'edit';
  daysCount: number;
  destination: string;
  existingItems: ItineraryItem[];
  initialItem?: ItineraryItem | null;
  initialDay?: number;
  initialPlace?: PendingSearchPlace;
  defaultSubmissionMode?: 'direct' | 'poll';
  onClose: () => void;
  onDeleteItem?: () => void;
  onSaveDirect: (item: Omit<ItineraryItem, 'id' | 'createdBy'> & { id?: string }) => void;
  onSubmitPoll: (proposal: {
    title: string;
    day: number;
    time: string;
    location: string;
    description: string;
    costName?: string;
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
  const [title, setTitle] = useState(initialItem?.title ?? initialPlace?.name ?? '');
  const [day, setDay] = useState(initialItem?.day ?? initialDay);
  const [time, setTime] = useState(initialItem?.time ?? '10:30');
  const [location, setLocation] = useState(initialItem?.location ?? (initialPlace?.address || initialPlace?.name || ''));
  const [category, setCategory] = useState<ItineraryItem['category']>(
    initialItem?.category ?? initialPlace?.category ?? '景点'
  );
  const selectedKey = normalizeCategory(category);
  const center = getDestinationPreset(splitDestination(destination));
  const [lat, setLat] = useState(initialItem?.lat ?? initialPlace?.lat ?? center?.lat ?? existingItems[0]?.lat ?? 0);
  const [lng, setLng] = useState(initialItem?.lng ?? initialPlace?.lng ?? center?.lng ?? existingItems[0]?.lng ?? 0);
  const [pinPlaced, setPinPlaced] = useState<boolean>(Boolean(initialItem || initialPlace));
  const [picking, setPicking] = useState(false);
  const [picked, setPicked] = useState<{ lat: number; lng: number }>();
  const manualTitle = React.useRef(Boolean(initialItem));
  const manualCategory = React.useRef(Boolean(initialItem));
  const dragStart = React.useRef<{ id: number; x: number; y: number } | null>(null);
  const selected = stickerCategories.find(option => option.key === selectedKey)!;
  function selectCategory(option: typeof stickerCategories[number]) {
    manualCategory.current = true;
    setCategory(option.category);
  }
  const fillPlace = React.useCallback((place: PendingSearchPlace) => {
    const fields = stopFields(place, manualTitle.current, manualCategory.current);
    setLocation(fields.location);
    if (fields.title !== undefined) setTitle(fields.title);
    if (fields.category) setCategory(fields.category);
  }, []);
  useEffect(() => {
    if (!picked) return;
    let disposed = false;
    let client: ReturnType<typeof createSearchClient> | undefined;
    void readSearchConfig(isRealMode).then(config => {
      if (disposed) return;
      client = createSearchClient(config);
      client.reverse(picked.lat, picked.lng, document.documentElement.lang, place => {
        if (place) fillPlace(place);
      });
    }).catch(() => {}); // Keep coordinates if search config is unavailable.
    return () => {
      disposed = true;
      client?.cancel();
    };
  }, [picked, fillPlace]);
  const [costName, setCostName] = useState(initialItem?.costName ?? '');
  const [costAmount, setCostAmount] = useState(
    initialItem ? String(initialItem.costAmount) : '30'
  );
  const [currency, setCurrency] = useState(initialItem?.currency ?? 'EUR');
  const [currencies] = useState(() => listCurrencies());
  const [currencyQuery, setCurrencyQuery] = useState<string | null>(null);
  const matches = currencyQuery === null ? [] : searchCurrencies(currencies, currencyQuery);
  const [confirmed, setConfirmed] = useState<boolean>(
    initialItem?.confirmed !== false
  );
  const [pendingNote, setPendingNote] = useState(initialItem?.pendingNote ?? '');
  const [description, setDescription] = useState(initialItem?.description ?? '');
  const [error, setError] = useState('');

  if (picking) return (
    <ModalBackdrop title="点击地图选择落点" onClose={() => setPicking(false)}>
      <LocationPicker point={{ lat, lng }} zoom={pinPlaced ? 16 : center?.zoom ?? (existingItems.length ? 13 : 1)}
        onPick={point => {
          setLat(point.lat);
          setLng(point.lng);
          setLocation(point.lat.toFixed(5) + ', ' + point.lng.toFixed(5));
          if (!manualTitle.current) setTitle('');
          if (!manualCategory.current) setCategory('景点');
          setPicked(point);
          setPinPlaced(true);
          setPicking(false);
        }} />
    </ModalBackdrop>
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !location.trim()) {
      setError('请填写景点/事项名称以及地点位置');
      return;
    }
    const cents = parseCents(costAmount);
    if (cents === null) {
      setError('请输入非负预算金额，最多保留两位小数');
      return;
    }

    const payload = {
      title: title.trim(),
      day,
      time,
      location: location.trim(),
      description: description.trim(),
      costName: costName.trim(),
      costAmount: cents / 100,
      currency: currency.trim().toUpperCase() || 'EUR',
      category,
      ...(initialItem?.icon && { icon: initialItem.icon }),
      lat,
      lng,
    };

    if (mode === 'add' && submitMode === 'poll') {
      onSubmitPoll(payload);
    } else {
      onSaveDirect({
        ...payload,
        id: initialItem?.id,
        completed: initialItem?.completed ?? false,
        confirmed,
        pendingNote: confirmed ? undefined : pendingNote.trim() || undefined,
        isDayPrimary: initialItem?.isDayPrimary,
      });
    }
  };

  return (
    <ModalBackdrop
      showMapPreview={Boolean(initialPlace)}
      title={mode === 'edit' ? '编辑行程事项' : '添加景点 / 发起24小时投票'}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-3.5">
        {mode === 'add' && (
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#F5EDE0] border border-[#3B2E2A]/12">
            {(['direct', 'poll'] as const).map(option => (
              <button
                key={option}
                type="button"
                aria-pressed={submitMode === option}
                onClick={() => setSubmitMode(option)}
                className={`min-h-[38px] rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                  submitMode === option
                    ? 'bg-[#FFFDF8] text-[#C85A32] shadow-xs'
                    : 'text-[#6E5D57]'
                }`}
              >
                {option === 'direct' ? '直接加入行程' : '提交24小时投票'}
              </button>
            ))}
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
            onChange={(e) => { manualTitle.current = true; setTitle(e.target.value); }}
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

        <div>
          <p className="text-xs font-semibold text-[#3B2E2A] mb-1.5">行程类型</p>
          <div
            role="group"
            tabIndex={0}
            aria-label="左右滑动或按左右方向键切换行程类型"
            aria-keyshortcuts="ArrowLeft ArrowRight"
            className="mb-2 flex touch-pan-y select-none flex-col items-center rounded-xl py-1 cursor-grab active:cursor-grabbing"
            onKeyDown={event => {
              if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
              event.preventDefault();
              selectCategory(stepCategory(selectedKey, event.key === 'ArrowRight' ? 1 : -1));
            }}
            onPointerDown={event => {
              if (!event.isPrimary || event.button !== 0) return;
              event.currentTarget.setPointerCapture(event.pointerId);
              dragStart.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
            }}
            onLostPointerCapture={event => {
              if (dragStart.current?.id === event.pointerId) dragStart.current = null;
            }}
            onPointerUp={event => {
              const start = dragStart.current;
              if (!start || start.id !== event.pointerId) return;
              dragStart.current = null;
              const direction = swipeDirection(event.clientX - start.x, event.clientY - start.y);
              if (direction) selectCategory(stepCategory(selectedKey, direction));
            }}
          >
            <CategorySticker category={selected.category} className="size-20" />
            <span aria-live="polite" className="text-sm font-medium">{selected.category}</span>
            <span className="text-xs">← 左右滑动切换 →</span>
          </div>
          <div role="group" aria-label="选择行程类型" className="grid grid-cols-3 gap-1.5">
            {stickerCategories.map((opt) => {
              const active = selectedKey === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => selectCategory(opt)}
                  aria-label={opt.category}
                  aria-pressed={active}
                  className={`min-h-[44px] min-w-[44px] py-1 flex-col rounded-xl border flex items-center justify-center gap-1.5 text-xs font-medium cursor-pointer motion-safe:transition-colors ${
                    active
                      ? 'bg-[#FCEEE8] border-[#C85A32] text-[#963F24] ring-1 ring-[#C85A32]'
                      : 'bg-[#FAF5EB] border-[#3B2E2A]/15 text-[#6E5D57] hover:border-[#C85A32]/45'
                  }`}
                >
                  <CategorySticker category={opt.category} />
                  <span>{opt.category}</span>
                </button>
              );
            })}
          </div>
        </div>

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

          <MapSearch
            field={{ value: location, onChange: value => { setPicked(undefined); setLocation(value); } }}
            onPick={place => {
              setPicked(undefined);
              setLat(place.lat);
              setLng(place.lng);
              setPinPlaced(true);
              fillPlace(place);
            }}
          />

          <button type="button" onClick={() => setPicking(true)}
            className="flex items-center gap-2 min-h-11 w-full rounded-xl px-3 bg-[#F4EAD8] text-sm">
            <Crosshair size={16} />
            在地图上选择
            {pinPlaced && <span className="ml-auto text-xs tabular-nums">{lat.toFixed(5)}, {lng.toFixed(5)}</span>}
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div className="col-span-2">
            <label htmlFor="item-cost-name" className="block text-xs font-semibold text-[#3B2E2A] mb-1">
              费用名称
            </label>
            <input
              id="item-cost-name"
              type="text"
              maxLength={40}
              placeholder="选填，例如缆车票"
              value={costName}
              onChange={(e) => setCostName(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl bg-[#FAF5EB] border border-[#3B2E2A]/20 text-sm text-[#3B2E2A]"
            />
          </div>
          <div>
            <label
              htmlFor="item-currency"
              className="block text-xs font-semibold text-[#3B2E2A] mb-1"
            >
              币种代码
            </label>
            <button
              type="button"
              id="item-currency"
              aria-expanded={currencyQuery !== null}
              onClick={() => setCurrencyQuery(currencyQuery === null ? '' : null)}
              className="flex items-center gap-1 w-full min-h-[44px] px-3 rounded-xl bg-[#FAF5EB] border border-[#3B2E2A]/20 text-sm text-[#3B2E2A]"
            >
              <span className="font-mono">{currency}</span>
              <span className="truncate">{currencies.find(c => c.code === currency)?.zh}</span>
              <ChevronDown size={16} className="ml-auto shrink-0" />
            </button>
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
              type="text"
              inputMode="decimal"
              value={costAmount}
              onChange={(e) => setCostAmount(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl bg-[#FAF5EB] border border-[#3B2E2A]/20 text-sm font-mono text-[#3B2E2A]"
            />
          </div>
          {currencyQuery !== null && (
            <div className="col-span-2 rounded-xl border border-[#3B2E2A]/20 bg-[#FAF5EB]">
              <input
                autoFocus
                type="search"
                aria-label="搜索币种"
                placeholder="搜索代码、中文或英文名称"
                value={currencyQuery}
                onChange={event => setCurrencyQuery(event.target.value)}
                onKeyDown={event => {
                  if (event.key === 'Enter') event.preventDefault();
                }}
                className="w-full min-h-[44px] px-3 text-base"
              />
              <div key={currencyQuery} className="max-h-52 overflow-y-auto overscroll-contain border-t border-[#3B2E2A]/10">
                {matches.length === 0 && <p className="p-3 text-sm">未找到币种</p>}
                {matches.map(({ code, zh, en }) => (
                  <button key={code} type="button" aria-pressed={code === currency}
                    onClick={() => { setCurrency(code); setCurrencyQuery(null); }}
                    className="flex items-center gap-3 w-full min-h-[44px] px-3 py-1 text-left text-sm hover:bg-[#F4EAD8] aria-pressed:bg-[#F4EAD8]">
                    <span className="font-mono">{code}</span>
                    <span>{zh} <span className="text-xs text-[#735D50]">{en}</span></span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {submitMode === 'direct' && !initialItem?.fromPollId && (
          <label className="flex min-h-11 items-center gap-2 rounded-xl bg-[#F5EDDC]/80 border border-[#D8C4A4] px-3 py-2 cursor-pointer">
            <input
              type="checkbox"
              checked={!confirmed}
              onChange={(event) => {
                setConfirmed(!event.target.checked);
                if (!event.target.checked) setPendingNote('');
              }}
              className="size-4 accent-[#B85E47]"
            />
            <span className="text-xs font-semibold text-[#49382C]">待确认</span>
            <span className="text-[11px] text-[#7C6552]">在地图和日程中半透明显示</span>
          </label>
        )}

        {!confirmed && submitMode === 'direct' && !initialItem?.fromPollId && (
          <label className="block text-xs font-semibold text-[#49382C]">
            要确认什么（例：营业时间、是否订位）
            <input
              maxLength={120}
              value={pendingNote}
              onChange={event => setPendingNote(event.target.value)}
              className="mt-1 w-full min-h-11 rounded-xl bg-[#F5EDDC]/80 border border-[#D8C4A4] px-3 text-sm"
            />
          </label>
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
          {initialItem && onDeleteItem && <DeleteStopButton title={initialItem.title} onDelete={onDeleteItem} />}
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
  onSave,
}: {
  trip: Trip;
  onClose: () => void;
  onSave?: (url: string, label: string) => Promise<void>;
}) {
  const [url, setUrl] = useState(trip.albumUrl);
  const [label, setLabel] = useState(trip.albumLabel);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  if (onSave) return (
    <ModalBackdrop title="设置团队云相册" onClose={onClose}>
      <form className="space-y-4 text-sm" onSubmit={async event => {
        event.preventDefault();
        const link = url.trim();
        if (link && !isAlbumUrl(link)) {
          setError('请输入以 http:// 或 https:// 开头的有效链接');
          return;
        }
        setSaving(true);
        setError('');
        try {
          await onSave(link, link ? label.trim() : '');
          onClose();
        } catch {
          setSaving(false);
          setError('保存失败，请稍后重试');
        }
      }}>
        <label className="block">相册链接（留空可移除）
          <input className="mt-1 w-full rounded-xl border p-3" inputMode="url" placeholder="https://"
            maxLength={500} value={url} onChange={event => setUrl(event.target.value)} />
        </label>
        <label className="block">相册名称（选填）
          <input className="mt-1 w-full rounded-xl border p-3" maxLength={500}
            value={label} onChange={event => setLabel(event.target.value)} />
        </label>
        {error && <p role="alert" className="text-red-700">{error}</p>}
        <button type="submit" disabled={saving} className="w-full rounded-xl bg-[#C85A32] p-3 text-white">
          {saving ? '保存中…' : '保存相册'}
        </button>
      </form>
    </ModalBackdrop>
  );
  if (!isAlbumUrl(trip.albumUrl)) return null;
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
