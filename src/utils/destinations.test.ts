import assert from 'node:assert/strict';
import test from 'node:test';
import { COUNTRY_PRESETS, DESTINATION_PRESETS, getDestinationPreset } from '../data/destinations.ts';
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
  assert.equal(lookup('泰国 · 曼谷'), lookup('泰国'));
  assert.equal(lookup('泰国')?.lng, 101);
  assert.equal(lookup('马来西亚 · 吉隆坡'), lookup('马来西亚'));
});

test('only matching cities within the selected country use city zoom', () => {
  for (const p of DESTINATION_PRESETS) assert.equal(lookup(formatDestination(p)), p);
  assert.equal(lookup('Malaysia · PENANG'), lookup('槟城'));
  assert.equal(lookup('Malaysia, Penang'), lookup('槟城'));
  assert.equal(getTicketCountryMeta('马来西亚 · 槟城乔治市').airportCode, 'PEN');
  assert.equal(lookup('马来西亚 · 槟城乔治市'), lookup('槟城'));
  assert.equal(lookup('泰国 · 槟城'), lookup('泰国'));
  assert.equal(lookup('日本 · 大阪'), lookup('日本')); // Osaka and Kyoto share KIX.
});
