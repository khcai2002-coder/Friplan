import assert from 'node:assert/strict';
import test from 'node:test';
import { CITIES } from '../data/cities.ts';
import {
  COUNTRY_PRESETS, DESTINATION_PRESETS, filterDestinations, getCities, getDestinationPreset,
} from '../data/destinations.ts';
import { formatDestination, getTicketCountryMeta, splitDestination } from './tripTicketMeta.ts';

const lookup = (text: string) => getDestinationPreset(splitDestination(text));

test('country alone has no separator or default city', () => {
  assert.equal(formatDestination({ country: ' 马来西亚 ', city: ' ' }), '马来西亚');
  assert.deepEqual(splitDestination('马来西亚'), { country: '马来西亚', city: '' });
});

test('a free-form place keeps internal spaces and punctuation', () => {
  const text = formatDestination({ country: '马来西亚', city: ' Kuala Lumpur · KLCC ' });
  assert.equal(text, '马来西亚 · Kuala Lumpur · KLCC');
  assert.equal(splitDestination(text).city, 'Kuala Lumpur · KLCC');
  assert.equal(getTicketCountryMeta('加拿大 · 巴黎').country, '加拿大');
});

test('every selectable country has its own valid overview', () => {
  for (const p of COUNTRY_PRESETS) {
    assert.equal(lookup(p.country), p);
    assert.ok(Math.abs(p.lat) <= 85 && Math.abs(p.lng) <= 180 && p.zoom >= 4 && p.zoom <= 6);
  }
  assert.equal(lookup('香港'), lookup('中国香港'));
  assert.equal(lookup('泰国 · 未收录的海滩'), lookup('泰国'));
  assert.equal(lookup('泰国')?.lng, 101);
  assert.equal(lookup('马来西亚 · Kuala Lumpur · KLCC'), lookup('马来西亚'));
});

test('every region has at least six distinct bilingual places with plausible centres', () => {
  assert.deepEqual(Object.keys(CITIES).sort(), COUNTRY_PRESETS.map(p => p.countryCode).sort());
  for (const region of COUNTRY_PRESETS) {
    const cities = getCities(region.country);
    assert.ok(cities.length >= 6, region.country);
    assert.equal(new Set(cities.map(p => p.city)).size, cities.length, region.country);
    assert.equal(new Set(cities.map(p => p.cityEn.toLowerCase())).size, cities.length, region.country);
    // Loose degree bounds scale with overview zoom. Allow for Chile's length,
    // Canada's width, western Russia and Hawaii.
    const span = region.zoom === 6 ? 4 : region.zoom === 5 ? 12 : 25;
    const width = ['RU', 'US'].includes(region.countryCode) ? 65 : region.countryCode === 'CA' ? 40 : span;
    for (const p of cities) {
      const label = region.country + ' · ' + p.city;
      assert.match(p.city, /\p{Script=Han}/u, label);
      assert.match(p.cityEn, /[a-z]/i, label);
      assert.ok(Math.abs(p.lat) <= 85 && Math.abs(p.lng) <= 180, label);
      assert.ok(Math.abs(p.lat - region.lat) <= span && Math.abs(p.lng - region.lng) <= width, label);
      assert.equal(p.zoom, 11, label);
      assert.equal(lookup(label), p);
      assert.equal(lookup(region.countryEn + ' · ' + p.cityEn), p);
    }
  }
});

test('type-ahead matches either language only within the supplied list', () => {
  assert.deepEqual(filterDestinations(COUNTRY_PRESETS, '  MalaY ').map(p => p.country), ['马来西亚']);
  assert.deepEqual(filterDestinations(COUNTRY_PRESETS, '泰').map(p => p.country), ['泰国']);
  assert.deepEqual(filterDestinations(COUNTRY_PRESETS, 'usa').map(p => p.country), ['美国']);
  const cities = getCities('马来西亚');
  assert.deepEqual(filterDestinations(cities, ''), cities);
  assert.deepEqual(filterDestinations(cities, 'luMP').map(p => p.city), ['吉隆坡']);
  assert.deepEqual(filterDestinations(cities, '新山').map(p => p.cityEn), ['Johor Bahru']);
  assert.deepEqual(filterDestinations(cities, 'Bangkok'), []);
  assert.deepEqual(getCities(''), []);
});

test('only matching cities within the selected country use city zoom', () => {
  for (const p of DESTINATION_PRESETS) assert.equal(lookup(formatDestination(p)), p);
  assert.equal(lookup('Malaysia · PENANG'), lookup('槟城'));
  assert.equal(lookup('Malaysia, Penang'), lookup('槟城'));
  assert.equal(getTicketCountryMeta('马来西亚 · 槟城乔治市').airportCode, 'PEN');
  assert.equal(lookup('马来西亚 · 槟城乔治市'), lookup('槟城'));
  assert.equal(lookup('泰国 · 槟城'), lookup('泰国'));
  assert.equal(lookup('泰国 · 曼谷')?.lat, 13.756);
  assert.equal(lookup('马来西亚 · 吉隆坡')?.lng, 101.687);
  assert.equal(lookup('Malaysia · kUaLa LuMpUr'), lookup('马来西亚 · 吉隆坡'));
  assert.equal(lookup('马来西亚 · Kuala'), lookup('马来西亚'));
  assert.equal(lookup('日本 · 大阪')?.lat, 34.694); // Osaka and Kyoto share KIX.
  assert.notEqual(lookup('日本 · 大阪'), lookup('日本 · 京都'));
});
