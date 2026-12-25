import assert from 'node:assert/strict';
import test from 'node:test';
import { getLocale, saveLocale } from '../i18n/locales.ts';
import { createTranslator, loadDictionary, setActiveTranslator } from '../i18n/translate.ts';
import { COUNTRY_PRESETS, filterDestinations, getCities, matchDestination } from '../data/destinations.ts';
import { cityLabel, countryLabel, destinationBoxModel, destinationLabel } from './destinationLabel.ts';
import { ticketModel, pastCompanions, resolveSavedTripTitle } from './ticket.ts';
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

test('destination search and exact matching ignore translated labels', t => {
  t.after(() => setActiveTranslator(createTranslator({})));
  setActiveTranslator(createTranslator({
    'place.country.JP': 'Jepun',
    'place.country.FR': 'Perancis',
    'place.city.kyoto': 'キョウト',
  }));

  assert.equal(countryLabel('日本'), 'Jepun');
  assert.equal(cityLabel('京都'), 'キョウト');

  assert.deepEqual(filterDestinations(COUNTRY_PRESETS, 'Jepun'), []);
  assert.equal(matchDestination(COUNTRY_PRESETS, 'Jepun'), undefined);
  assert.deepEqual(filterDestinations(COUNTRY_PRESETS, 'Perancis'), []);
  assert.equal(matchDestination(COUNTRY_PRESETS, 'Perancis'), undefined);

  const jpCities = getCities('日本');
  assert.deepEqual(filterDestinations(jpCities, 'キョウト'), []);
  assert.equal(matchDestination(jpCities, 'キョウト'), undefined);

  assert.equal(matchDestination(COUNTRY_PRESETS, '日本')?.country, '日本');
  assert.equal(matchDestination(COUNTRY_PRESETS, 'Japan')?.country, '日本');
  assert.equal(matchDestination(jpCities, '京都')?.city, '京都');
  assert.equal(matchDestination(jpCities, 'Kyoto')?.city, '京都');
});

test('saved fallback trip title uses displayed place labels while keeping zh-CN and typed titles', t => {
  t.after(() => setActiveTranslator(createTranslator({})));
  assert.equal(resolveSavedTripTitle('', { country: '日本', city: '京都' }), '京都之旅');
  assert.equal(resolveSavedTripTitle('  ', { country: '日本', city: ' ' }), '日本之旅');

  const translated = createTranslator({
    'place.country.JP': 'Japan',
    'place.city.kyoto': 'Kyoto',
    'ticket.defaultTitle': '{place} Trip',
  });
  setActiveTranslator(translated);

  assert.equal(resolveSavedTripTitle('', { country: '日本', city: '京都' }, translated), 'Kyoto Trip');
  assert.equal(resolveSavedTripTitle('   ', { country: '日本', city: '  ' }, translated), 'Japan Trip');
  assert.equal(resolveSavedTripTitle('  Autumn   Leaf  ', { country: '日本', city: '京都' }, translated), 'Autumn Leaf');
});

test('saved fallback trip title in English uses displayed Kyoto without altering stored destination', async t => {
  const prevLocale = getLocale();
  t.after(() => {
    saveLocale(prevLocale);
    setActiveTranslator(createTranslator({}));
  });
  saveLocale('en');
  const enTranslator = createTranslator(await loadDictionary('en'));
  setActiveTranslator(enTranslator);

  const destination = { country: '日本', city: '京都' };
  const title = resolveSavedTripTitle('', destination, enTranslator);
  assert.ok(title.includes('Kyoto'));
  assert.ok(!title.includes('京都'));
  assert.deepEqual(destination, { country: '日本', city: '京都' });
});

test('pastCompanions deduplicates by original stored place names rather than translated labels', t => {
  t.after(() => setActiveTranslator(createTranslator({})));
  setActiveTranslator(createTranslator({
    'place.country.FR': 'France',
    'place.city.kyoto': 'Kyoto',
    'ticket.fallbackCountry': 'Journey',
  }));

  const organizer = { id: 'a', name: 'A', role: 'organizer' as const, avatarBg: '#000', mockEmail: '' };
  const friend = { id: 'b', name: 'B', role: 'friend' as const, avatarBg: '#111', mockEmail: '' };
  const base: Trip = {
    id: 'base', title: 'T', destination: '日本 · 京都', startDate: '2025-01-01', endDate: '2025-01-04',
    daysCount: 4, status: 'active', countdownLabel: '', isHistory: false, departed: [],
    coverImage: '', albumUrl: '', albumLabel: '', inviteCode: '',
    members: [organizer, friend], items: [], costs: [], polls: [], memos: [],
  };
  const current = { id: 'cur', members: [organizer], departed: [] };

  // Distinct original places ('京都' vs 'Kyoto') whose translations coincide must not collapse.
  const distinctSameLabel = pastCompanions([
    { ...base, id: 't1', destination: '日本 · 京都', endDate: '2025-03-01' },
    { ...base, id: 't2', destination: '日本 · Kyoto', endDate: '2025-02-01' },
  ], current, organizer);
  assert.deepEqual(distinctSameLabel[0]?.tripLabels, ['Kyoto', 'Kyoto']);

  // Duplicate original place ('京都' twice) still deduplicates so a second original place is kept.
  const samePlaceDedup = pastCompanions([
    { ...base, id: 't1', destination: '日本 · 京都', endDate: '2025-03-01' },
    { ...base, id: 't2', destination: '日本 · 京都', endDate: '2025-02-01' },
    { ...base, id: 't3', destination: '法国', endDate: '2025-01-01' },
  ], current, organizer);
  assert.deepEqual(samePlaceDedup[0]?.tripLabels, ['Kyoto', 'France']);

  // Empty destination (fallback 'Journey') and literal 'Journey' stay distinct original places.
  const fallbackCollision = pastCompanions([
    { ...base, id: 't1', destination: '', endDate: '2025-03-01' },
    { ...base, id: 't2', destination: 'Journey', endDate: '2025-02-01' },
  ], current, organizer);
  assert.deepEqual(fallbackCollision[0]?.tripLabels, ['Journey', 'Journey']);
});

test('editable destination box keeps original stored input value while list rows use translated labels', t => {
  t.after(() => setActiveTranslator(createTranslator({})));
  const jpCities = getCities('日本');

  // zh-CN output is byte-identical.
  const zhCity = destinationBoxModel('京都', undefined, jpCities, cityLabel);
  assert.equal(zhCity.inputValue, '京都');
  assert.equal(zhCity.rows.find(row => row.name === '京都')?.label, '京都');

  setActiveTranslator(createTranslator({
    'place.country.JP': 'Japan',
    'place.city.kyoto': 'Kyoto',
  }));

  // City input displays original stored value, so appending edits '京都2' rather than 'Kyoto2'.
  const enCity = destinationBoxModel('京都', undefined, jpCities, cityLabel);
  assert.equal(enCity.inputValue, '京都');
  const kyotoRow = enCity.rows.find(row => row.name === '京都');
  assert.equal(kyotoRow?.label, 'Kyoto');
  assert.equal(kyotoRow?.selected, true);
  assert.equal(destinationBoxModel('京都', enCity.inputValue + '2', jpCities, cityLabel).inputValue, '京都2');

  // Country input likewise keeps original stored value while list rows show translated labels.
  const enCountry = destinationBoxModel('日本', undefined, COUNTRY_PRESETS, countryLabel);
  assert.equal(enCountry.inputValue, '日本');
  const japanRow = enCountry.rows.find(row => row.name === '日本');
  assert.equal(japanRow?.label, 'Japan');
  assert.equal(japanRow?.selected, true);
});
