export const CITY_CENTERS = {
  lisbon: { lat: 38.7138, lng: -9.1394 },
  kyoto: { lat: 35.0116, lng: 135.7681 },
  penang: { lat: 5.4163, lng: 100.3354 },
  paris: { lat: 48.8566, lng: 2.3522 },
};

export function mockCityCenter(destination: string) {
  if (/里斯本|lisbon|lisboa/i.test(destination)) return CITY_CENTERS.lisbon;
  if (/京都|kyoto/i.test(destination)) return CITY_CENTERS.kyoto;
  if (/槟城|penang/i.test(destination)) return CITY_CENTERS.penang;
  if (/巴黎|paris/i.test(destination)) return CITY_CENTERS.paris;
  if (/清迈|chiang mai/i.test(destination)) return { lat: 18.7883, lng: 98.9853 };
}

export function buildGoogleMapsSearchUrl(location: string, destination: string): string {
  const query = [location.trim(), destination.trim()].filter(Boolean).join(', ');
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}
