import type { ShelfEntry } from '../utils/shelf';
import { restoreDay, restoreLabel } from '../utils/shelfUi';
import { isAlbumUrl } from '../firebase/tripData';
import { LocationPicker, MapSearch, type PendingSearchPlace } from './desk/LiveMap';
import { stopFields } from '../search/providers';
import { isRealMode } from '../firebase/config';
import { createSearchClient, readSearchConfig } from '../search/client';
import { DestinationFields } from './DestinationFields';
import { formatDestination, splitDestination } from '../utils/tripTicketMeta';
import { validateTripDates } from '../utils/tripDates';
import { parseCents } from '../utils/money';
import { listCurrencies, prioritizeCurrencies, searchCurrencies } from '../utils/currencies';
import React, { useEffect, useState } from 'react';
import {
  AlarmClock,
  MapPin,
  ChevronDown,
  Search,
  ExternalLink,
  FolderOpen,
  Link2,
  Lock,
  X,
} from 'lucide-react';
import type { ItineraryIconKey, ItineraryItem, Member, Trip } from '../types/trip';
import { categoryPage, categoryPages, normalizeCategory, stepCategoryPage, swipeDirection, type StickerKey } from '../utils/categories';
import { CategorySticker } from './ItineraryIcons';
import { getDestinationPreset } from '../data/destinations';
import { Avatar, DeleteButton, stopAdder } from './desk/StopRow';
import { NotebookPageHeader, StickerButton } from './NotebookDecor';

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

function CategoryPicker({ selected, onSelect }: {
  selected: StickerKey;
  onSelect: (category: ItineraryItem['category']) => void;
}) {
  const [page, setPage] = useState(() => categoryPage(selected));
  useEffect(() => { setPage(categoryPage(selected)); }, [selected]);
  const drag = React.useRef<{ id: number; x: number; y: number } | null>(null);
  const swiped = React.useRef(false);
  return (
    <div role="group" tabIndex={0} aria-label="左右滑动或按左右方向键切换行程类型"
      aria-keyshortcuts="ArrowLeft ArrowRight" className="touch-pan-y select-none overflow-clip pt-2"
      onKeyDown={event => {
        if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
        event.preventDefault();
        event.currentTarget.focus({ preventScroll: true });
        setPage(stepCategoryPage(page, event.key === 'ArrowRight' ? 1 : -1));
      }}
      onPointerDown={event => {
        if (!event.isPrimary || event.button !== 0) return;
        swiped.current = false;
        (event.target as Element).setPointerCapture(event.pointerId);
        drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
      }}
      onLostPointerCapture={event => {
        if (drag.current?.id === event.pointerId) drag.current = null;
      }}
      onPointerUp={event => {
        const start = drag.current;
        if (!start || start.id !== event.pointerId) return;
        drag.current = null;
        const direction = swipeDirection(event.clientX - start.x, event.clientY - start.y);
        if (!direction) return;
        swiped.current = true;
        setPage(stepCategoryPage(page, direction));
      }}
      onClickCapture={event => { if (swiped.current && event.detail) event.stopPropagation(); }}>
      <div className="flex motion-safe:transition-transform" style={{ transform: `translateX(-${page * 100}%)` }}>
        {categoryPages.map((options, index) => (
          <div key={index} inert={index !== page} className="grid w-full shrink-0 grid-cols-6">
            {options.map(opt => (
              <button key={opt.key} type="button" aria-label={opt.category} aria-pressed={selected === opt.key}
                onClick={() => onSelect(opt.category)}
                className="flex min-w-0 cursor-pointer flex-col items-center gap-1 px-0.5 text-sm -outline-offset-2">
                <span className={`grid aspect-square w-full max-w-13 place-items-center rounded-full border p-1 ${selected === opt.key
                  ? 'border-amber-500 bg-[#FDE7B8]' : 'border-espresso/25 hover:bg-espresso/5'}`}>
                  <CategorySticker category={opt.category} className="size-full min-h-0 min-w-0" />
                </span>
                {opt.category}
              </button>
            ))}
          </div>
        ))}
      </div>
      <div className="flex justify-center">
        {categoryPages.map((_, index) => (
          <button key={index} type="button" aria-label={`行程类型第 ${index + 1} 页`} aria-pressed={index === page}
            onClick={() => setPage(index)} className="grid size-8 cursor-pointer place-items-center">
            <span className={`size-2 rounded-full ${index === page ? 'bg-espresso' : 'bg-espresso/20'}`} />
          </button>
        ))}
      </div>
    </div>
  );
}

function CurrencyPicker({ trip, currency, onSelect }: {
  trip: Trip;
  currency: string;
  onSelect: (code: string) => void;
}) {
  const popup = React.useRef<HTMLDialogElement>(null);
  const [query, setQuery] = useState<string | null>(null);
  const recentKey = 'friplan_recent_currencies:' + trip.id;
  const [currencies, setCurrencies] = useState(() => {
    const list = listCurrencies();
    const { country } = splitDestination(trip.destination);
    const local = list.find(c => c.aliases.includes(country));
    let recent: string[] = [];
    try {
      recent = localStorage.getItem(recentKey)?.split(',') ?? [];
    } catch { /* Storage may be disabled. */ }
    const used = trip.items.filter(item => !item.cancelled).map(item => item.currency).reverse();
    return prioritizeCurrencies(list, [...recent, local?.code ?? '', ...used, currency]);
  });
  const matches = query === null ? [] : searchCurrencies(currencies, query);

  function select(code: string) {
    onSelect(code);
    setCurrencies(list => prioritizeCurrencies(list, [code]));
    try {
      const recent = localStorage.getItem(recentKey)?.split(',') ?? [];
      localStorage.setItem(recentKey, [...new Set([code, ...recent])].slice(0, 3).join(','));
    } catch { /* The choice still applies to this stop. */ }
    popup.current?.close();
  }

  return <>
    <button type="button" id="item-currency" aria-haspopup="dialog" aria-label={'选择货币 ' + currency}
      onClick={() => { setQuery(''); popup.current?.showModal(); }}
      className="flex min-h-11 cursor-pointer items-center">
      <span className="flex items-center gap-1 rounded-full border border-black/25 px-3 py-1 font-semibold">
        {currency}<ChevronDown size={15} />
      </span>
    </button>
    <dialog ref={popup} aria-label="选择货币" onClose={() => setQuery(null)}
      onKeyDown={e => {
        if (e.key === 'Escape' && !e.nativeEvent.isComposing) {
          e.preventDefault();
          e.stopPropagation();
          popup.current?.close();
        }
      }}
      onClick={e => { if (e.target === e.currentTarget) popup.current?.close(); }}
      className="m-auto w-[calc(100%-2rem)] max-w-xs rounded-2xl border border-black/15 bg-[var(--paper)] text-espresso shadow-xl backdrop:bg-black/10">
      <div className="p-3">
        <label className="flex items-center gap-1 rounded-lg border border-black/25 bg-white px-2 focus-within:border-espresso">
          <Search size={17} className="shrink-0 text-neutral-500" />
          <input type="search" aria-label="搜索货币" placeholder="搜索货币：日本 / Japan / JPY"
            className="min-h-11 min-w-0 flex-1 outline-none placeholder:text-sm" value={query ?? ''}
            onChange={e => setQuery(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') e.preventDefault(); }} />
        </label>
        <div key={query} className="mt-1 max-h-[min(35dvh,13.75rem)] divide-y divide-black/10 overflow-y-auto overscroll-contain">
          {matches.length === 0 && <p className="p-3">未找到货币</p>}
          {matches.map(({ code, zh }) => (
            <button key={code} type="button" aria-pressed={code === currency} onClick={() => select(code)}
              className="flex min-h-11 w-full cursor-pointer items-center px-1 text-left hover:bg-black/5 aria-pressed:bg-black/5">
              <span className="w-14 shrink-0 font-semibold">{code}</span>{zh}
            </button>
          ))}
        </div>
      </div>
    </dialog>
  </>;
}

export function AddOrEditItemModal({
  mode,
  trip,
  currentMember,
  initialItem, restoreGroup,
  initialDay = 1,
  initialPlace,
  onClose,
  onBackToPlanner,
  onCloseNotebook,
  onDeleteItem,
  onSaveDirect,
  onSubmitPoll,
}: {
  mode: 'add' | 'edit';
  trip: Trip;
  currentMember: Member;
  initialItem?: ItineraryItem | null;
  restoreGroup?: ShelfEntry['group'];
  initialDay?: number;
  initialPlace?: PendingSearchPlace;
  onClose: () => void;
  onBackToPlanner?: (day: number) => void;
  onCloseNotebook: () => void;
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
  const { destination } = trip;
  const openingDay = restoreGroup ? restoreDay(initialItem?.day ?? 1, trip.daysCount) : initialItem?.day ?? initialDay;
  const daysCount = Math.max(trip.daysCount, openingDay);
  const firstStop = trip.items.find(item => !item.cancelled);
  const adder = initialItem && !restoreGroup ? stopAdder(trip, initialItem) : { member: currentMember, name: '我' };
  const dialog = React.useRef<HTMLDialogElement>(null);
  const [title, setTitle] = useState(initialItem?.title ?? initialPlace?.name ?? '');
  const [selectedDay, setDay] = useState(openingDay);
  const day = restoreGroup ? restoreDay(selectedDay, daysCount) : selectedDay;
  const [time, setTime] = useState(initialItem?.time ?? '');
  const [location, setLocation] = useState(initialItem?.location ?? (initialPlace?.address || initialPlace?.name || ''));
  const [category, setCategory] = useState<ItineraryItem['category']>(
    initialItem?.category ?? initialPlace?.category ?? '景点'
  );
  const selectedKey = normalizeCategory(category);
  const center = getDestinationPreset(splitDestination(destination));
  const [lat, setLat] = useState(initialItem?.lat ?? initialPlace?.lat ?? center?.lat ?? firstStop?.lat ?? 0);
  const [lng, setLng] = useState(initialItem?.lng ?? initialPlace?.lng ?? center?.lng ?? firstStop?.lng ?? 0);
  const [pinPlaced, setPinPlaced] = useState<boolean>(Boolean(initialItem || initialPlace));
  const [picking, setPicking] = useState(false);
  React.useLayoutEffect(() => {
    const page = dialog.current;
    if (!page) return;
    page.showModal();
    return () => page.close();
  }, [picking]);
  const [picked, setPicked] = useState<{ lat: number; lng: number }>();
  const manualCategory = React.useRef(Boolean(initialItem));
  const fillPlace = React.useCallback((place: PendingSearchPlace) => {
    const fields = stopFields(place, false, manualCategory.current);
    setLocation(fields.location);
    setTitle(place.name);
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
    initialItem ? String(initialItem.costAmount) : ''
  );
  const [currency, setCurrency] = useState(initialItem?.currency ?? 'EUR');
  const [confirmed, setConfirmed] = useState<boolean>(
    initialItem?.confirmed !== false
  );
  const [pendingNote, setPendingNote] = useState(initialItem?.pendingNote ?? '');
  const [description, setDescription] = useState(initialItem?.description ?? '');
  const [error, setError] = useState('');

  if (picking) return (
    <ModalBackdrop title="点击地图选择落点" onClose={() => setPicking(false)}>
      <LocationPicker point={{ lat, lng }} zoom={pinPlaced ? 16 : center?.zoom ?? (firstStop ? 13 : 1)}
        onPick={point => {
          setLat(point.lat);
          setLng(point.lng);
          const coordinates = point.lat.toFixed(5) + ', ' + point.lng.toFixed(5);
          setLocation(coordinates);
          setTitle(coordinates);
          if (!manualCategory.current) setCategory('景点');
          setPicked(point);
          setPinPlaced(true);
          setPicking(false);
        }} />
    </ModalBackdrop>
  );

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const submitMode = (event.nativeEvent as SubmitEvent).submitter?.getAttribute('value') ?? 'direct';
    if (!title.trim() || !location.trim()) {
      setError('请搜索地点或在地图上选择');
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
      location: restoreGroup ? location : location.trim(),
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
      });
    }
  };

  const actions = mode === 'edit' ? ['direct'] : ['direct', 'poll'];
  const heading = `${mode === 'edit' ? '编辑行程' : '新增行程'} · DAY ${day}`;
  const field = 'block min-h-11 w-full min-w-0';
  return (
    <dialog ref={dialog} aria-label={heading} onCancel={e => { if (e.target === e.currentTarget) onClose(); }}
      onClick={event => { if (event.target === event.currentTarget) onClose(); }}
      className="planner-notebook fixed inset-0 m-auto h-[94dvh] max-h-none w-[calc(100%-1rem)] max-w-lg overflow-visible backdrop:bg-black/35 sm:h-[90dvh]">
      <form onSubmit={handleSubmit} className="flex h-full flex-col">
        <NotebookPageHeader title={heading} closeLabel="关闭弹窗"
          onBack={() => { onClose(); onBackToPlanner?.(openingDay); }}
          onClose={() => { onClose(); onCloseNotebook(); }} />
        <div className="planner-fields flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain gap-2 pl-5 pr-3 sm:px-7">
          <div className="flex items-center gap-3">
            <select aria-label="天数" id="item-day" value={day} onChange={e => setDay(Number(e.target.value))}
              className="h-11 cursor-pointer text-sm font-medium">
              {Array.from({ length: daysCount }, (_, i) =>
                <option key={i} value={i + 1}>Day {i + 1}</option>)}
            </select>
            <label className="group relative flex min-w-0 flex-1 items-center gap-3">
              <AlarmClock size={22} className="shrink-0" strokeWidth={1.6} />
              <input type="time" aria-label="选择时间" id="item-time" value={time} onChange={e => setTime(e.target.value)}
                className={field + ' border-b border-black/20 focus:border-espresso outline-none' + (time ? '' : ' text-transparent focus:text-espresso')} />
              {!time && <span className="pointer-events-none absolute left-9 text-neutral-500 group-focus-within:hidden">选择时间</span>}
            </label>
          </div>
          {restoreGroup ? <>
            <label className="flex items-center gap-2">
              <MapPin size={23} className="shrink-0" />
              <input aria-label="地点" readOnly value={location} className={field} />
              <span className="shrink-0 text-sm text-neutral-600">地点已锁定</span>
            </label>
            <input aria-label="计划名称" placeholder="计划名称" required value={title} onChange={e => setTitle(e.target.value)}
              className={field + ' border-b border-black/20'} />
          </> : <div className="flex items-start gap-2">
            <MapPin size={23} strokeWidth={1.6} className="mt-2.5 shrink-0" />
            <div className="min-w-0 flex-1">
              <MapSearch field={{ value: location, onChange: value => {
                setPicked(undefined);
                setLocation(value);
                setTitle(value);
              } }} onPick={place => {
                setPicked(undefined);
                setLat(place.lat);
                setLng(place.lng);
                setPinPlaced(true);
                fillPlace(place);
              }} />
            </div>
            <button type="button" aria-label="在地图上选择" title="在地图上选择" onClick={() => setPicking(true)}
              className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-xl border border-espresso/30 hover:bg-black/5">
              <MapPin size={22} strokeWidth={1.6} />
            </button>
          </div>}
          <CategoryPicker selected={selectedKey}
            onSelect={value => { manualCategory.current = true; setCategory(value); }} />
          <p className="flex items-center gap-2 [overflow-wrap:anywhere]">
            <span className="shrink-0 text-neutral-600">添加人：</span>{adder.name}
            <Avatar member={adder.member} name={adder.member?.name || adder.name} />
          </p>
          <textarea aria-label="备注与攻略链接" id="item-desc" rows={3} className="planner-ruled-lines block w-full resize-none border-0 leading-8 shadow-none outline-none"
            value={description} onChange={e => setDescription(e.target.value)} placeholder="写备注…" />
          <div className="grid grid-cols-[minmax(0,3fr)_auto_minmax(0,5fr)] items-center gap-3">
            <input type="number" inputMode="decimal" min="0" step="0.01" aria-label="金额" placeholder="金额"
              value={costAmount} onChange={e => setCostAmount(e.target.value)}
              className={field + ' border-b border-black/20 focus:border-espresso outline-none'} />
            <CurrencyPicker trip={trip} currency={currency} onSelect={setCurrency} />
            <input aria-label="项目" placeholder="项目" maxLength={40} value={costName}
              onChange={e => setCostName(e.target.value)}
              className={field + ' border-b border-black/20 focus:border-espresso outline-none'} />
          </div>
          {restoreGroup !== 'voteFailed' && (restoreGroup || !initialItem?.fromPollId) && (
            <div className="flex items-center gap-3">
              <label className="flex min-h-11 shrink-0 cursor-pointer items-center gap-2">
                待确认
                <input type="checkbox" role="switch" checked={!confirmed} className="peer sr-only"
                  onChange={e => { setConfirmed(!e.target.checked); if (!e.target.checked) setPendingNote(''); }} />
                <span className="w-11 rounded-full bg-neutral-300 p-0.5 after:block after:size-5 after:rounded-full after:bg-white peer-checked:bg-[#77A990] peer-checked:after:translate-x-5 peer-focus-visible:ring-2" />
              </label>
              {!confirmed && <input aria-label="要确认什么?" placeholder="要确认什么?" maxLength={120}
                className={field + ' border-b border-black/20 focus:border-espresso outline-none'} value={pendingNote} onChange={e => setPendingNote(e.target.value)} />}
            </div>
          )}
          {initialItem && onDeleteItem && <DeleteButton title={initialItem.title} onDelete={onDeleteItem} />}
        </div>
        <footer className="shrink-0 px-6 pt-3 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:px-8">
          {error && <p role="alert" className="mb-2 text-sm text-red-800">{error}</p>}
          {restoreGroup === 'voteFailed' && <p className="mb-2 text-sm">重新发起 24 小时投票，只有投票通过后，计划才会回到行程。</p>}
          {!confirmed && mode === 'add' && <p className="mb-2 text-xs text-neutral-600">待确认仅适用于直接加入行程</p>}
          <div className="flex gap-3 font-semibold">
            {actions.map(action => (
              <button key={action} type="submit" value={action}
                className={`min-h-12 flex-1 cursor-pointer rounded-xl border border-espresso ${action === 'poll'
                  ? 'order-last' : 'bg-espresso text-white'}`}>
                {restoreGroup ? restoreLabel(restoreGroup) : mode === 'edit' ? '保存' : action === 'poll' ? '24 小时投票' : '加入行程'}
              </button>
            ))}
          </div>
        </footer>
      </form>
    </dialog>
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
    <ModalBackdrop title="结束旅程?" onClose={onClose}>
      <div className="space-y-4">
        <div className="rounded-2xl bg-[#FAF5EB] border border-[#8F3524]/25 p-4 text-sm text-[#3B2E2A] leading-relaxed space-y-2">
          <p className="font-semibold flex items-center gap-1.5 text-[#8F3524]">
            <Lock className="w-4 h-4" />
            即将结束「{tripTitle}」
          </p>
          <p className="text-xs text-[#6E5D57]">
            结束后旅程变成历史记录，所有人只能查看，不能重新打开。
          </p>
        </div>

        <div className="flex gap-2.5">
          <StickerButton
            variant="danger"
            size="md"
            className="flex-1"
            onClick={onConfirm}
          >
            确认结束
          </StickerButton>
          <StickerButton variant="neutral" size="md" onClick={onClose}>
            取消
          </StickerButton>
        </div>
      </div>
    </ModalBackdrop>
  );
}
