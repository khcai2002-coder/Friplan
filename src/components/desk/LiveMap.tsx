import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { GeoJSONSource, Map as LibreMap, Marker } from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import 'maplibre-gl/dist/maplibre-gl.css';
import { Check, ExternalLink, Minus, Plus, RotateCcw, Search, X } from 'lucide-react';
import type { ItineraryIconKey, ItineraryItem, Trip, UserRole } from '../../types/trip';
import { MIN_PLACE_SEARCH_LENGTH, PLACE_SEARCH_DEBOUNCE_MS, searchPlaces } from '../../utils/placeSearch';
import {
  buildGoogleMapsDirectionsUrl, canEditTimelineItem, computeMapCameraFocus,
  extractTextSegments, formatCurrencyAmount, getMapDisplayItems, sortItineraryItems,
} from '../../utils/tripRules';
import { resolveItineraryIcon } from '../ItineraryIcons';

export interface PendingSearchPlace {
  name: string;
  area: string;
  lat: number;
  lng: number;
  icon: ItineraryIconKey;
}

export type MapSearchSelection =
  | { type: 'existing'; item: ItineraryItem }
  | { type: 'new'; place: PendingSearchPlace };

interface LiveMapProps {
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

type Engine = { map: LibreMap; Marker: typeof Marker };
type Stop = Pick<ItineraryItem, 'lat' | 'lng'>;
const position = ({ lng, lat }: Stop): [number, number] => [lng, lat];

function fitStops(map: LibreMap, stops: Stop[], desktop: boolean, selected?: ItineraryItem) {
  const bounds = computeMapCameraFocus(selected ? [selected] : stops);
  const { clientHeight: height, clientWidth: width } = map.getContainer();
  if (!bounds || !height || !width) return;
  const bottom = selected ? Math.min(455, height - 145) : 250;
  map.fitBounds(bounds, {
    padding: {
      top: Math.min(104, height * 0.26), bottom: Math.min(bottom, height * 0.66),
      left: desktop ? 360 : 38, right: desktop ? 400 : 90,
    },
    absolutePadding: true, maxZoom: 15.5, duration: 0,
  });
}

// Keep crowded stickers tappable while their stems stay anchored at the real stops.
function spaceStickers(map: LibreMap, markers: Marker[]) {
  const used: { x: number; y: number }[] = [];
  const { clientHeight: height, clientWidth: width } = map.getContainer();
  const offsets = [[0, 0], [0, -56], [0, 56], [-60, 0], [60, 0], [-60, -56], [60, -56], [0, -112]];
  for (const marker of markers) {
    const { x, y } = map.project(marker.getLngLat());
    const [dx, dy] = offsets.find(([a, b]) =>
      (!a || (x + a >= 32 && x + a <= width - 88)) &&
      (!b || (y + b >= 100 && y + b < height - 244)) &&
      used.every(p => Math.abs(p.x - x - a) >= 54 || Math.abs(p.y - y - b) >= 50)
    ) ?? offsets[0];
    used.push({ x: x + dx, y: y + dy });
    const el = marker.getElement();
    el.style.zIndex = dx || dy ? '0' : '1';
    el.style.setProperty('--shift', `translate(${dx}px, ${dy}px)`);
    el.style.setProperty('--stem', Math.hypot(dx, dy) + 'px');
    el.style.setProperty('--angle', Math.atan2(dy, dx) + 'rad');
  }
}

export function LiveMap({
  trip, role, mapDayFilter, onChangeMapDayFilter, selectedItemId, onSelectItem,
  onToggleItemCompleted, onEditItem, onOpenPollFromMap, onSelectSearchPlace, dimmed, variant,
}: LiveMapProps) {
  const container = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const [engine, setEngine] = useState<Engine>();
  const map = engine?.map;
  const desktop = variant === 'desktop';
  const overview = mapDayFilter === 'all';

  // Both responsive stages are mounted. Only the visible stage needs a WebGL context.
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setVisible(entry.contentRect.width > 0));
    observer.observe(container.current!);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!visible) return;
    let disposed = false;
    let instance: LibreMap | undefined;
    void import('maplibre-gl').then(lib => {
      if (disposed) return;
      lib.setWorkerUrl(workerUrl);
      instance = new lib.Map({
        container: container.current!,
        style: import.meta.env.BASE_URL + 'map-style/paper.json',
        attributionControl: { compact: false }, trackResize: true,
        dragRotate: false, pitchWithRotate: false, maxPitch: 0,
      });
      instance.touchZoomRotate.disableRotation();
      setEngine({ map: instance, Marker: lib.Marker });
    });
    return () => {
      disposed = true;
      setEngine(undefined);
      instance?.remove();
    };
  }, [visible]);

  const stops = useMemo(() => sortItineraryItems(trip.items)
    .filter(item => overview || item.day === mapDayFilter), [trip.items, mapDayFilter, overview]);
  const candidates = useMemo(() => trip.polls.filter(p => p.status === 'active' && p.day === mapDayFilter),
    [trip.polls, mapDayFilter]);
  const pins = useMemo(() => [...getMapDisplayItems(trip.items, mapDayFilter), ...candidates]
    .map(item => ({ item, element: document.createElement('div') })), [trip.items, mapDayFilter, candidates]);
  const focus = useMemo(() => [...stops, ...candidates], [stops, candidates]);
  const selected = overview ? undefined : stops.find(item => item.id === selectedItemId);

  useEffect(() => {
    if (!map) return;
    const days = new Map<number, number[][]>();
    for (const stop of stops) {
      if (!days.has(stop.day)) days.set(stop.day, []);
      days.get(stop.day)!.push(position(stop));
    }
    const update = () => {
      map.getSource<GeoJSONSource>('routes')?.setData({
        type: 'FeatureCollection',
        features: [...days].filter(([, points]) => points.length > 1).map(([day, coordinates]) => ({
          type: 'Feature', properties: { day }, geometry: { type: 'LineString', coordinates },
        })),
      });
    };
    update();
    map.on('style.load', update);
    return () => { map.off('style.load', update); };
  }, [map, stops]);

  useEffect(() => {
    if (!map) return;
    const fit = () => fitStops(map, focus, desktop, selected);
    fit();
    map.on('resize', fit);
    return () => { map.off('resize', fit); };
  }, [map, desktop, focus, selected]);

  useEffect(() => {
    if (!engine) return;
    const { map, Marker } = engine;
    const markers = pins.map(({ item, element }) =>
      new Marker({ element, className: 'pointer-events-none' }).setLngLat(position(item)).addTo(map));
    const arrange = () => spaceStickers(map, markers);
    arrange();
    map.on('moveend', arrange);
    return () => {
      map.off('moveend', arrange);
      markers.forEach(marker => marker.remove());
    };
  }, [engine, pins]);

  return (
    <section aria-label="行程地图" className="relative w-full h-full overflow-hidden bg-[#f3e9d2] text-[#49382c]">
      <div ref={container} className="live-map isolate w-full h-full" />
      {map && pins.map(({ item, element }, idx) => {
        const { Icon, colorClass } = resolveItineraryIcon(item.category, item.icon);
        const poll = 'proposerId' in item;
        const tentative = poll || item.confirmed === false;
        const done = !poll && item.completed;
        const active = selected?.id === item.id;
        const label = poll ? '投票中' : overview ? '进入' : item.time;
        return createPortal(<>
          <span className="absolute left-1/2 top-1/2 h-0.5 origin-left bg-[#775941]"
            style={{ width: 'var(--stem)', transform: 'rotate(var(--angle))' }} />
          <button type="button" title={item.title} aria-pressed={active}
            aria-label={`${label} Day ${item.day} · ${item.title}${done ? ' 已打卡' : tentative ? ' 待定' : ''}`}
            data-testid={`map-marker-${idx + 1}`} data-day={item.day}
            onClick={() => {
              if (poll) onOpenPollFromMap?.();
              else if (overview) onChangeMapDayFilter(item.day);
              else onSelectItem(active ? null : item.id);
            }}
            style={{ transform: 'var(--shift)' }}
            className={`map-sticker-pin relative pointer-events-auto grid place-items-center size-11 rounded-full cursor-pointer
              ${active ? 'bg-[#9e452f] text-white' : colorClass} ${tentative ? 'opacity-65' : ''}`}>
            <Icon className="size-5" />
            <span className="absolute -bottom-1 -left-1 rounded-full px-1 bg-[#624435] text-white text-[11px] font-bold">
              {poll ? '投票' : overview ? 'D' + item.day : `D${item.day}·${idx + 1}`}
            </span>
            {done && <Check className="absolute -top-1.5 -right-1.5 size-5 rounded-full bg-[#edf3e7] border-2 border-dashed border-[#47704c] text-[#386340] stroke-[3]" />}
          </button>
        </>, element, item.id);
      })}

      <div className="absolute top-3 left-1/2 -translate-x-1/2 flex gap-2 w-[calc(100%-24px)] max-w-[384px] z-10">
        {!overview && <button type="button" data-testid="map-back-all-days" onClick={() => onChangeMapDayFilter('all')}
          className="shrink-0 rounded-full h-11 bg-[#fffaf0] px-3 font-bold shadow-md text-xs cursor-pointer">
          ← 返回全部天数 · D{mapDayFilter}
        </button>}
        {map && onSelectSearchPlace && <MapSearch key={trip.id} map={map} trip={trip} onPick={onSelectSearchPlace} />}
      </div>
      <div className="absolute top-[72px] right-3 lg:right-[330px] bg-[#fffaf0] rounded-xl shadow-md divide-y divide-[#49382c]/20 [&>button]:grid [&>button]:place-items-center [&>button]:size-11 [&>button]:cursor-pointer">
        <button type="button" aria-label="放大地图" data-testid="map-zoom-in" onClick={() => map?.zoomIn()}><Plus size={19} /></button>
        <button type="button" aria-label="缩小地图" data-testid="map-zoom-out" onClick={() => map?.zoomOut()}><Minus size={19} /></button>
        <button type="button" aria-label="重置地图并显示全部地点" data-testid="map-zoom-reset"
          onClick={() => { onSelectItem(null); if (map) fitStops(map, focus, desktop); }}><RotateCcw size={17} /></button>
      </div>
      {selected && (
        <div role="dialog" aria-label={selected.title + ' 地点详情便签'}
          className="absolute z-10 bottom-[220px] lg:bottom-10 left-1/2 -translate-x-1/2 w-[calc(100%-24px)] max-w-[356px] max-h-[min(202px,32%)] overflow-auto rounded-xl shadow-xl bg-[#fffaf0] px-3 text-xs">
          <div className="flex items-center justify-between gap-2">
            <strong className="font-serif text-base">{selected.title}</strong>
            <button className="grid size-11 shrink-0 place-items-center" aria-label="关闭地点详情便签" onClick={() => onSelectItem(null)}><X size={18} /></button>
          </div>
          <p>Day {selected.day} · {selected.time} · {selected.category} · {selected.location}</p>
          <p className="my-2">{selected.confirmed === false ? '待确认' : '已确认'} · {selected.bookingNote || formatCurrencyAmount(selected.currency, selected.costAmount)}</p>
          <p>{extractTextSegments(selected.description).map(s => s.url ? s.platform : s.text)}</p>
          <div className="flex gap-3 items-center font-bold mt-2 border-t border-dashed border-[#49382c]/20">
            <button className="h-11 text-[#405c3c]" disabled={trip.status === 'locked'} onClick={() => onToggleItemCompleted(selected.id)}>
              {selected.completed ? '✓ 已盖章打卡' : '打卡盖章'}
            </button>
            {canEditTimelineItem(role, trip.status) && <button className="size-11" onClick={() => onEditItem(selected)}>编辑</button>}
            <a className="inline-flex h-11 items-center gap-1 ml-auto text-[#983f2a]" target="_blank" rel="noopener noreferrer"
              href={`https://www.google.com/maps/search/?api=1&query=${selected.lat},${selected.lng}`}>打开 Google 地图 <ExternalLink size={13} /></a>
          </div>
        </div>
      )}
      {desktop && !selected && <a className="absolute bottom-10 left-1/2 -translate-x-1/2 rounded-full bg-[#fffaf0] shadow-md px-4 py-3 text-sm"
        href={buildGoogleMapsDirectionsUrl(stops, trip.destination)} target="_blank" rel="noopener noreferrer">Google Maps 路线</a>}
      {dimmed && <div aria-hidden className="absolute inset-0 bg-[#49382C]/22 pointer-events-none z-20" />}
    </section>
  );
}

function MapSearch({ map, trip, onPick }: { map: LibreMap; trip: Trip; onPick: NonNullable<LiveMapProps['onSelectSearchPlace']> }) {
  const [query, setQuery] = useState('');
  const [term, setTerm] = useState('');
  useEffect(() => {
    const timer = window.setTimeout(() => setTerm(query.trim()), PLACE_SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [query]);
  const results = searchPlaces(term, trip.destination);
  const choices = results.length ? results : [{ name: term, area: trip.destination, icon: 'pin' as const, lat: undefined, lng: undefined }];
  return (
    <form className="relative flex flex-1 min-w-0 h-11 rounded-full shadow-md bg-[#fffaf0] text-sm"
      onSubmit={e => { e.preventDefault(); setTerm(query.trim()); }}
      onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) setQuery(''); }}
      onKeyDown={e => { if (e.key === 'Escape') setQuery(''); }}>
      <input aria-label="搜索地图地点" placeholder="搜索地点" value={query} className="pl-4 min-w-0 flex-1 rounded-full"
        onChange={e => setQuery(e.target.value)} />
      <button className="size-11 grid place-items-center" aria-label="搜索地点"><Search size={17} /></button>
      {term.length >= MIN_PLACE_SEARCH_LENGTH && query.trim() === term && (
        <div className="absolute top-12 w-full bg-[#fffaf0] rounded-xl shadow-lg max-h-[40dvh] overflow-auto">
          {choices.map(place => (
            <button type="button" key={place.name} className="block min-h-11 p-2 text-left w-full" onMouseDown={e => e.preventDefault()}
              onClick={() => {
                const { lng, lat } = map.getCenter();
                onPick({ type: 'new', place: { ...place, lng: place.lng ?? lng, lat: place.lat ?? lat } });
                setQuery('');
              }}>
              {place.name} · {place.area}{place.lat == null ? '（地图中心）' : ''}
            </button>
          ))}
        </div>
      )}
    </form>
  );
}
