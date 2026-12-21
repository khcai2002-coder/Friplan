type Stop = { lat: number; lng: number };

// Both maps receive stops sorted by day, then time.
export function pinZIndex(index: number, total: number, selected: boolean) {
  return selected ? total + 1 : total - index;
}

export function shouldShowDiagram(view: {
  online: boolean;
  usable: boolean;
  failedTiles: number;
  styleFailed?: boolean;
}) {
  return !view.usable && (!view.online || view.styleFailed === true || view.failedTiles >= 2);
}

export function projectStops(stops: readonly Stop[], width: number, height: number, padding = 28) {
  if (!stops.length) return [];
  const latitudes = stops.map(s => s.lat);
  const longitudes = stops.map(s => s.lng);
  const north = Math.max(...latitudes), south = Math.min(...latitudes);
  const west = Math.min(...longitudes), east = Math.max(...longitudes);
  const latitude = (north + south) / 2;
  const longitude = (east + west) / 2;
  const correction = Math.cos(latitude * Math.PI / 180);
  const dx = (east - west) * correction;
  const dy = north - south;
  const scale = dx || dy ? Math.max(0, Math.min(
    dx ? (width - 2 * padding) / dx : Infinity,
    dy ? (height - 2 * padding) / dy : Infinity,
  )) : 0;
  return stops.map(stop => ({
    x: width / 2 + (stop.lng - longitude) * correction * scale,
    y: height / 2 + (latitude - stop.lat) * scale,
  }));
}
