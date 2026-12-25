import { destinationNames, filterDestinations, type DestinationOption } from '../data/destinations.ts';
import { tr, type Key } from '../i18n/translate.ts';

const COUNTRY_KEYS = new Map<string, Key>([
  ['葡萄牙', 'place.country.PT'],
  ['日本', 'place.country.JP'],
  ['马来西亚', 'place.country.MY'],
  ['法国', 'place.country.FR'],
]);

const CITY_KEYS = new Map<string, Key>([
  ['里斯本', 'place.city.lisbon'],
  ['京都', 'place.city.kyoto'],
  ['槟城', 'place.city.penang'],
  ['巴黎', 'place.city.paris'],
]);

export function countryLabel(country: string): string {
  const key = COUNTRY_KEYS.get(country);
  return key ? tr(key) : country;
}

export function cityLabel(city: string): string {
  const key = CITY_KEYS.get(city);
  return key ? tr(key) : city;
}

export function destinationLabel(destination: string): string {
  const match = /^(\s*)([^·]*?)(\s*·\s*)(.*?)(\s*)$/.exec(destination);
  if (match) {
    const [, lead, country, sep, city, trail] = match;
    return `${lead}${countryLabel(country)}${sep}${cityLabel(city)}${trail}`;
  }
  const trimmed = destination.trim();
  const key = COUNTRY_KEYS.get(trimmed) ?? CITY_KEYS.get(trimmed);
  return key ? destination.replace(trimmed, () => tr(key)) : destination;
}

export function destinationBoxModel(
  value: string,
  query: string | undefined,
  options: DestinationOption[],
  format: (value: string) => string,
) {
  return {
    inputValue: query ?? value,
    rows: filterDestinations(options, query ?? '').map(option => {
      const [name, english] = destinationNames(option);
      return { option, name, label: format(name), english, selected: name === value };
    }),
  };
}
