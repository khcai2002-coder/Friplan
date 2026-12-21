import { useLayoutEffect, useRef, useState } from 'react';
import { Check } from 'lucide-react';
import type { ItineraryItem } from '../../types/trip';
import { projectStops } from '../../utils/routeDiagram';
import { CategorySticker } from '../ItineraryIcons';

export function RouteDiagram({ stops, desktop, onPick }: {
  stops: ItineraryItem[];
  desktop: boolean;
  onPick: (stop: ItineraryItem) => void;
}) {
  const frame = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 320, height: 240 });
  useLayoutEffect(() => {
    const observer = new ResizeObserver(([{ contentRect }]) => setSize(contentRect));
    observer.observe(frame.current!);
    return () => observer.disconnect();
  }, []);

  // Give nearby stops separate tap targets, with stems to their exact positions.
  const width = Math.max(56, size.width);
  const columns = Math.floor(width / 56);
  const height = Math.max(56, size.height, Math.ceil(stops.length / columns) * 56);
  const rows = Math.floor(height / 56);
  const slots = Array.from({ length: rows * columns }, (_, i) => ({
    x: (i % columns + 0.5) * width / columns,
    y: (Math.floor(i / columns) + 0.5) * height / rows,
  }));
  const routes = new Map<number, string[]>();
  const pins = projectStops(stops, width, height).map(({ x, y }, i) => {
    const stop = stops[i];
    const path = routes.get(stop.day) ?? [];
    path.push(`${x},${y}`);
    routes.set(stop.day, path);
    const distance = (slot: typeof slots[number]) => Math.hypot(slot.x - x, slot.y - y);
    const pin = slots.reduce((a, b) => distance(a) <= distance(b) ? a : b);
    slots.splice(slots.indexOf(pin), 1);
    return { stop, x, y, pin };
  });

  return (
    <div className={`absolute top-16 bottom-5 flex flex-col items-center ${desktop ? 'inset-x-[290px]' : 'inset-x-2'}`}>
      <p role="status" className="rounded-full bg-[#fffaf0] px-3 py-1 text-xs">离线：显示路线示意图</p>
      <div ref={frame} className="relative w-full flex-1 overflow-auto">
        {!stops.length && <p className="text-center mt-8 text-sm">暂无行程地点</p>}
        <div className="relative" style={{ width, height }}>
          <svg aria-hidden="true" width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
            {Array.from(routes, ([day, path]) => (
              <polyline key={day} points={path.join(' ')} fill="none" stroke="#9e452f" strokeWidth="3" strokeDasharray="6 5" />
            ))}
            {pins.map(({ stop, x, y, pin }) => (
              <line key={stop.id} x1={x} y1={y} x2={pin.x} y2={pin.y} stroke="#775941" />
            ))}
          </svg>
          {pins.map(({ stop, pin }, i) => (
            <button key={stop.id} type="button" title={stop.title} onClick={() => onPick(stop)}
              aria-label={`${i + 1} · Day ${stop.day} · ${stop.title}${stop.completed ? ' 已打卡' : ''}`}
              style={{ left: pin.x, top: pin.y }}
              className="absolute -translate-x-1/2 -translate-y-1/2 size-[44px] rounded-full bg-[#fffaf0] border-2 border-white shadow grid place-items-center cursor-pointer">
              <CategorySticker category={stop.category} />
              <span className="absolute -bottom-1 -left-1 rounded-full px-1 bg-[#624435] text-white text-[11px] font-bold">{i + 1}</span>
              {stop.completed && <Check className="absolute -top-1 -right-1 size-5 rounded-full bg-[#edf3e7] border-2 border-dashed border-[#47704c] text-[#386340] stroke-[3]" />}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
