import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { GeoJSONSource, Map as LibreMap, Marker } from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import { StopRow } from './StopRow';
import type { MemoTarget } from './DeskModuleDrawers';
import { RouteDiagram } from './RouteDiagram';
import { pinZIndex, shouldShowDiagram } from '../../utils/routeDiagram';
import { CalendarDays, ExternalLink, Minus, Plus, RotateCcw, Search, X } from 'lucide-react';
import { useT } from '../../i18n';
import { mapLabelExpression, usesNameField } from '../../i18n/mapLabels';
import { initialMapView } from '../../utils/mapCenter';
import { dayPickerOptions } from '../../utils/dayPicker';
import { getDestinationPreset } from '../../data/destinations';
import { splitDestination } from '../../utils/tripTicketMeta';
import type { ItineraryItem, Trip } from '../../types/trip';
import { isRealMode } from '../../firebase/config';
import { createSearchClient, readSearchConfig } from '../../search/client';
import type { Place } from '../../search/providers';
import {
  buildGoogleMapsDirectionsUrl, computeMapCameraFocus, dayPrimary, getMapDisplayItems, routeStops,
} from '../../utils/tripRules';
import { CategorySticker } from '../ItineraryIcons';
import { FitLabel } from '../FitLabel';

export type PendingSearchPlace = Place;

interface LiveMapProps {
  trip: Trip;
  memberId: string;
  mapDayFilter: number | 'all';
  onChangeMapDayFilter: (day: number | 'all') => void;
  selectedItemId: string | null;
  onSelectItem: (itemId: string | null) => void;
  onDeleteItem: (itemId: string) => void;
  onSetDayPrimaryItem: (day: number, itemId: string) => void;
  onEditItem: (item: ItineraryItem) => void;
  onCancelProposal: (item: ItineraryItem) => void;
  onOpenMemo: (target: MemoTarget) => void;
  searchPreview?: Place;
  onSelectSearchPlace?: (place: Place) => void;
  availableDays: number[];
  variant: 'desktop' | 'mobile';
}

type Engine = { map: LibreMap; Marker: typeof Marker };
type Stop = Pick<ItineraryItem, 'lat' | 'lng'>;
const position = ({ lng, lat }: Stop): [number, number] => [lng, lat];
const NOTE_OFFSET = 52; // Sticker radius plus the triangular pointer

function fitStops(map: LibreMap, stops: Stop[], desktop: boolean, preset?: ReturnType<typeof getDestinationPreset>, selected?: ItineraryItem) {
  const { clientHeight: height, clientWidth: width } = map.getContainer();
  if (!height || !width) return;
  if (selected) {
    // Leave room above the pin for the note and below it for the zoom controls.
    const top = Math.max(0, Math.min(300, height - 288));
    map.jumpTo({ center: position(selected), zoom: 15.5, padding: { top, bottom: 0, left: 0, right: 0 } });
    return;
  }
  const bounds = computeMapCameraFocus(stops);
  if (!bounds) {
    map.jumpTo({ center: preset ? position(preset) : [0, 0], zoom: preset?.zoom ?? 1, padding: { top: 0, bottom: 0, left: 0, right: 0 } });
    return;
  }
  if (bounds[0][0] === bounds[1][0] && bounds[0][1] === bounds[1][1]) {
    map.jumpTo({ center: bounds[0], zoom: 15.5, padding: { top: 0, bottom: 0, left: 0, right: 0 } });
    return;
  }
  const side = Math.min(desktop ? 224 : 42, width * 0.4);
  map.fitBounds(bounds, {
    padding: {
      top: Math.min(140, height * 0.26), bottom: Math.min(148, height * 0.35),
      left: side, right: side,
    },
    absolutePadding: true, maxZoom: 15.5, duration: 0,
  });
}

const paperStyle = import.meta.env.BASE_URL + 'map-style/paper.json';

function watchMap(map: LibreMap, showDiagram: (visible: boolean) => void) {
  let styleFailed = false;
  let visible = false;
  const checkView = () => {
    const manager = map.style?.tileManagers.openmaptiles;
    const usable = !!manager?.getRenderableIds().length;
    // Give the service worker time to return cached tiles, even when offline.
    if (!usable && !styleFailed && !manager?.loaded()) return;
    const failedTiles = manager?.getIds().filter(id => manager.getTileByID(id)?.state === 'errored').length ?? 0;
    visible = shouldShowDiagram({ online: navigator.onLine, usable, failedTiles, styleFailed });
    showDiagram(visible);
  };
  const reconnect = () => {
    if (!visible) return;
    visible = false;
    styleFailed = false;
    showDiagram(false);
    // Retry missing style, TileJSON and tiles once per reconnect.
    map.setStyle(paperStyle, { diff: false });
  };
  const error = map.on('error', event => {
    const { sourceId, tile } = event as typeof event & { sourceId?: string; tile?: { tileID: { key: string } } };
    if (sourceId && sourceId !== 'openmaptiles') return;
    if (!sourceId && !tile && map.getSource('openmaptiles')) return;
    if (tile && map.style.tileManagers.openmaptiles?.getTileByID(tile.tileID.key) !== tile) return;
    if (!/fetch|network|load failed|failed to load|ajaxerror|timeout|timed out|offline/i.test(event.error.message)
      && !('status' in event.error)) return;
    if (!tile) styleFailed = true;
    checkView();
  });
  const idle = map.on('idle', checkView);
  const data = map.on('sourcedata', event => {
    if (visible && event.sourceId === 'openmaptiles') checkView();
  });
  window.addEventListener('offline', checkView);
  window.addEventListener('online', reconnect);
  return () => {
    error.unsubscribe();
    idle.unsubscribe();
    data.unsubscribe();
    window.removeEventListener('offline', checkView);
    window.removeEventListener('online', reconnect);
  };
}

function usePaperMap(fallback = false) {
  const container = useRef<HTMLDivElement>(null);
  const [engine, setEngine] = useState<Engine>();
  const [diagram, setDiagram] = useState(false);
  useEffect(() => {
    let disposed = false;
    let instance: LibreMap | undefined;
    let unwatch: (() => void) | undefined;
    void Promise.all([import('maplibre-gl'), import('maplibre-gl/dist/maplibre-gl.css')]).then(([lib]) => {
      if (disposed) return;
      lib.setWorkerUrl(workerUrl);
      instance = new lib.Map({
        container: container.current!,
        style: paperStyle,
        attributionControl: {
          compact: false,
          // Match paper.json so credits stay visible even before the tile source loads.
          customAttribution: 'OpenFreeMap © OpenMapTiles Data from OpenStreetMap',
        },
        trackResize: true,
        dragRotate: false, pitchWithRotate: false, maxPitch: 0,
      });
      instance.touchZoomRotate.disableRotation();
      if (fallback) unwatch = watchMap(instance, setDiagram);
      setEngine({ map: instance, Marker: lib.Marker });
    });
    return () => {
      disposed = true;
      unwatch?.();
      setEngine(undefined);
      instance?.remove();
    };
  }, [fallback]);

  const { locale } = useT();
  useEffect(() => {
    if (!engine) return;
    const { map } = engine;
    const updateLabels = () => {
      const expression = mapLabelExpression(locale);
      for (const layer of map.getStyle()?.layers ?? []) {
        if (layer.type === 'symbol' && usesNameField(layer.layout?.['text-field'])) {
          map.setLayoutProperty(layer.id, 'text-field', expression);
        }
      }
    };
    updateLabels();
    const listener = map.on('style.load', updateLabels);
    return () => listener.unsubscribe();
  }, [engine, locale]);

  return { container, engine, diagram };
}

// A sign-out can remount the map. Remember only that we asked, never the coordinates.
let requestedLocation = false;

export function EmptyMap({ signedIn = false }: { signedIn?: boolean }) {
  const { container, engine } = usePaperMap(true);
  useEffect(() => {
    if (!engine) return;
    const { map } = engine;
    map.jumpTo(initialMapView());
    // The sign-in map may already have unmounted before its location arrived.
    if (requestedLocation && !signedIn) return;
    requestedLocation = true;
    let disposed = false;
    try {
      navigator.geolocation?.getCurrentPosition(
        ({ coords }) => { if (!disposed) map.jumpTo(initialMapView(coords)); },
        () => { /* Keep the initial Malaysia view. */ },
        { timeout: 10000, maximumAge: 60000 }
      );
    } catch {
      // Browser policy can block access to geolocation entirely.
    }
    return () => { disposed = true; };
  }, [engine, signedIn]);

  return <div className="absolute inset-0"><div ref={container} className="live-map isolate size-full" /></div>;
}

function usePreviewPin(engine: Engine | undefined, point?: Stop) {
  useEffect(() => {
    if (!engine || !point) return;
    const marker = new engine.Marker({ color: '#b44829' }).setLngLat(position(point)).addTo(engine.map);
    marker.getElement().style.zIndex = '2147483647';
    return () => { marker.remove(); };
  }, [engine, point]);
}

export function LocationPicker({ point, zoom, onPick }: {
  point: Stop; zoom: number; onPick: (point: Stop) => void;
}) {
  const { container, engine } = usePaperMap();
  usePreviewPin(engine, point);
  useEffect(() => {
    if (!engine) return;
    const { map } = engine;
    map.jumpTo({ center: position(point), zoom });
    const listener = map.on('click', e => onPick(e.lngLat.wrap()));
    return () => listener.unsubscribe();
  }, [engine, point, zoom, onPick]);
  return <div ref={container} className="live-map isolate w-full h-[55dvh]" />;
}

export function LiveMap({
  trip, memberId, mapDayFilter, onChangeMapDayFilter, selectedItemId, onSelectItem,
  onDeleteItem, onSetDayPrimaryItem, onEditItem, onCancelProposal, onOpenMemo, searchPreview, onSelectSearchPlace, availableDays, variant,
}: LiveMapProps) {
  const { t } = useT();
  const { container, engine, diagram } = usePaperMap(true);
  const note = useRef<HTMLDivElement>(null);
  const map = engine?.map;
  const desktop = variant === 'desktop';
  const overview = mapDayFilter === 'all';
  const dayPicker = dayPickerOptions(mapDayFilter, availableDays);

  usePreviewPin(engine, searchPreview);
  const displayed = useMemo(() => getMapDisplayItems(trip.items, mapDayFilter), [trip.items, mapDayFilter]);
  const stops = useMemo(() => overview && !isRealMode ? routeStops(trip.items) : displayed,
    [overview, trip.items, displayed]);
  const candidates = useMemo(() => trip.polls.filter(p => p.status === 'active' && p.day === mapDayFilter),
    [trip.polls, mapDayFilter]);
  const pins = useMemo(() => [...displayed, ...candidates]
    .map(item => ({ item, element: document.createElement('div') })), [displayed, candidates]);
  const preset = getDestinationPreset(splitDestination(trip.destination));
  const lastOverviewDestination = useRef(trip.destination);
  const focus = useMemo(() => {
    if (!overview || isRealMode) return [...stops, ...candidates];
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
    const recenter = !isRealMode && overview && preset && lastOverviewDestination.current !== trip.destination;
    if (overview) lastOverviewDestination.current = trip.destination;
    const fit = () => {
      if (searchPreview) {
        // Keep the pin above the bottom sheet, including when the keyboard resizes the map.
        const { height, top } = map.getContainer().getBoundingClientRect();
        const visible = window.innerHeight * 0.35 - top;
        map.easeTo({ center: position(searchPreview), zoom: 16, duration: 0,
          padding: { top: 0, bottom: 0, left: 0, right: 0 },
          offset: [0, Math.max(44, visible * 0.65) - height / 2] });
        return;
      }
      fitStops(map, recenter ? [] : focus, desktop, preset, selected);
      if (note.current && selected) {
        const available = map.project(position(selected)).y - NOTE_OFFSET - 108;
        note.current.style.maxHeight = Math.max(96, available) + 'px';
      }
    };
    fit();
    map.on('resize', fit);
    return () => { map.off('resize', fit); };
  }, [map, desktop, focus, selected, preset, trip.destination, overview, searchPreview]);

  useLayoutEffect(() => {
    if (!map || !selected || diagram) return;
    const anchor = () => {
      if (!note.current) return;
      const { x, y } = map.project(position(selected));
      note.current.style.left = x + 'px';
      note.current.style.top = y - NOTE_OFFSET + 'px';
      note.current.style.maxHeight = Math.max(96, y - NOTE_OFFSET - 108) + 'px';
    };
    anchor();
    map.on('move', anchor);
    return () => { map.off('move', anchor); };
  }, [map, selected, diagram]);

  useEffect(() => {
    if (!engine) return;
    const { map, Marker } = engine;
    const markers = pins.map(({ item, element }) =>
      new Marker({ element, className: 'pointer-events-none' }).setLngLat(position(item)).addTo(map));
    return () => markers.forEach(marker => marker.remove());
  }, [engine, pins]);

  useLayoutEffect(() => {
    pins.forEach(({ item, element }, index) => {
      element.style.zIndex = String(pinZIndex(index, pins.length, item === selected));
    });
  }, [pins, selected]);

  return (
    <section aria-label={t('map.ariaLabel')} className="relative w-full h-full overflow-hidden bg-[#f3e9d2] text-[#49382c]">
      <div ref={container} inert={diagram} className="live-map desk-map isolate w-full h-full"
        style={{ visibility: diagram ? 'hidden' : undefined }} />
      {diagram && <RouteDiagram stops={displayed} selected={selected} desktop={desktop} onPick={stop => {
        if (overview) onChangeMapDayFilter(stop.day);
        onSelectItem(stop.id);
      }} />}
      {map && !diagram && pins.map(({ item, element }, idx) => {
        const poll = 'proposerId' in item;
        const tentative = poll || item.confirmed === false;
        const active = selected?.id === item.id;
        const pinAria = poll
          ? t('map.pinPollAria', { day: item.day, title: item.title })
          : overview
            ? t(tentative ? 'map.pinEnterTentativeAria' : 'map.pinEnterAria', { day: item.day, title: item.title })
            : t(tentative ? 'map.pinStopTentativeAria' : 'map.pinStopAria', { time: item.time, day: item.day, title: item.title });
        return createPortal(
          <button type="button" title={item.title} aria-pressed={active}
            aria-label={pinAria}
            data-testid={`map-marker-${idx + 1}`} data-day={item.day}
            onClick={() => {
              if (poll) onOpenMemo({ kind: 'poll', id: item.id });
              else if (overview) onChangeMapDayFilter(item.day);
              else onSelectItem(active ? null : item.id);
            }}
            className={`map-sticker-pin relative pointer-events-auto grid place-items-center cursor-pointer ${!poll && tentative ? 'map-sticker-pin--pending' : ''}`}>
            <CategorySticker category={item.category} />
            <span className="absolute -bottom-1 -left-1 rounded-full px-1.5 bg-[#624435] text-white text-[16px] leading-5 font-bold">
              {poll ? t('vote.title') : overview ? 'D' + item.day : `D${item.day}·${idx + 1}`}
            </span>
          </button>, element, item.id);
      })}

      <div hidden={!!searchPreview} className="absolute top-3 left-1/2 -translate-x-1/2 flex justify-center gap-2 w-[calc(100%-8rem)] max-w-[424px] z-10">
        <label className="relative flex flex-col items-center justify-center px-0.5 text-center shrink-0 size-11 rounded-xl bg-[#fffaf0] shadow-md text-xs font-bold text-terracotta-dark focus-within:ring-2">
          <CalendarDays aria-hidden className="shrink-0" size={17} />
          <FitLabel text={overview ? t('common.all') : `D${mapDayFilter}`} minPx={9} />
          <select aria-label={t('map.selectDay')} value={dayPicker.value} className="absolute inset-0 size-full cursor-pointer opacity-0"
            onChange={event => onChangeMapDayFilter(event.target.value === 'all' ? 'all' : Number(event.target.value))}>
            {dayPicker.placeholder && <option value="" disabled hidden />}
            {dayPicker.options.map(option => (
              <option key={option} value={String(option)}>{option === 'all' ? t('common.all') : `Day ${option}`}</option>
            ))}
          </select>
        </label>
        {map && onSelectSearchPlace && <MapSearch key={trip.id} onPick={onSelectSearchPlace} />}
      </div>
      <div hidden={diagram} className="absolute bottom-14 lg:bottom-10 left-1/2 -translate-x-1/2 flex bg-[#fffaf0] rounded-xl shadow-md divide-x divide-[#49382c]/20 [&>button]:grid [&>button]:place-items-center [&>button]:size-11 [&>button]:cursor-pointer">
        <button type="button" aria-label={t('map.zoomIn')} data-testid="map-zoom-in" onClick={() => map?.zoomIn()}><Plus size={19} /></button>
        <button type="button" aria-label={t('map.zoomOut')} data-testid="map-zoom-out" onClick={() => map?.zoomOut()}><Minus size={19} /></button>
        <button type="button" aria-label={t('map.zoomReset')} data-testid="map-zoom-reset"
          onClick={() => { onSelectItem(null); if (map) fitStops(map, overview ? stops : focus, desktop, preset); }}><RotateCcw size={17} /></button>
        {!desktop && isRealMode && !overview && !selected && !searchPreview && stops.length > 0 && (
          <a className="grid size-11 place-items-center" aria-label={t('map.openGoogleMaps')}
            href={buildGoogleMapsDirectionsUrl(stops, trip.destination)}
            target="_blank" rel="noopener noreferrer"><ExternalLink size={18} /></a>
        )}
      </div>
      {selected && (
        <div key={selected.id + diagram} ref={diagram ? null : note} role="dialog" aria-label={t('map.stopDetailsAria', { title: selected.title })}
          style={diagram ? { left: '50%', top: 'calc(100% - 110px)', maxHeight: 'calc(100% - 220px)' } : undefined}
          className="absolute z-1 -translate-x-1/2 -translate-y-full box-border flex min-w-0 flex-col w-[calc(100%-24px)] max-w-[344px] rounded-xl shadow-xl bg-[#fffaf0] text-xs border-b-2 border-terracotta-dark">
          <span aria-hidden className="absolute top-full left-1/2 -translate-x-1/2 border-x-[11px] border-x-transparent border-t-[16px] border-t-terracotta-dark" />
          <div className="box-border min-h-0 w-full min-w-0 overflow-x-hidden overflow-y-auto overscroll-contain px-3 py-1">
            <StopRow item={selected} trip={trip} memberId={memberId} primary={selected === dayPrimary(stops)}
              onSetDayPrimaryItem={onSetDayPrimaryItem} onOpenMemo={onOpenMemo}
              onDeleteItem={onDeleteItem} onEditItem={onEditItem} onCancelProposal={onCancelProposal} />
          </div>
          <div className="mx-3 flex min-w-0 shrink-0 gap-2 items-center font-bold border-t border-dashed border-espresso/30">
            <button className="grid size-11 shrink-0 place-items-center cursor-pointer" aria-label={t('map.closeStopDetails')} onClick={() => onSelectItem(null)}><X size={18} /></button>
            <a className="inline-flex min-h-11 min-w-11 items-center gap-1 ml-auto text-[#983f2a]" target="_blank" rel="noopener noreferrer"
              href={`https://www.google.com/maps/search/?api=1&query=${selected.lat},${selected.lng}`}>{t('map.openGoogleMaps')} <ExternalLink size={13} /></a>
          </div>
        </div>
      )}
      {desktop && !diagram && !selected && <a className="absolute bottom-10 left-[calc(50%+80px)] rounded-full bg-[#fffaf0] shadow-md px-4 py-3 text-sm"
        href={buildGoogleMapsDirectionsUrl(stops, trip.destination, isRealMode)} target="_blank" rel="noopener noreferrer">{t('map.googleMapsRoute')}</a>}
    </section>
  );
}

export function MapSearch({ onPick, field }: {
  onPick: (place: Place) => void;
  field?: { value: string; onChange: (value: string) => void };
}) {
  const { t } = useT();
  const [client, setClient] = useState<ReturnType<typeof createSearchClient>>();
  const [mapQuery, setMapQuery] = useState('');
  const query = field?.value ?? mapQuery;
  const [results, setResults] = useState<Place[]>([]);
  const [message, setMessage] = useState('');
  useEffect(() => {
    let disposed = false;
    void readSearchConfig(isRealMode).then(config => {
      if (!disposed && config.enabled) setClient(createSearchClient(config));
    }).catch(() => { /* Keep search hidden if the switches cannot be read. */ });
    return () => { disposed = true; };
  }, []);
  useEffect(() => client?.cancel, [client]);

  if (!client && !field) return null;
  function clear() {
    client?.cancel();
    setMapQuery('');
    setResults([]);
    setMessage('');
  }
  function submit() {
    if (!client) return;
    setResults([]);
    setMessage(t('map.searching'));
    client.submit(query, places => {
      setResults(places);
      setMessage(places.length ? '' : query.trim() ? t('map.noSearchResults') : t('map.enterPlaceName'));
    });
  }
  return (
    <div role="search" className={field ? 'text-sm' : 'relative flex flex-1 min-w-0 h-11 rounded-full shadow-md bg-[#fffaf0] text-sm'}
      onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) clear(); }}
      onKeyDown={e => { if (e.key === 'Escape' && !e.nativeEvent.isComposing) clear(); }}>
      <div className={field ? 'flex min-h-11 border-b border-black/20 focus-within:border-neutral-900' : 'contents'}>
        <input id={field ? 'item-location' : undefined} aria-label={t(field ? 'map.searchPlace' : 'map.searchMapPlace')}
          placeholder={t('map.searchPlace')} value={query} enterKeyHint="search"
          onKeyDown={e => {  
            if (e.key === 'Enter' && !e.nativeEvent.isComposing && e.keyCode !== 229) {  
              e.preventDefault();  
              submit();  
            }  
          }}  
          className={field ? 'min-w-0 flex-1 text-base outline-none' : 'pl-4 min-w-0 flex-1 rounded-full text-base lg:text-sm placeholder:text-[#705C4E]'}
          onChange={e => {  
            if (field) field.onChange(e.target.value);  
            else setMapQuery(e.target.value);  
            setResults([]);  
            setMessage('');  
            client?.suggest(e.target.value, setResults);  
          }} />  
        {client && <button type="button" onClick={submit} className="size-11 grid place-items-center" aria-label={t('map.searchPlace')} onMouseDown={e => e.preventDefault()}><Search size={field ? 21 : 17} /></button>}
      </div>
      {(results.length > 0 || message) && (
        <div className={`${field ? '' : 'absolute top-12'} w-full bg-[#fffaf0] rounded-xl shadow-lg max-h-[40dvh] overflow-auto overscroll-contain`}>
          <p className="sticky top-0 bg-[#fffaf0] px-2 py-1 text-[11px]">© OpenStreetMap contributors · Photon · Nominatim</p>
          {message && <p role="status" className="p-2">{message}</p>}
          {results.map((place, index) => (
            <button type="button" key={index} className="block min-h-11 p-2 text-left w-full hover:bg-[#f4ead8]"
              onMouseDown={e => e.preventDefault()} onClick={() => { clear(); onPick(place); }}>
              <strong>{place.name}</strong>
              <span className="block text-xs">{place.address}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
