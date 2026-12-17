import test from 'node:test';
import assert from 'node:assert/strict';
import {
  aggregateBudgetByCurrency,
  aggregateReceiptByCategory,
  applyPollVote,
  buildGoogleMapsDirectionsUrl,
  calculateTripDaysInclusive,
  canAddOrVote,
  canEditTimelineItem,
  canLockTrip,
  computeMapCameraFocus,
  extractPureShareData,
  extractTextSegments,
  formatPublicMemoProgress,
  getMajorityThreshold,
  getMapDisplayItems,
  getPublicMemoDoneMembers,
  getTimelineProgress,
  isMemoTickedByMember,
  isPublicMemoFullyDone,
  toggleMemoForMember,
} from './tripRules.ts';
import {
  isMobileKeyboardViewport,
  MAX_PLACE_SEARCH_RESULTS,
  searchPlaces,
} from './placeSearch.ts';
import {
  formatBoardingPassDate,
  formatTicketDateRange,
  generateBarcodeBars,
  getTicketCountryMeta,
} from './tripTicketMeta.ts';
import { PARCHMENT_MAPS, resolveParchmentMap } from '../data/mockTrips.ts';
import type { Trip } from '../types/trip';

const sampleTrip: Trip = {
  id: 'trip-test',
  title: '里斯本暖阳与电车之行',
  destination: '里斯本',
  startDate: '2027-01-02',
  endDate: '2027-01-05',
  daysCount: 4,
  countdownLabel: '还有 12 天出发',
  status: 'active',
  coverImage: '/cover.jpg',
  albumUrl: 'https://photos.example.com/private-album',
  albumLabel: '团队共享网盘相册',
  inviteCode: 'FRI-LISBON-88',
  members: [
    { id: 'u1', name: '阿木', role: 'organizer', avatarBg: '#C85A32', mockEmail: 'amu@friplan.demo' },
    { id: 'u2', name: '小林', role: 'friend', avatarBg: '#D98A3C', mockEmail: 'xiaolin@friplan.demo' },
    { id: 'u3', name: '晓婷', role: 'friend', avatarBg: '#5A7D66', mockEmail: 'xiaoting@friplan.demo' },
    { id: 'u4', name: '浩子', role: 'friend', avatarBg: '#7A6357', mockEmail: 'haozi@friplan.demo' },
  ],
  items: [
    {
      id: 'i1',
      day: 1,
      time: '09:30',
      title: '28路复古电车环线',
      location: 'Martim Moniz 起点站',
      description: '参考小红书攻略 https://www.xiaohongshu.com/explore/tram28 早上人少',
      costAmount: 18,
      currency: 'EUR',
      mapX: 30,
      mapY: 40,
      category: '交通',
      createdBy: '阿木',
    },
    {
      id: 'i2',
      day: 1,
      time: '12:00',
      title: '出发前机场快线',
      location: 'KLIA Ekspres',
      description: '提前买好往返票',
      costAmount: 110,
      currency: 'MYR',
      mapX: 55,
      mapY: 50,
      category: '交通',
      createdBy: '小林',
    },
  ],
  polls: [
    {
      id: 'p1',
      title: '贝伦蛋挞百年老店',
      day: 2,
      time: '10:00',
      location: 'Pastéis de Belém',
      description: '现烤肉桂蛋挞',
      costAmount: 24,
      currency: 'EUR',
      mapX: 22,
      mapY: 75,
      category: '餐饮',
      proposerId: 'u3',
      proposerName: '晓婷',
      remainingHours: 14,
      remainingMinutes: 20,
      yesVoterIds: ['u2', 'u3'],
      noVoterIds: [],
      status: 'active',
      comments: [],
    },
  ],
  memos: [
    { id: 'm1', text: '带欧标转换插头', scope: 'public', doneBy: ['u3'] },
    { id: 'm2', text: '仅自己可见：给家人买手信清单', scope: 'private', completed: false, ownerId: 'u1' },
  ],
};

test('extractTextSegments detects Xiaohongshu and Instagram URLs', () => {
  const segs = extractTextSegments(
    '必看攻略 https://www.xiaohongshu.com/explore/abc123 以及拍照灵感 https://www.instagram.com/p/lisbon/ 很棒'
  );
  const links = segs.filter((s) => s.type === 'link');
  assert.equal(links.length, 2);
  assert.equal(links[0].platform, '小红书攻略');
  assert.equal(links[1].platform, 'Instagram 灵感');
});

test('getMajorityThreshold requires strict majority (> 50%)', () => {
  assert.equal(getMajorityThreshold(4), 3);
  assert.equal(getMajorityThreshold(5), 3);
  assert.equal(getMajorityThreshold(3), 2);
  assert.equal(getMajorityThreshold(2), 2);
});

test('aggregateBudgetByCurrency groups costs by 3-letter currency code', () => {
  const groups = aggregateBudgetByCurrency(sampleTrip.items, 'all');
  assert.equal(groups.length, 2);
  const myr = groups.find((g) => g.currency === 'MYR');
  const eur = groups.find((g) => g.currency === 'EUR');
  assert.equal(myr?.total, 110);
  assert.equal(eur?.total, 18);
});

test('applyPollVote auto-adopts proposal on strict majority and updates timeline + budget', () => {
  // Currently 2/4 yes votes. u1 voting yes brings it to 3/4 (>= 3).
  const res = applyPollVote(sampleTrip, 'p1', 'u1', 'yes');
  assert.equal(res.autoAdopted, true);
  assert.equal(res.adoptedTitle, '贝伦蛋挞百年老店');
  assert.equal(res.trip.polls[0].status, 'adopted');
  assert.equal(res.trip.items.length, 3);
  assert.equal(res.trip.items[2].title, '贝伦蛋挞百年老店');

  const updatedBudget = aggregateBudgetByCurrency(res.trip.items, 'all');
  const eur = updatedBudget.find((g) => g.currency === 'EUR');
  assert.equal(eur?.total, 42); // 18 + 24
});

test('applyPollVote blocks voting when trip is locked', () => {
  const lockedTrip: Trip = { ...sampleTrip, status: 'locked' };
  const res = applyPollVote(lockedTrip, 'p1', 'u1', 'yes');
  assert.equal(res.autoAdopted, false);
  assert.equal(res.trip.items.length, 2);
  assert.equal(res.trip.polls[0].status, 'active');
});

test('extractPureShareData strips album links, memos, invite codes, and member emails', () => {
  const pure = extractPureShareData(sampleTrip);
  const serialized = JSON.stringify(pure);
  assert.equal(serialized.includes('private-album'), false);
  assert.equal(serialized.includes('amu@friplan.demo'), false);
  assert.equal(serialized.includes('给家人买手信清单'), false);
  assert.equal(serialized.includes('FRI-LISBON-88'), false);
  assert.equal(pure.items.length, 2);
  assert.equal(pure.budgetSummary.length, 2);
});

test('role and lock permissions behave strictly as specified', () => {
  assert.equal(canEditTimelineItem('organizer', 'active'), true);
  assert.equal(canEditTimelineItem('friend', 'active'), false);
  assert.equal(canEditTimelineItem('organizer', 'locked'), false);
  assert.equal(canAddOrVote('active'), true);
  assert.equal(canAddOrVote('locked'), false);
  assert.equal(canLockTrip('organizer', 'active'), true);
  assert.equal(canLockTrip('friend', 'active'), false);
  assert.equal(canLockTrip('organizer', 'locked'), false);
});

test('buildGoogleMapsDirectionsUrl generates valid directions link with waypoints', () => {
  const url = buildGoogleMapsDirectionsUrl(sampleTrip.items, '里斯本');
  assert.ok(url.startsWith('https://www.google.com/maps/dir/?'));
  assert.ok(url.includes('origin='));
  assert.ok(url.includes('destination='));
});

test('getTimelineProgress tracks visited stops and identifies the immediate next stop', () => {
  const items = sampleTrip.items.map((it, idx) => ({
    ...it,
    completed: idx === 0,
  }));
  const progress = getTimelineProgress(items);
  assert.equal(progress.completedCount, 1);
  assert.equal(progress.totalCount, 2);
  assert.equal(progress.progressPercent, 50);
  assert.equal(progress.nextStopId, 'i2');
  assert.equal(progress.nextStopTitle, '出发前机场快线');

  const allDone = getTimelineProgress(items.map((it) => ({ ...it, completed: true })));
  assert.equal(allDone.progressPercent, 100);
  assert.equal(allDone.nextStopId, null);
});

test('getTicketCountryMeta maps countries to native wish signatures and formats date ranges', () => {
  const pt = getTicketCountryMeta('葡萄牙 · 里斯本');
  assert.equal(pt.country, '葡萄牙');
  assert.equal(pt.wishSignature, 'Boa viagem!');

  const jp = getTicketCountryMeta('日本 · 京都');
  assert.equal(jp.country, '日本');
  assert.equal(jp.wishSignature, '良い旅を');

  const my = getTicketCountryMeta('马来西亚 · 槟城');
  assert.equal(my.country, '马来西亚');
  assert.equal(my.countryEn, 'MALAYSIA');
  assert.equal(my.countryCode, 'MY');
  assert.equal(my.wishSignature, 'Selamat bercuti!');

  assert.equal(
    formatTicketDateRange('2027-01-02', '2027-01-05'),
    '2027.01.02 – 2027.01.05'
  );

  const dep = formatBoardingPassDate('2027-01-02');
  assert.equal(dep.monthDay, '01/02');
  assert.equal(dep.weekdayYear, '周六 · 2027');
  assert.equal(dep.codeDigits, '0102');

  const bars = generateBarcodeBars('trip-lisbon-2027-01-02', 216);
  assert.ok(bars.length > 25);
  assert.ok(bars.every((b) => b.x >= 0 && b.x + b.width <= 216));
});

test('aggregateReceiptByCategory computes category rows, total, per-person estimate, and preserves multi-currency groups', () => {
  const receiptItems = [
    ...sampleTrip.items,
    {
      ...sampleTrip.items[0],
      id: 'i3',
      title: 'Ramiro 海鲜晚餐',
      category: '餐饮' as const,
      costAmount: 95,
      currency: 'EUR',
    },
  ];
  const receipt = aggregateReceiptByCategory(receiptItems, 4, 'EUR');
  assert.equal(receipt.currency, 'EUR');
  assert.equal(receipt.total, 113);
  assert.equal(receipt.perPerson, 28.25);
  assert.equal(receipt.availableCurrencies.length, 2);
  assert.equal(receipt.categories.length, 2);
  assert.ok(receipt.usagePercent > 0 && receipt.usagePercent <= 100);
});

test('getMapDisplayItems returns primary/first stop per day in all-days mode and full day stops in single-day mode', () => {
  const multiDayItems = [
    { ...sampleTrip.items[0], id: 'd1-a', day: 1, time: '09:00', isDayPrimary: false },
    { ...sampleTrip.items[0], id: 'd1-b', day: 1, time: '18:00', isDayPrimary: true },
    { ...sampleTrip.items[1], id: 'd2-a', day: 2, time: '10:00', isDayPrimary: false },
    { ...sampleTrip.items[1], id: 'd2-b', day: 2, time: '15:00', isDayPrimary: false },
  ];

  const allAnchors = getMapDisplayItems(multiDayItems, 'all');
  assert.deepEqual(
    allAnchors.map((i) => i.id),
    ['d1-b', 'd2-a']
  );

  const day1Only = getMapDisplayItems(multiDayItems, 1);
  assert.deepEqual(
    day1Only.map((i) => i.id),
    ['d1-a', 'd1-b']
  );
});

test('computeMapCameraFocus returns neutral camera for all-days and bounded zoom focus for a day cluster', () => {
  const allCam = computeMapCameraFocus([{ mapX: 25, mapY: 30 }], true);
  assert.equal(allCam.scale, 1);
  assert.equal(allCam.offsetXPercent, 0);

  const focusedCam = computeMapCameraFocus(
    [
      { mapX: 24, mapY: 28 },
      { mapX: 34, mapY: 36 },
    ],
    false
  );
  assert.ok(focusedCam.scale > 1.2 && focusedCam.scale <= 1.65);
  assert.ok(focusedCam.offsetXPercent > 0);
  assert.ok(focusedCam.offsetYPercent > 0);
});

test('calculateTripDaysInclusive computes inclusive trip duration safely', () => {
  assert.equal(calculateTripDaysInclusive('2027-04-12', '2027-04-18'), 7);
  assert.equal(calculateTripDaysInclusive('2027-06-12', '2027-06-12'), 1);
  assert.equal(calculateTripDaysInclusive('2027-06-18', '2027-06-12'), 1);
});

test('destination switching updates airportCode, cityEn, and watercolor parchment map', () => {
  const lisbon = getTicketCountryMeta('葡萄牙 · 里斯本');
  assert.equal(lisbon.cityEn, 'LISBON');
  assert.equal(lisbon.airportCode, 'LIS');
  assert.equal(resolveParchmentMap('葡萄牙 · 里斯本'), PARCHMENT_MAPS.lisbon);

  const kyoto = getTicketCountryMeta('日本 · 京都');
  assert.equal(kyoto.cityEn, 'KYOTO');
  assert.equal(kyoto.airportCode, 'KIX');
  assert.equal(
    resolveParchmentMap('日本 · 京都', PARCHMENT_MAPS.lisbon),
    PARCHMENT_MAPS.kyoto
  );

  const paris = getTicketCountryMeta('法国 · 巴黎');
  assert.equal(paris.cityEn, 'PARIS');
  assert.equal(paris.airportCode, 'CDG');
});

test('public memos track per-member doneBy ticks independently and require all members for full completion', () => {
  const baseMemo = {
    id: 'pub-check',
    text: '检查申根签证与护照',
    scope: 'public' as const,
    doneBy: [] as string[],
  };

  // 0 of 4 initially
  assert.equal(
    formatPublicMemoProgress(
      getPublicMemoDoneMembers(baseMemo, sampleTrip.members).length,
      sampleTrip.members.length
    ),
    '0/4 人完成'
  );
  assert.equal(isPublicMemoFullyDone(baseMemo, sampleTrip.members), false);

  // Member A (u1) ticks -> leaves Member B (u2) unticked
  const afterA = toggleMemoForMember(baseMemo, 'u1');
  assert.equal(isMemoTickedByMember(afterA, 'u1'), true);
  assert.equal(isMemoTickedByMember(afterA, 'u2'), false);
  assert.equal(isPublicMemoFullyDone(afterA, sampleTrip.members), false);

  // Member B (u2) ticks -> 2/4 人完成
  const afterAB = toggleMemoForMember(afterA, 'u2');
  const doneAB = getPublicMemoDoneMembers(afterAB, sampleTrip.members);
  assert.equal(doneAB.length, 2);
  assert.equal(
    formatPublicMemoProgress(doneAB.length, sampleTrip.members.length),
    '2/4 人完成'
  );
  assert.equal(isPublicMemoFullyDone(afterAB, sampleTrip.members), false);

  // Member A (u1) unticks -> removes ONLY u1's tick, u2 remains ticked
  const afterUntickA = toggleMemoForMember(afterAB, 'u1');
  assert.equal(isMemoTickedByMember(afterUntickA, 'u1'), false);
  assert.equal(isMemoTickedByMember(afterUntickA, 'u2'), true);
  assert.deepEqual(afterUntickA.doneBy, ['u2']);

  // All 4 members tick -> fully done
  const allTicked = sampleTrip.members.reduce(
    (m, member) => (isMemoTickedByMember(m, member.id) ? m : toggleMemoForMember(m, member.id)),
    afterAB
  );
  assert.equal(isPublicMemoFullyDone(allTicked, sampleTrip.members), true);
  assert.equal(
    formatPublicMemoProgress(
      getPublicMemoDoneMembers(allTicked, sampleTrip.members).length,
      sampleTrip.members.length
    ),
    '4/4 人完成'
  );

  // Private memo keeps single completed boolean
  const priv = sampleTrip.memos[1];
  const toggledPriv = toggleMemoForMember(priv, 'u1');
  assert.equal(toggledPriv.completed, true);
  assert.equal(isMemoTickedByMember(toggledPriv, 'u1'), true);
});

test('searchPlaces enforces 2-char minimum, empty returns none, and caps at 5 results', () => {
  // Empty and whitespace queries return none
  assert.deepEqual(searchPlaces(''), []);
  assert.deepEqual(searchPlaces('   '), []);

  // Single-character queries return none
  assert.deepEqual(searchPlaces('贝'), []);
  assert.deepEqual(searchPlaces('a'), []);
  assert.deepEqual(searchPlaces(' 贝 '), []);

  // 2+ character query returns matching places capped at 5
  const broadLisbon = searchPlaces('里斯');
  assert.equal(broadLisbon.length, MAX_PLACE_SEARCH_RESULTS);
  assert.ok(broadLisbon.length <= 5);
  assert.ok(broadLisbon.every((p) => p.name.length > 0 && p.area.length > 0));

  // Specific 2-char query returns expected Lisbon match
  const belem = searchPlaces('贝伦', '葡萄牙 · 里斯本');
  assert.ok(belem.length >= 1 && belem.length <= 5);
  assert.ok(belem.some((p) => p.name.includes('贝伦')));

  // Mobile keyboard viewport threshold (< 75% of innerHeight)
  assert.equal(isMobileKeyboardViewport(500, 844), true);
  assert.equal(isMobileKeyboardViewport(700, 844), false);
});


