export function guessCategory(osmClass: string, osmType: string) {
  if (osmClass === 'shop') return '购物';
  switch (`${osmClass}=${osmType}`) {
    case 'amenity=restaurant': return '餐饮';
    case 'tourism=hotel': return '住宿';
    case 'aeroway=aerodrome': return '机场';
    case 'railway=station':
    case 'highway=bus_stop': return '交通';
    case 'amenity=cafe': return '咖啡馆';
    case 'tourism=attraction':
    case 'tourism=museum': return '景点';
    default: return '其他';
  }
}

export interface Place {
  name: string;
  address: string;
  lat: number;
  lng: number;
  category: ReturnType<typeof guessCategory>;
}

export function stopFields(place: Place, manualTitle: boolean, manualIcon: boolean) {
  return {
    location: place.address || place.name,
    title: manualTitle ? undefined : place.name,
    category: manualIcon ? undefined : place.category,
  } as const;
}

function valid(place: Place) {
  return Boolean(place.name) && Number.isFinite(place.lat) && Number.isFinite(place.lng) && Math.abs(place.lat) <= 90 && Math.abs(place.lng) <= 180;
}

export function mapPhoton(data: { features: {
  geometry: { coordinates: number[] };
  properties: Record<string, string>;
}[] }): Place[] {
  return data.features.map<Place>(({ geometry, properties: p }) => {
    const [lng, lat] = geometry.coordinates;
    const street = [p.street, p.housenumber].filter(Boolean).join(' ');
    const name = p.name || street || p.city;
    const parts = [street, p.district, p.city, p.state, p.country];
    const address = [...new Set(parts.filter(part => part && part !== name))].join(', ');
    return { name, address, lat, lng, category: guessCategory(p.osm_key, p.osm_value) };
  }).filter(valid).slice(0, 5);
}

export function mapNominatim(rows: Record<string, string>[]): Place[] {
  return rows.map<Place>(row => ({
    name: row.name || row.display_name?.split(',')[0],
    address: row.display_name || '',
    lat: row.lat?.trim() ? Number(row.lat) : NaN,
    lng: row.lon?.trim() ? Number(row.lon) : NaN,
    category: guessCategory(row.category || row.class, row.type),
  })).filter(valid).slice(0, 8);
}

export function mapReverse(row: Record<string, string>): Place[] {
  return row?.display_name?.trim() ? mapNominatim([row]) : [];
}

const endpoints = {
  reverse: 'https://nominatim.openstreetmap.org/reverse?format=jsonv2',
  photon: 'https://photon.komoot.io/api/?limit=5',
  nominatim: 'https://nominatim.openstreetmap.org/search?format=jsonv2&limit=8',
};
export type Provider = keyof typeof endpoints;

export async function fetchPlaces(provider: Provider, query: string, signal: AbortSignal, request: typeof fetch) {
  const url = new URL(endpoints[provider]);
  if (provider === 'reverse') url.search += '&' + query;
  else url.searchParams.set('q', query);
  const response = await request(url, { signal, credentials: 'omit', referrerPolicy: 'origin' });
  if (!response.ok) throw new Error(`${provider} HTTP ${response.status}`);
  const data = await response.json();
  if (provider === 'reverse') return mapReverse(data);
  return provider === 'photon' ? mapPhoton(data) : mapNominatim(data);
}

