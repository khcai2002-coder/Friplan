import { useLayoutEffect, useRef, useState } from 'react';
import { useT } from '../../i18n';
import type { ItineraryItem } from '../../types/trip';
import { pinZIndex, projectStops } from '../../utils/routeDiagram';
import { CategorySticker } from '../ItineraryIcons';

export function RouteDiagram({ stops, selected, desktop, onPick }: {
  stops: ItineraryItem[];
  selected?: ItineraryItem;
  desktop: boolean;
  onPick: (stop: ItineraryItem) => void;
}) {
  const { t } = useT();
  const frame = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 320, height: 240 });
  useLayoutEffect(() => {
    const observer = new ResizeObserver(([{ contentRect }]) => setSize(contentRect));
    observer.observe(frame.current!);
    return () => observer.disconnect();
  }, []);

  const width = Math.max(84, size.width);
  const height = Math.max(84, size.height);
  const routes = new Map<number, string[]>();
  const pins = projectStops(stops, width, height, 42).map(({ x, y }, i) => {
    const stop = stops[i];
    const path = routes.get(stop.day) ?? [];
    path.push(`${x},${y}`);
    routes.set(stop.day, path);
    return { stop, x, y };
  });

  return (
    <div className={`absolute top-24 bottom-28 lg:top-16 lg:bottom-5 flex flex-col items-center ${desktop ? 'inset-x-[290px]' : 'inset-x-2'}`}>
      <p role="status" className="rounded-full bg-[#fffaf0] px-3 py-1 text-xs">{t('map.offlineRouteDiagram')}</p>
      <div ref={frame} className="relative isolate w-full flex-1 overflow-auto">
        {!stops.length && <p className="text-center mt-8 text-sm">{t('map.noStops')}</p>}
        <div className="relative" style={{ width, height }}>
          <svg aria-hidden="true" width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
            {Array.from(routes, ([day, path]) => (
              <polyline key={day} points={path.join(' ')} fill="none" stroke="#9e452f" strokeWidth="3" strokeDasharray="6 5" />
            ))}
          </svg>
          {pins.map(({ stop, x, y }, i) => (
            <button key={stop.id} type="button" title={stop.title} onClick={() => onPick(stop)}
              aria-label={`${i + 1} · Day ${stop.day} · ${stop.title}`}
              aria-pressed={stop === selected}
              style={{ left: x, top: y, zIndex: pinZIndex(i, pins.length, stop === selected) }}
              className={`absolute -translate-x-1/2 -translate-y-1/2 map-sticker-pin grid place-items-center cursor-pointer ${stop.confirmed === false ? 'map-sticker-pin--pending' : ''}`}>
              <CategorySticker category={stop.category} />
              <span className="absolute -bottom-1 -left-1 rounded-full px-1.5 bg-[#624435] text-white text-[16px] leading-5 font-bold">{i + 1}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
