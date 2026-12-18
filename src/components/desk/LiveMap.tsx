import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { GeoJSONSource, Map as LibreMap, Marker } from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import 'maplibre-gl/dist/maplibre-gl.css';
import { StampButton } from './StampButton';
import { Check, Clock, ExternalLink, MapPin, Minus, Plus, RotateCcw, Search, Tag, Wallet, X } from 'lucide-react';
import { getDestinationPreset } from '../../data/destinations';
import { splitDestination } from '../../utils/tripTicketMeta';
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
  memberId: string;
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
const NOTE_OFFSET = 35; // Sticker radius plus the triangular pointer

function fitStops(map: LibreMap, stops: Stop[], desktop: boolean, preset?: ReturnType<typeof getDestinationPreset>, selected?: ItineraryItem) {
  const { clientHeight: height, clientWidth: width } = map.getContainer();
  if (!height || !width) return;
  if (selected) {
    // Leave room above the pin for the note and below it for the zoom controls.
    const top = Math.max(0, Math.min(300, height - 232));
    map.jumpTo({ center: position(selected), zoom: 15.5, padding: { top, bottom: 0, left: 0, right: 0 } });
    return;
  }
  const bounds = computeMapCameraFocus(stops);
  if (!bounds) {
    if (preset) map.jumpTo({ center: position(preset), zoom: preset.zoom, padding: { top: 0, bottom: 0, left: 0, right: 0 } });
    return;
  }
  map.fitBounds(bounds, {
    padding: {
      top: Math.min(104, height * 0.26), bottom: Math.min(120, height * 0.35),
      left: desktop ? 320 : 38, right: desktop ? 320 : 38,
    },
    absolutePadding: true, maxZoom: 15.5, duration: 0,
  });
}

// Keep crowded stickers tappable while their stems stay anchored at the real stops.
function spaceStickers(map: LibreMap, markers: Marker[], desktop: boolean) {
  const used: { x: number; y: number }[] = [];
  const { clientHeight: height, clientWidth: width } = map.getContainer();
  const offsets = [[0, 0], [0, -56], [0, 56], [-60, 0], [60, 0], [-60, -56], [60, -56], [0, -112]];
  for (const marker of markers) {
    const { x, y } = map.project(marker.getLngLat());
    const [dx, dy] = offsets.find(([a, b]) =>
      (!a || (x + a >= (desktop ? 310 : 32) && x + a <= width - (desktop ? 310 : 32))) &&
      (!b || (y + b >= 90 && y + b < height - 115)) &&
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
  trip, role, memberId, mapDayFilter, onChangeMapDayFilter, selectedItemId, onSelectItem,
  onToggleItemCompleted, onEditItem, onOpenPollFromMap, onSelectSearchPlace, dimmed, variant,
}: LiveMapProps) {
  const container = useRef<HTMLDivElement>(null);
  const note = useRef<HTMLDivElement>(null);
  const [engine, setEngine] = useState<Engine>();
  const map = engine?.map;
  const desktop = variant === 'desktop';
  const overview = mapDayFilter === 'all';

  useEffect(() => {
    let disposed = false;
    let instance: LibreMap | undefined;
    void import('maplibre-gl').then(lib => {
      if (disposed) return;
      lib.setWorkerUrl(workerUrl);
      instance = new lib.Map({
        container: container.current!,
        style: import.meta.env.BASE_URL + 'map-style/paper.json',
        attributionControl: {
          compact: false,
          // Match paper.json so credits stay visible even before the tile source loads.
          customAttribution: 'OpenFreeMap © OpenMapTiles Data from OpenStreetMap',
        },
        trackResize: true,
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
  }, []);

  const stops = useMemo(() => sortItineraryItems(trip.items)
    .filter(item => overview || item.day === mapDayFilter), [trip.items, mapDayFilter, overview]);
  const candidates = useMemo(() => trip.polls.filter(p => p.status === 'active' && p.day === mapDayFilter),
    [trip.polls, mapDayFilter]);
  const pins = useMemo(() => [...getMapDisplayItems(trip.items, mapDayFilter), ...candidates]
    .map(item => ({ item, element: document.createElement('div') })), [trip.items, mapDayFilter, candidates]);
  const preset = getDestinationPreset(splitDestination(trip.destination));
  const lastOverviewDestination = useRef(trip.destination);
  const focus = useMemo(() => {
    if (!overview) return [...stops, ...candidates];
    if (preset && !('city' in preset)) return [];
    // On reopening a trip, only fit stops if some are near its destination.
    if (preset && !stops.some(s => Math.abs(s.lat - preset.lat) < 1 && Math.abs(s.lng - preset.lng) < 1)) return [];
    return stops;
  }, [overview, stops, candidates, preset]);
  const selected = overview ? undefined : stops.find(item => item.id === selectedItemId);

  useEffect(() => {
    if (!map) return;
    const update = () => {
      map.getSource<GeoJSONSource>('routes')?.setData({
        type: 'FeatureCollection',
        features: overview || stops.length < 2 ? [] : [{
          type: 'Feature', properties: { day: mapDayFilter },
          geometry: { type: 'LineString', coordinates: stops.map(position) },
        }],
      });
    };
    update();
    map.on('style.load', update);
    return () => { map.off('style.load', update); };
  }, [map, stops, overview, mapDayFilter]);

  useLayoutEffect(() => {
    if (!map) return;
    // Saving can leave nearby stops from the previous city. Wait for the
    // workspace to exit day view before applying the new destination.
    const recenter = overview && preset && lastOverviewDestination.current !== trip.destination;
    if (overview) lastOverviewDestination.current = trip.destination;
    const fit = () => {
      fitStops(map, recenter ? [] : focus, desktop, preset, selected);
      if (note.current && selected) {
        const available = map.project(position(selected)).y - NOTE_OFFSET - 68;
        note.current.style.maxHeight = Math.max(96, available) + 'px';
      }
    };
    fit();
    map.on('resize', fit);
    return () => { map.off('resize', fit); };
  }, [map, desktop, focus, selected, preset, trip.destination, overview]);

  useLayoutEffect(() => {
    if (!map || !selected) return;
    const anchor = () => {
      if (!note.current) return;
      const { x, y } = map.project(position(selected));
      note.current.style.left = x + 'px';
      note.current.style.top = y - NOTE_OFFSET + 'px';
    };
    anchor();
    map.on('move', anchor);
    return () => { map.off('move', anchor); };
  }, [map, selected]);

  useEffect(() => {
    if (!engine) return;
    const { map, Marker } = engine;
    const markers = pins.map(({ item, element }) =>
      new Marker({ element, className: 'pointer-events-none' }).setLngLat(position(item)).addTo(map));
    // Reserve the exact coordinate for the selected sticker before spacing its neighbours.
    const active = pins.findIndex(pin => pin.item === selected);
    if (active > 0) markers.unshift(...markers.splice(active, 1));
    const arrange = () => spaceStickers(map, markers, desktop);
    arrange();
    map.on('moveend', arrange);
    return () => {
      map.off('moveend', arrange);
      markers.forEach(marker => marker.remove());
    };
  }, [engine, pins, desktop, selected]);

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
              ${active ? 'bg-[#9e452f] text-white' : colorClass} ${!poll && tentative ? 'map-sticker-pin--pending' : ''}`}>
            <Icon className="size-5" />
            <span className="absolute -bottom-1 -left-1 rounded-full px-1 bg-[#624435] text-white text-[11px] font-bold">
              {poll ? '投票' : overview ? 'D' + item.day : `D${item.day}·${idx + 1}`}
            </span>
            {done && <Check className="absolute -top-1.5 -right-1.5 size-5 rounded-full bg-[#edf3e7] border-2 border-dashed border-[#47704c] text-[#386340] stroke-[3]" />}
          </button>
        </>, element, item.id);
      })}

      <div className="absolute top-3 left-1/2 -translate-x-1/2 flex gap-2 w-[calc(100%-24px)] max-w-[424px] z-10">
        {!overview && <button type="button" data-testid="map-back-all-days" onClick={() => onChangeMapDayFilter('all')}
          className="shrink-0 rounded-full h-11 bg-[#fffaf0] px-3 font-bold shadow-md text-xs cursor-pointer">
          ← 返回全部天数 · D{mapDayFilter}
        </button>}
        {map && onSelectSearchPlace && <MapSearch key={trip.id} map={map} trip={trip} onPick={onSelectSearchPlace} />}
        <svg viewBox="0 0 44 44" role="img" aria-label="正北朝上"
          className="size-11 shrink-0 rounded-full bg-[#fffaf0] shadow-md">
          <circle cx="22" cy="22" r="19" fill="none" stroke="#96724f" strokeDasharray="2 3" />
          <path d="M22 6 28 22 22 20 16 22Z" fill="#a53e28" />
          <path d="M22 38 28 22 22 24 16 22Z" fill="currentColor" />
        </svg>
      </div>
      <div className="absolute bottom-10 left-1/2 -translate-x-1/2 flex bg-[#fffaf0] rounded-xl shadow-md divide-x divide-[#49382c]/20 [&>button]:grid [&>button]:place-items-center [&>button]:size-11 [&>button]:cursor-pointer">
        <button type="button" aria-label="放大地图" data-testid="map-zoom-in" onClick={() => map?.zoomIn()}><Plus size={19} /></button>
        <button type="button" aria-label="缩小地图" data-testid="map-zoom-out" onClick={() => map?.zoomOut()}><Minus size={19} /></button>
        <button type="button" aria-label="重置地图并显示全部地点" data-testid="map-zoom-reset"
          onClick={() => { onSelectItem(null); if (map) fitStops(map, overview ? stops : focus, desktop, preset); }}><RotateCcw size={17} /></button>
      </div>
      {selected && (
        <div key={selected.id} ref={note} role="dialog" aria-label={selected.title + ' 地点详情便签'}
          className="absolute -translate-x-1/2 -translate-y-full flex flex-col w-[calc(100%-24px)] max-w-[344px] rounded-xl shadow-xl bg-[#fffaf0] px-3 text-xs border-b-2 border-terracotta-dark">
          <span aria-hidden className="absolute top-full left-1/2 -translate-x-1/2 border-x-[11px] border-x-transparent border-t-[16px] border-t-terracotta-dark" />
          <div className="overflow-y-auto overscroll-contain [overflow-wrap:anywhere] pb-2">
            <div className="flex items-center justify-between gap-2 border-b border-dashed border-espresso/30">
              <h2 className="min-w-0 flex-1 font-serif font-bold text-lg">{selected.title}</h2>
              <StampButton
                completed={!!selected.completed}
                disabled={trip.status === 'locked'}
                onToggle={() => onToggleItemCompleted(selected.id)}
              />
              <button className="grid size-11 shrink-0 place-items-center cursor-pointer" aria-label="关闭地点详情便签" onClick={() => onSelectItem(null)}><X size={18} /></button>
            </div>
            <dl className="grid grid-cols-[auto_1fr] items-baseline gap-x-3 gap-y-1.5 py-2 text-[13px] leading-5">
              {([
                [Clock, 'Time', `Day ${selected.day} · ${selected.time}`],
                [MapPin, 'Place', selected.location],
                [Tag, 'Type', `${selected.category} · ${selected.confirmed === false ? '待确认' : '已确认'}`],
                [Wallet, 'Cost', formatCurrencyAmount(selected.currency, selected.costAmount)],
              ] as const).map(([Icon, label, value]) => (
                <div key={label} className="contents">
                  <dt className="flex items-center gap-1.5 text-terracotta-dark font-bold text-[10px] uppercase tracking-wider"><Icon size={15} />{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
            <p className="leading-5">
              {extractTextSegments(selected.description).map((segment, index) => segment.type === 'link' ? (
                <a key={index} href={segment.url} target="_blank" rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center gap-1 rounded-full border border-[#A5C6CC] bg-[#E8F1F2] px-2.5 align-middle text-[#34595F] hover:underline">
                  <ExternalLink className="size-3.5" />
                  {segment.platform}
                </a>
              ) : segment.text)}
            </p>
          </div>
          <div className="flex shrink-0 gap-2 items-center font-bold border-t border-dashed border-espresso/30">
            {canEditTimelineItem(role, trip.status, selected.addedBy, memberId) && <button className="size-11 shrink-0 cursor-pointer" onClick={() => onEditItem(selected)}>编辑</button>}
            <a className="inline-flex min-h-11 min-w-11 items-center gap-1 ml-auto text-[#983f2a]" target="_blank" rel="noopener noreferrer"
              href={`https://www.google.com/maps/search/?api=1&query=${selected.lat},${selected.lng}`}>打开 Google 地图 <ExternalLink size={13} /></a>
          </div>
        </div>
      )}
      {desktop && !selected && <a className="absolute bottom-10 left-[calc(50%+80px)] rounded-full bg-[#fffaf0] shadow-md px-4 py-3 text-sm"
        href={buildGoogleMapsDirectionsUrl(stops, trip.destination)} target="_blank" rel="noopener noreferrer">Google 地图路线</a>}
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
      <input aria-label="搜索地图地点" placeholder="搜索地点" value={query} className="pl-4 min-w-0 flex-1 rounded-full text-base lg:text-sm placeholder:text-[#705C4E]"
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
