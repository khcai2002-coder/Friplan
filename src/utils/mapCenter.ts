type Coordinates = Pick<GeolocationCoordinates, 'latitude' | 'longitude'>;

export function initialMapView(coords?: Coordinates | null): { center: [number, number]; zoom: number } {
  if (coords && Math.abs(coords.latitude) <= 90 && Math.abs(coords.longitude) <= 180) {
    return { center: [coords.longitude, coords.latitude], zoom: 12 };
  }
  return { center: [102, 4.2], zoom: 5.5 };
}
