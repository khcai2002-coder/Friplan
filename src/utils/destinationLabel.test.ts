import assert from 'node:assert/strict';
import test from 'node:test';
import { createTranslator, setActiveTranslator } from '../i18n/translate.ts';
import { cityLabel, countryLabel, destinationLabel } from './destinationLabel.ts';
import { ticketModel, pastCompanions } from './ticket.ts';
import { formatBoardingPassDate, getTicketCountryMeta } from './tripTicketMeta.ts';
import type { Trip } from '../types/trip';

test('preset countries, cities, and combined destinations stay byte-identical in zh-CN', () => {
  const countries = ['葡萄牙', '日本', '马来西亚', '法国'];
  const cities = ['里斯本', '京都', '槟城', '巴黎'];
  for (const country of countries) {
    assert.equal(countryLabel(country), country);
    assert.equal(destinationLabel(country), country);
  }
  for (const city of cities) {
    assert.equal(cityLabel(city), city);
    assert.equal(destinationLabel(city), city);
  }
  const combined = ['葡萄牙 · 里斯本', '日本 · 京都', '马来西亚 · 槟城', '法国 · 巴黎'];
  for (const value of combined) {
    assert.equal(destinationLabel(value), value);
  }
});

test('unknown inputs and non-preset places return unchanged', () => {
  for (const unknown of ['', '泰国', '曼谷', '东京', 'Lisbon', '泰国 · 曼谷', 'toString', '__proto__']) {
    assert.equal(countryLabel(unknown), unknown);
    assert.equal(cityLabel(unknown), unknown);
    assert.equal(destinationLabel(unknown), unknown);
  }
});

test('preset labels translate when active translator switches while preserving non-preset parts', t => {
  t.after(() => setActiveTranslator(createTranslator({})));
  setActiveTranslator(createTranslator({
    'place.country.PT': 'Portugal',
    'place.country.JP': 'Japan',
    'place.country.MY': 'Malaysia',
    'place.country.FR': 'France',
    'place.city.lisbon': 'Lisbon',
    'place.city.kyoto': 'Kyoto',
    'place.city.penang': 'Penang',
    'place.city.paris': 'Paris',
    'ticket.defaultTitle': '{place} Trip',
    'ticket.fallbackCountry': 'Journey',
    'ticket.fallbackWish': 'Have a nice trip',
    'weekday.sat': 'Sat',
  }));

  assert.equal(countryLabel('葡萄牙'), 'Portugal');
  assert.equal(countryLabel('日本'), 'Japan');
  assert.equal(countryLabel('马来西亚'), 'Malaysia');
  assert.equal(countryLabel('法国'), 'France');
  assert.equal(cityLabel('里斯本'), 'Lisbon');
  assert.equal(cityLabel('京都'), 'Kyoto');
  assert.equal(cityLabel('槟城'), 'Penang');
  assert.equal(cityLabel('巴黎'), 'Paris');

  assert.equal(destinationLabel('葡萄牙 · 里斯本'), 'Portugal · Lisbon');
  assert.equal(destinationLabel('日本 · 京都'), 'Japan · Kyoto');
  assert.equal(destinationLabel('马来西亚 · 槟城'), 'Malaysia · Penang');
  assert.equal(destinationLabel('法国 · 巴黎'), 'France · Paris');
  assert.equal(destinationLabel('日本 · 东京'), 'Japan · 东京');
  assert.equal(destinationLabel('葡萄牙'), 'Portugal');
  assert.equal(destinationLabel('里斯本'), 'Lisbon');
  assert.equal(destinationLabel('泰国 · 曼谷'), '泰国 · 曼谷');

  assert.equal(formatBoardingPassDate('2027-01-02').weekdayYear, 'Sat · 2027');
  const emptyMeta = getTicketCountryMeta('');
  assert.equal(emptyMeta.country, 'Journey');
  assert.equal(emptyMeta.wishSignature, 'Have a nice trip');
  assert.equal(getTicketCountryMeta('加拿大').wishSignature, 'Have a nice trip');

  const organizer = { id: 'a', name: 'A', role: 'organizer' as const, avatarBg: '#000', mockEmail: '' };
  const friend = { id: 'b', name: 'B', role: 'friend' as const, avatarBg: '#111', mockEmail: '' };
  const trip: Trip = {
    id: 't1', title: ' ', destination: '日本 · 京都', startDate: '2099-03-30', endDate: '2099-04-02',
    daysCount: 4, status: 'active', countdownLabel: '', isHistory: false, departed: [],
    coverImage: '', albumUrl: '', albumLabel: '', inviteCode: '',
    members: [organizer, friend], items: [], costs: [], polls: [], memos: [],
  };
  const model = ticketModel(trip, 'a');
  assert.equal(model.country, 'Japan');
  assert.equal(model.city, 'Kyoto');
  assert.equal(model.title, 'Kyoto Trip');
  assert.equal(trip.destination, '日本 · 京都');

  const companions = pastCompanions([trip], { id: 't2', members: [organizer], departed: [] }, organizer);
  assert.deepEqual(companions[0]?.tripLabels, ['Kyoto']);
});
