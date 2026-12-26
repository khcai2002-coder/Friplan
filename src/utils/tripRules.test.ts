import { buildPublicShare } from './publicShare.ts';
import { orderedMemoRows, pendingTodos } from './todos.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  aggregateBudgetByCurrency,
  aggregateReceiptByCategory,
  applyPollVote,
  buildGoogleMapsDirectionsUrl,
  calculateTripDaysInclusive,
  canAddOrVote, canDeleteMemo, canTickMemo, removeDemoMember, stopAdderLabel,
  canEditStop,
  canEditTimelineItem,
  canLockTrip,
  computeMapCameraFocus,
  extractTextSegments,
  formatPublicMemoProgress,
  getMajorityThreshold,
  getMapDisplayItems,
  getDeskPolls,
  countMyOpenTasks,
  myOpenTaskRows,
  taskBadgeText,
  getPlannerDays,
  getPublicMemoDoneMembers,
  getTimelineProgress,
  dayPrimaryChanges,
  dayPrimary,
  plannerRows,
  nextCompletion,
  getReceiptPage,
  receiptPages,
  receiptLabel,
  isMemoTickedByMember,
  isPublicMemoFullyDone,
  toggleMemoForMember,
} from './tripRules.ts';
import { isMobileKeyboardViewport, shouldHideDeskCards } from './placeSearch.ts';
import {
  formatBoardingPassDate,
  formatTicketDateRange,
  generateBarcodeBars,
  getTicketCountryMeta,
} from './tripTicketMeta.ts';
import type { Trip } from '../types/trip';

const sampleTrip: Trip = {
  id: 'trip-test',
  title: '里斯本暖阳与电车之行',
  destination: '里斯本',
  startDate: '2027-01-02',
  endDate: '2027-01-05',
  daysCount: 4,
  countdownLabel: '还有 12 天出发',
  isHistory: false, departed: [],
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
      lat: 38.7153,
      lng: -9.1366,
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
      lat: 3.1343,
      lng: 101.6865,
      category: '交通',
      createdBy: '小林',
    },
  ],
  costs: [],
  polls: [
    {
      id: 'p1',
      createdAt: 0,
      memberCount: 4,
      votes: { u2: { choice: 'yes', votedAt: 0 }, u3: { choice: 'yes', votedAt: 0 } },
      title: '贝伦蛋挞百年老店',
      day: 2,
      time: '10:00',
      location: 'Pastéis de Belém',
      description: '现烤肉桂蛋挞',
      costName: 'Pastries',
      costAmount: 24,
      currency: 'EUR',
      lat: 38.6975,
      lng: -9.2032,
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

test('notes keep punctuation, line breaks and balanced URL paths in order', () => {
  const note = '订位（HTTPS://example.org/a?q=1&b=2#top），\n(see http://example.com/wiki/Foo_(bar)). 再看 https://example.net! ';
  const parts = extractTextSegments(note);
  assert.equal(parts.map(p => p.text).join(''), note);
  assert.deepEqual(parts.filter(p => p.type === 'link').map(p => p.url),
    ['HTTPS://example.org/a?q=1&b=2#top', 'http://example.com/wiki/Foo_(bar)', 'https://example.net']);
});

test('non-web schemes and malformed URLs stay plain text', () => {
  const text = 'javascript:alert(1) data:text/html,<b> ftp://example.com https://?';
  assert.deepEqual(extractTextSegments(text), [{ type: 'text', text }]);
  assert.deepEqual(extractTextSegments(''), []);
});

test('getMajorityThreshold requires strict majority (> 50%)', () => {
  assert.equal(getMajorityThreshold(4), 3);
  assert.equal(getMajorityThreshold(5), 3);
  assert.equal(getMajorityThreshold(3), 2);
  assert.equal(getMajorityThreshold(2), 2);
});

test('receipt lines use the cost name or fall back to the stop title', () => {
  const title = '山顶';
  assert.equal(receiptLabel({ title, costName: '缆车票' }), '缆车票');
  for (const costName of [undefined, '', '   ']) {
    assert.equal(receiptLabel({ title, costName }), title);
  }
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
  const res = applyPollVote(sampleTrip, 'p1', 'u1', 'yes', 1000);
  assert.equal(res.autoAdopted, true);
  assert.equal(res.adoptedTitle, '贝伦蛋挞百年老店');
  assert.equal(res.trip.polls[0].status, 'adopted');
  assert.equal(res.trip.items.length, 3);
  assert.equal(res.trip.items[2].costName, 'Pastries');
  assert.equal(res.trip.items[2].title, '贝伦蛋挞百年老店');

  const updatedBudget = aggregateBudgetByCurrency(res.trip.items, 'all');
  const eur = updatedBudget.find((g) => g.currency === 'EUR');
  assert.equal(eur?.total, 42); // 18 + 24
});

test('changing a vote replaces it while active and stops once rejected', () => {
  const changed = applyPollVote(sampleTrip, 'p1', 'u2', 'no', 1000).trip;
  assert.deepEqual(changed.polls[0].yesVoterIds, ['u3']);
  assert.deepEqual(changed.polls[0].votes.u2, { choice: 'no', votedAt: 1000 });
  assert.equal(changed.polls[0].status, 'active');
  const rejected = applyPollVote(changed, 'p1', 'u1', 'no', 2000).trip;
  assert.equal(rejected.polls[0].status, 'rejected');
  assert.equal(applyPollVote(rejected, 'p1', 'u2', 'yes', 3000).trip, rejected);
});

test('new members do not raise the threshold and adoption prevents further changes', () => {
  const members = [...sampleTrip.members, ...['u5', 'u6'].map(id => ({ ...sampleTrip.members[0], id }))];
  const adopted = applyPollVote({ ...sampleTrip, members }, 'p1', 'u1', 'yes', 1000).trip;
  assert.equal(adopted.polls[0].status, 'adopted');
  assert.equal(applyPollVote(adopted, 'p1', 'u1', 'no', 2000).trip, adopted);
});

test('a stale active view cannot accept a vote at the deadline', () => {
  assert.equal(applyPollVote(sampleTrip, 'p1', 'u1', 'yes', 86400000).trip, sampleTrip);
});

test('applyPollVote blocks voting when trip is locked', () => {
  const lockedTrip: Trip = { ...sampleTrip, status: 'locked' };
  const res = applyPollVote(lockedTrip, 'p1', 'u1', 'yes', 1000);
  assert.equal(res.autoAdopted, false);
  assert.equal(res.trip.items.length, 2);
  assert.equal(res.trip.polls[0].status, 'active');
});

test('public shares omit standalone and stop costs', () => {
  const costs = [{ id: 'c', addedBy: 'u1', name: 'Pass', currency: 'JPY', amountMinor: 500, day: 0 }];
  const share = buildPublicShare({ ...sampleTrip, costs });
  assert.equal('costs' in share, false);
  for (const item of share.items) {
    for (const key of ['costName', 'costAmount', 'currency', 'amountMinor']) assert.equal(key in item, false);
  }
});

test('buildPublicShare strips album links, memos, invite codes, and member emails', () => {
  const pure = buildPublicShare(sampleTrip);
  const serialized = JSON.stringify(pure);
  assert.equal(serialized.includes('private-album'), false);
  assert.equal(serialized.includes('amu@friplan.demo'), false);
  assert.equal(serialized.includes('给家人买手信清单'), false);
  assert.equal(serialized.includes('FRI-LISBON-88'), false);
  assert.equal(pure.items.length, 2);
  assert.equal('budgetSummary' in pure, false);
});

test('trip permissions depend on role and lock status', () => {
  assert.equal(canEditTimelineItem('organizer', 'active'), true);
  assert.equal(canEditTimelineItem('friend', 'active'), false);
  assert.equal(canEditTimelineItem('organizer', 'locked'), false);
  assert.equal(canAddOrVote('active'), true);
  assert.equal(canAddOrVote('locked'), false);
  assert.equal(canLockTrip('organizer', 'active'), true);
  assert.equal(canLockTrip('friend', 'active'), false);
  assert.equal(canLockTrip('organizer', 'locked'), false);
});

test('only the adder can edit or delete a stop, even when the viewer is the organizer', () => {
  const [organizer, friend] = sampleTrip.members;
  assert.equal(canEditStop('active', friend.id, organizer.id), false);
  assert.equal(canEditStop('active', organizer.id, friend.id), false);
  assert.equal(canEditStop('active', friend.id, friend.id), true);
  assert.equal(canEditStop('active', organizer.id, organizer.id), true);
  assert.equal(canEditStop('active', undefined, organizer.id), false);
  assert.equal(canEditStop('active', '', ''), false);
  for (const { id } of sampleTrip.members) {
    assert.equal(canEditStop('locked', friend.id, id), false);
    assert.equal(canEditStop('locked', organizer.id, id), false);
  }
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

test('aggregateReceiptByCategory computes category rows, total, and preserves multi-currency groups', () => {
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
  assert.equal('perPerson' in receipt, false);
  assert.equal(receipt.availableCurrencies.length, 2);
  assert.equal(receipt.categories.length, 2);
  assert.ok(receipt.usagePercent > 0 && receipt.usagePercent <= 100);
});

test('cancelled stops leave the planner, routes, pins, primary, money, progress and tasks', () => {
  const stop = sampleTrip.items[1];
  const cancelled = { ...sampleTrip.items[0], cancelled: true, isDayPrimary: true, confirmed: false };
  const items = [cancelled, stop];
  const trip = { ...sampleTrip, items };
  assert.deepEqual(getPlannerDays(items, 1), [[stop]]);
  for (const page of ['all', 1] as const) {
    assert.deepEqual(getMapDisplayItems(items, page), [stop]);
    assert.deepEqual(getReceiptPage(items, page, 2), getReceiptPage([stop], page, 2));
  }
  assert.equal(dayPrimaryChanges(trip, cancelled, 'u1'), null);
  assert.deepEqual(dayPrimaryChanges(trip, stop, 'u1'), [{ id: stop.id, isDayPrimary: true }]);
  assert.equal(buildGoogleMapsDirectionsUrl(items, 'City'), buildGoogleMapsDirectionsUrl([stop], 'City'));
  assert.deepEqual(buildPublicShare(trip), buildPublicShare({ ...trip, items: [stop] }));
  assert.deepEqual(getTimelineProgress(items), getTimelineProgress([stop]));
  assert.equal(nextCompletion(trip, cancelled.id), null);
  const todos = pendingTodos(items);
  assert.deepEqual(todos, []);
  assert.equal(countMyOpenTasks(trip, 'u1', [{ ...trip.polls[0], status: 'adopted' }], todos), 0);
});

test('planner shows moved and renamed stops alongside the map primary after reload', () => {
  const primary = { ...sampleTrip.items[0], day: 2, time: '10:00', isDayPrimary: true };
  const stop = { ...primary, id: 'other', day: 1, time: '12:00', title: 'Old', isDayPrimary: false };
  assert.deepEqual(getPlannerDays([primary, stop], 2), [[stop], [primary]]);
  const edited = { ...stop, day: 2, time: '09:00', title: 'New' };
  const items = JSON.parse(JSON.stringify([primary, edited]));
  assert.deepEqual(getMapDisplayItems(items, 'all'), [primary]);
  assert.deepEqual(getPlannerDays(items, 2), [[], [edited, primary]]);
  assert.deepEqual(getPlannerDays(items, 2)[1], getMapDisplayItems(items, 2));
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

test('planner interleaves active polls, even after voting, without using them as default pins', () => {
  const poll = { ...sampleTrip.polls[0], day: 1, time: '08:00' };
  const cancelled = { ...sampleTrip.items[0], id: 'cancelled', time: '07:00', cancelled: true, isDayPrimary: true };
  const adopted = { ...sampleTrip.items[1], fromPollId: 'adopted' };
  const pending = { ...sampleTrip.items[0], confirmed: false };
  const trip = {
    items: [adopted, pending, cancelled],
    polls: [poll, { ...poll, id: 'adopted', status: 'adopted' as const }, { ...poll, id: 'later', day: 2 }],
  };
  const rows = plannerRows(trip, 1);
  assert.deepEqual(rows, [poll, pending, adopted]);
  assert.equal(dayPrimary(rows), pending);
  assert.equal(dayPrimary(plannerRows(trip, 2)), undefined);
  assert.deepEqual(plannerRows(trip, 3), []);
});

test('changing a pin clears all old flags for the day and the notebook agrees with the overview', () => {
  const old = sampleTrip.items.map(item => ({ ...item, isDayPrimary: true }));
  const target = { ...old[0], id: 'new', time: '15:00', isDayPrimary: false };
  const other = { ...old[0], id: 'other', day: 2 };
  const trip = { ...sampleTrip, items: [other, target, ...old] };
  assert.equal(dayPrimary(plannerRows(trip, 1)), old[0]);
  const changes = dayPrimaryChanges(trip, target, 'u1')!;
  assert.equal(changes.length, 3);
  const items = trip.items.map(item => ({ ...item, ...changes.find(c => c.id === item.id) }));
  assert.deepEqual(items.filter(item => item.isDayPrimary).map(item => item.id), ['other', 'new']);
  assert.equal(dayPrimary(plannerRows({ ...trip, items }, 1)), getMapDisplayItems(items, 'all')[0]);
});

test('computeMapCameraFocus bounds a single point or a cluster in longitude, latitude order', () => {
  assert.equal(computeMapCameraFocus([]), null);
  assert.deepEqual(computeMapCameraFocus([sampleTrip.items[0]]), [
    [-9.1366, 38.7153], [-9.1366, 38.7153],
  ]);
  assert.deepEqual(computeMapCameraFocus(sampleTrip.items), [
    [-9.1366, 3.1343], [101.6865, 38.7153],
  ]);
});

test('calculateTripDaysInclusive computes inclusive trip duration safely', () => {
  assert.equal(calculateTripDaysInclusive('2027-04-12', '2027-04-18'), 7);
  assert.equal(calculateTripDaysInclusive('2027-06-12', '2027-06-12'), 1);
  assert.equal(calculateTripDaysInclusive('2027-06-18', '2027-06-12'), 1);
});

test('destination switching updates airportCode and cityEn', () => {
  const lisbon = getTicketCountryMeta('葡萄牙 · 里斯本');
  assert.equal(lisbon.cityEn, 'LISBON');
  assert.equal(lisbon.airportCode, 'LIS');

  const kyoto = getTicketCountryMeta('日本 · 京都');
  assert.equal(kyoto.cityEn, 'KYOTO');
  assert.equal(kyoto.airportCode, 'KIX');

  const paris = getTicketCountryMeta('法国 · 巴黎');
  assert.equal(paris.cityEn, 'PARIS');
  assert.equal(paris.airportCode, 'CDG');
});

test('ticket region is optional and keeps city-only destinations', () => {
  assert.equal(getTicketCountryMeta('马来西亚').city, '');
  assert.equal(getTicketCountryMeta('马来西亚 · 槟城').city, '槟城');
  assert.equal(getTicketCountryMeta('槟城').city, '槟城');
  assert.equal(getTicketCountryMeta('Malaysia · Penang').city, 'Penang');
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

test('place search rejects short suggestions and blank submissions and caps Photon results at five', async () => {
  const { createSearchClient } = await import('../search/client.ts');
  const { mapPhoton } = await import('../search/providers.ts');
  const client = createSearchClient({ enabled: true, typing: true }, {
    allow: () => assert.fail('short query reached provider'),
  });
  for (const query of ['', '   ', '贝', 'a', ' 贝 ', 'ab']) {
    client.suggest(query, results => assert.deepEqual(results, []));
  }
  for (const query of ['', '   ']) {
    client.submit(query, results => assert.deepEqual(results, []));
  }
  const features = Array.from({ length: 6 }, (_, i) => ({
    properties: { name: '贝伦' + i, city: '里斯本' }, geometry: { coordinates: [-9, 38] },
  }));
  const matches = mapPhoton({ features });
  assert.equal(matches.length, 5);
  assert.ok(matches.every(p => p.name.includes('贝伦') && p.address === '里斯本'));
});

test('mobile keyboard viewport threshold', () => {
  // Mobile keyboard viewport threshold (< 75% of innerHeight)
  assert.equal(isMobileKeyboardViewport(500, 844), true);
  assert.equal(isMobileKeyboardViewport(700, 844), false);
});

test('shouldHideDeskCards never hides corner cards without a focused text field', () => {
  // Stuck viewport after popup/keyboard close: short viewport, nothing focused -> NOT hidden
  assert.equal(
    shouldHideDeskCards({ inputFocused: false, viewportHeight: 500, innerHeight: 900 }),
    false
  );
  // Typing: focused text field hides cards regardless of viewport height
  assert.equal(
    shouldHideDeskCards({ inputFocused: true, viewportHeight: 900, innerHeight: 900 }),
    true
  );
  assert.equal(
    shouldHideDeskCards({ inputFocused: true, viewportHeight: 500, innerHeight: 900 }),
    true
  );
  // Idle full viewport: not hidden
  assert.equal(
    shouldHideDeskCards({ inputFocused: false, viewportHeight: 900, innerHeight: 900 }),
    false
  );
  // Zero or negative dimensions never hide without focus
  for (const [viewportHeight, innerHeight] of [
    [0, 900],
    [-100, 900],
    [500, 0],
    [500, -900],
    [0, 0],
    [-10, -10],
  ]) {
    assert.equal(
      shouldHideDeskCards({ inputFocused: false, viewportHeight, innerHeight }),
      false
    );
  }
});



test('next stop follows day and time through out-of-order stamps and locking', () => {
  const stop = (id: string, day: number, time: string) =>
    ({ ...sampleTrip.items[0], id, day, time, completed: false });
  const items = [stop('c', 2, '07:00'), stop('b', 1, '12:00'), stop('a', 1, '09:00')];
  function check(count: number, next: string | null) {
    const progress = getTimelineProgress(items);
    assert.equal(progress.totalCount, 3);
    assert.equal(progress.completedCount, count);
    assert.equal(progress.nextStopId, next);
  }
  check(0, 'a');
  items[2].completed = true;
  check(1, 'b');
  items[0].completed = true;
  check(2, 'b');
  assert.equal(nextCompletion({ status: 'locked', items }, 'b'), null);
  check(2, 'b');
  assert.equal(nextCompletion({ status: 'active', items }, 'a')?.nextDone, false);
  items[1].completed = nextCompletion({ status: 'active', items }, 'b')?.nextDone ?? false;
  check(3, null);
});

test('unmarked stops use the first time per day and route through day pins in order', () => {
  const base = { ...sampleTrip.items[0], location: '', isDayPrimary: undefined };
  const items = [
    { ...base, id: 'd', day: 2, time: '08:00', lat: 40, lng: 30 },
    { ...base, id: 'c', day: 1, time: '18:00', lat: 3, lng: 4 },
    { ...base, id: 'a', day: 1, time: '9:00', lat: 0, lng: -2 },
    { ...base, id: 'b', day: 1, time: '12:30', lat: 1, lng: 5 },
  ];
  const anchors = getMapDisplayItems(items, 'all');
  assert.deepEqual(anchors.map(item => item.id), ['a', 'd']);
  assert.deepEqual(computeMapCameraFocus(anchors), [[-2, 0], [30, 40]]);
  const day = getMapDisplayItems(items, 1);
  assert.deepEqual(day.map(item => item.id), ['a', 'b', 'c']);
  const route = new URL(buildGoogleMapsDirectionsUrl(day.reverse(), 'City')).searchParams;
  assert.equal(route.get('origin'), '0,-2');
  assert.equal(route.get('waypoints'), '1,5');
  assert.equal(route.get('destination'), '3,4');
  const query = (n: number) => new URL(buildGoogleMapsDirectionsUrl(getMapDisplayItems(items, n), 'New City')).searchParams.get('query');
  assert.equal(query(2), '40,30');
  assert.equal(query(3), 'New City');
});

test('receipt pages start with all and include every available day', () => {
  assert.deepEqual(receiptPages([]), ['all', 0]);
  assert.deepEqual(receiptPages([1, 2, 3]), ['all', 0, 1, 2, 3]);
});

test('receipt pages show paid stops in order and keep empty days empty', () => {
  const stop = sampleTrip.items[0];
  const later = { ...stop, day: 2, currency: 'JPY', costAmount: 2000 };
  const first = { ...stop, day: 1, currency: 'EUR', costAmount: 12.5 };
  const items = [later, { ...first, costAmount: 0, currency: 'USD' }, first];
  const all = getReceiptPage(items, 'all', 2);
  assert.deepEqual(all.rows.map(row => row.source), [first, later]);
  assert.equal(all.totals.length, 2);
  assert.deepEqual(getReceiptPage(items, 1, 2), {
    rows: [{ source: first, name: receiptLabel(first), currency: 'EUR', amountMinor: 1250 }],
    totals: [{ currency: 'EUR', amountMinor: 1250 }],
  });
  assert.deepEqual(getReceiptPage(items, 3, 2), { rows: [], totals: [] });
});

test('receipt totals sum each currency in minor units', () => {
  const stop = sampleTrip.items[0];
  const { totals } = getReceiptPage([
    { ...stop, currency: ' eur ', costAmount: 0.01 },
    { ...stop, currency: 'EUR', costAmount: 0.01 },
    { ...stop, currency: 'JPY', costAmount: 2000 },
  ], 'all', 4);
  assert.deepEqual(totals.find(row => row.currency === 'EUR'),
    { currency: 'EUR', amountMinor: 2 });
  assert.deepEqual(totals.find(row => row.currency === 'JPY'),
    { currency: 'JPY', amountMinor: 2000 });
});

test('the notebook lists just the shown day, including free stops and empty days', () => {
  const free = { ...sampleTrip.items[0], id: 'free', day: 2, costAmount: 0 };
  const trip = { items: [free, ...sampleTrip.items], polls: [] };
  assert.deepEqual(plannerRows(trip, 1), sampleTrip.items);
  assert.deepEqual(plannerRows(trip, 2), [free]);
  assert.deepEqual(plannerRows(trip, 3), []);
});

test('desk receipt recalculates each currency for the selected day', () => {
  const later = { ...sampleTrip.items[0], id: 'later', day: 2, costAmount: 1.01 };
  const items = [...sampleTrip.items, later];
  assert.deepEqual(getReceiptPage(items, 2, 2), {
    rows: [{ source: later, name: receiptLabel(later), currency: 'EUR', amountMinor: 101 }], totals: [{ currency: 'EUR', amountMinor: 101 }],
  });
  assert.deepEqual(getReceiptPage(items, 'all', 2).totals, [
    { currency: 'MYR', amountMinor: 11000 },
    { currency: 'EUR', amountMinor: 1901 },
  ]);
});

test('mixed receipt includes pre-trip costs only on all and pre-trip pages and restores extended days', () => {
  const stop = { ...sampleTrip.items[0], day: 1, costAmount: 1000, currency: 'JPY' };
  const items = [stop, { ...stop, costAmount: 12.5, currency: 'MYR' }, { ...stop, shelved: true }, { ...stop, day: 3 }];
  const cost = { id: 'c', addedBy: 'u1', name: 'Pass', currency: 'JPY', amountMinor: 500, day: 1 };
  const before = { ...cost, id: 'before', day: 0 };
  const later = { ...cost, id: 'later', day: 2 };
  const costs = [cost, { ...cost, id: 'm', currency: 'MYR', amountMinor: 725 }, before, later];
  const page = (day: number | 'all', days = 1) => getReceiptPage(items, day, days, costs);
  assert.deepEqual(page(1).totals, [{ currency: 'MYR', amountMinor: 1975 }, { currency: 'JPY', amountMinor: 1500 }]);
  assert.deepEqual(page(0).rows.map(r => r.source), [before]);
  assert.deepEqual(page('all').rows.map(r => r.source), [before, items[0], items[1], cost, costs[1]]);
  assert.equal(page('all').totals.find(t => t.currency === 'JPY')?.amountMinor, 2000);
  assert.deepEqual(page(2).rows, []);
  assert.deepEqual(page(2, 2).rows.map(r => r.source), [later]);
});

test('demo creator starts with one yes and can replace it with no while active', () => {
  const poll = { ...sampleTrip.polls[0], votes: {}, yesVoterIds: [], memberCount: 2 };
  const creator = poll.proposerId;
  const started = applyPollVote({ ...sampleTrip, polls: [poll] }, poll.id, creator, 'yes', poll.createdAt).trip;
  assert.deepEqual(started.polls[0].yesVoterIds, [creator]);
  assert.equal(started.polls[0].status, 'active');
  assert.deepEqual(getDeskPolls(started.polls, 'all', creator), []);
  const changed = applyPollVote(started, poll.id, creator, 'no', poll.createdAt + 1).trip;
  assert.deepEqual(changed.polls[0].yesVoterIds, []);
  assert.deepEqual(changed.polls[0].noVoterIds, [creator]);
  assert.equal(changed.polls[0].status, 'rejected');
});

test('pending poll filter includes all open polls in scope including own proposals unless already voted', () => {
  const poll = sampleTrip.polls[0];
  const other = { ...poll, id: 'other', day: 1 };
  const mine = { ...poll, id: 'mine', proposerId: 'u1' };
  const polls = [
    poll, other, mine,
    { ...poll, id: 'yes', yesVoterIds: ['u1'] }, { ...poll, id: 'no', noVoterIds: ['u1'] },
    { ...poll, id: 'closed', status: 'rejected' as const },
  ];
  assert.deepEqual(getDeskPolls(polls, 'all', 'u1'), [poll, other, mine]);
  assert.deepEqual(getDeskPolls(polls, 2, 'u1'), [poll, mine]);
  assert.deepEqual(getDeskPolls([poll, other], 'all', 'u2'), []);
  assert.equal(getDeskPolls(polls, 'all', 'u4').length, 5);
});

test('any active member can switch the day pin across adders, leaving other days alone', () => {
  const old = { ...sampleTrip.items[0], id: 'old', addedBy: 'u1', isDayPrimary: true };
  const target = { ...old, id: 'new', addedBy: 'u2', isDayPrimary: false };
  const other = { ...old, id: 'other', day: 2 };
  const trip = { ...sampleTrip, items: [old, target, other] };
  const changes = [{ id: 'old', isDayPrimary: false }, { id: 'new', isDayPrimary: true }];
  for (const { id: uid } of trip.members) {
    assert.deepEqual(dayPrimaryChanges(trip, target, uid), changes);
    assert.equal(dayPrimaryChanges({ ...trip, status: 'locked' }, target, uid), null);
  }
  assert.equal(dayPrimaryChanges(trip, target, 'outsider'), null);
  assert.equal(dayPrimaryChanges(trip, { ...target, confirmed: false }, 'u3'), null);
  assert.equal(dayPrimaryChanges(trip, { ...target, fromPollId: 'poll' }, 'u3'), null);
  assert.deepEqual(dayPrimaryChanges({ ...trip, items: [target, other] }, target, 'u3'), [changes[1]]);
});

test('memo badge counts unvoted active polls across days and excludes either vote', () => {
  const poll = sampleTrip.polls[0];
  for (const vote of [{ yesVoterIds: ['u1'] }, { noVoterIds: ['u1'] }]) {
    const polls = [poll, { ...poll, id: 'second', day: 1, ...vote }];
    assert.equal(countMyOpenTasks(sampleTrip, 'u1', polls, []), 1);
  }
});

test('memo badge adds only my unticked public tasks, including all-member tasks', () => {
  const all = { ...sampleTrip.memos[0], ownerMode: 'all' as const };
  const mine = { ...all, ownerMode: 'some' as const, ownerIds: ['u1', 'u2'] };
  const count = (memo: Trip['memos'][number]) => countMyOpenTasks(sampleTrip, 'u1', [], [memo]);
  assert.equal(count(mine), 1);
  assert.equal(count({ ...mine, ownerIds: ['u2'] }), 0);
  assert.equal(count(all), 1);
  assert.equal(count({ ...mine, doneBy: ['u1'] }), 0);
  assert.equal(count({ ...mine, derived: true }), 0);
});

test('the desk includes only my unticked private notes and counts both sides with unvoted polls', () => {
  const [shared, mine] = sampleTrip.memos;
  const other = { ...mine, id: 'other', ownerId: 'u2', createdBy: 'u2' };
  const done = { ...mine, id: 'done', completed: true };
  const count = (memo: Trip['memos'][number]) => countMyOpenTasks(sampleTrip, 'u1', [], [memo]);
  assert.equal(count(other), 0);
  assert.equal(count({ ...other, ownerId: 'u1' }), 0);
  assert.equal(count(mine), 1);
  assert.equal(count(done), 0);

  const trip = { ...sampleTrip, memos: [shared, other, mine, done] };
  for (const side of ['public', 'private'] as const) {
    const desk = { ...trip, side };
    assert.equal(countMyOpenTasks(desk, 'u1', desk.polls, desk.memos), 3);
    assert.deepEqual(myOpenTaskRows(desk, 'u1').map(row => row.memo.id), ['poll-p1', shared.id, mine.id]);
  }
  assert.deepEqual(myOpenTaskRows(trip, 'u2').map(row => row.memo.id), [shared.id, other.id]);
});

test('resolved and loading polls never count, and locking hides all tasks', () => {
  const poll = sampleTrip.polls[0];
  for (const status of ['adopted', 'rejected', 'expired', 'loading'] as const) {
    assert.equal(countMyOpenTasks(sampleTrip, 'u1', [{ ...poll, status }], []), 0);
  }
  assert.equal(countMyOpenTasks({ status: 'locked' }, 'u1', [poll], sampleTrip.memos), 0);
  assert.equal(taskBadgeText(0), '');
});

test('memo badge caps only the displayed count above nine', () => {
  const memos = Array.from({ length: 11 }, (_, i) => ({ ...sampleTrip.memos[0], id: String(i) }));
  const total = countMyOpenTasks(sampleTrip, 'u1', [sampleTrip.polls[0]], memos);
  assert.equal(total, 12);
  assert.equal(taskBadgeText(total), '9+');
  assert.equal(taskBadgeText(9), '9');
  assert.equal(taskBadgeText(10), '9+');
});

test('memo order prioritizes pending stops, active polls, and personal assignments, with stable creation order', () => {
  const [me, friend] = sampleTrip.members;
  const [pending] = pendingTodos([{ ...sampleTrip.items[0], addedBy: friend.id, confirmed: false, createdAt: 10 }]);
  const all = { ...sampleTrip.memos[0], createdAt: 4 };
  const mine = { ...all, id: 'mine', ownerMode: 'some' as const, ownerIds: [me.id] };
  const memos = [
    { ...mine, id: 'others', ownerIds: [friend.id] },
    { ...mine, id: 'checked', ownerIds: [me.id, friend.id], doneBy: [me.id] },
    { ...mine, id: 'done', ownerIds: [friend.id], doneBy: [friend.id] },
    { ...mine, id: 'shared', ownerIds: [friend.id, me.id] },
    all, mine, { ...mine, id: 'older', createdAt: 1 }, pending, sampleTrip.memos[1],
  ];
  const polls = [...sampleTrip.polls, { ...sampleTrip.polls[0], id: 'voted', noVoterIds: [me.id], createdAt: 8 }];
  const trip = { ...sampleTrip, memos, polls };
  const rows = orderedMemoRows(trip, me.id, 'public');
  assert.deepEqual(rows.map(r => r.memo.id), [
    pending.id, 'poll-p1', 'older', 'mine', 'shared', all.id, 'others', 'checked', 'done', 'poll-voted',
  ]);
  assert.deepEqual(rows.filter(r => r.checked).map(r => r.memo.id), ['checked', 'done', 'poll-voted']);
  assert.equal(rows[0].total, 1);
  assert.equal(rows[0].memo.createdAt, 10);
  assert.deepEqual(orderedMemoRows(trip, me.id, 'private').map(r => r.memo.id), ['m2']);
  assert.deepEqual(orderedMemoRows(trip, friend.id, 'private'), []);
  assert.deepEqual(myOpenTaskRows(trip, me.id).map(r => r.memo.id), [
    'poll-p1', 'older', 'mine', 'm2', 'shared', all.id,
  ]);
});

test('only the stop adder gets a badge for pending confirmation and confirming removes it', () => {
  const stop = { ...sampleTrip.items[0], addedBy: 'u2', confirmed: false, wasPending: true };
  const badge = (uid: string, confirmed: boolean) =>
    countMyOpenTasks(sampleTrip, uid, [], pendingTodos([{ ...stop, confirmed }]));
  assert.equal(badge('u1', false), 0);
  assert.equal(badge('u2', false), 1);
  assert.equal(badge('u2', true), 0);
});

test('demo removal preserves attribution, public tasks and organizer confirmation rights', () => {
  const [organizer, friend, other] = sampleTrip.members;
  const stop = { ...sampleTrip.items[0], addedBy: friend.id, confirmed: false };
  const memo = { ...sampleTrip.memos[0], createdBy: friend.id, doneBy: [] };
  const personal = { ...sampleTrip.memos[1], ownerId: friend.id };
  const trip = removeDemoMember({ ...sampleTrip, items: [stop], memos: [memo, personal] }, friend);
  assert.deepEqual(trip.memos, [memo]);
  assert.equal(trip.items[0].addedBy, friend.id);
  assert.equal(stopAdderLabel(stop, trip), friend.name + ' 已离开');
  assert.equal(canDeleteMemo(memo, organizer.id, trip), true);
  assert.equal(canDeleteMemo(memo, other.id, trip), false);
  const [task] = pendingTodos(trip.items, trip.members);
  assert.equal(canTickMemo(trip, task, organizer.id), true);
  assert.equal(canTickMemo(trip, task, other.id), false);
  assert.equal(countMyOpenTasks(trip, organizer.id, [], [task]), 1);
  assert.equal(canTickMemo(trip, { ...task, doneBy: [friend.id] }, organizer.id), true);
});

test('canTickMemo allows only the stop adder to tick and untick on active trips', () => {
  const pendingStop = { ...sampleTrip.items[0], addedBy: 'u2', confirmed: false };
  const confirmedStop = { ...pendingStop, confirmed: true, wasPending: true };
  const [unticked] = pendingTodos([pendingStop], sampleTrip.members);
  const [ticked] = pendingTodos([confirmedStop], sampleTrip.members);

  assert.equal(canTickMemo(sampleTrip, unticked, 'u2'), true);
  assert.equal(canTickMemo(sampleTrip, ticked, 'u2'), true);
  assert.equal(canTickMemo(sampleTrip, unticked, 'u1'), false);
  assert.equal(canTickMemo(sampleTrip, ticked, 'u1'), false);
  assert.equal(canTickMemo(sampleTrip, unticked, 'u3'), false);
  assert.equal(canTickMemo(sampleTrip, ticked, 'u3'), false);
  assert.equal(canTickMemo({ ...sampleTrip, status: 'locked' }, ticked, 'u2'), false);
  assert.equal(canTickMemo({ ...sampleTrip, isHistory: true }, ticked, 'u2'), false);
});

test('date-based history blocks voting, pinning, memo actions and task badges', () => {
  const trip = { ...sampleTrip, isHistory: true };
  const memo = { ...trip.memos[0], createdBy: 'u1', doneBy: [] };
  assert.equal(canDeleteMemo(memo, 'u1', trip), false);
  assert.equal(canTickMemo(trip, memo, 'u1'), false);
  assert.equal(canDeleteMemo(trip.memos[1], 'u1', trip), false);
  assert.equal(countMyOpenTasks(trip, 'u1', trip.polls, [memo]), 0);
  assert.equal(dayPrimaryChanges(trip, trip.items[0], 'u1'), null);
  assert.equal(nextCompletion(trip, trip.items[0].id), null);
  assert.equal(applyPollVote(trip, trip.polls[0].id, 'u1', 'yes', trip.polls[0].createdAt).trip, trip);
});

test('only the author can delete an unchecked public memo, even when the viewer organizes the trip', () => {
  const memo = { ...sampleTrip.memos[0], createdBy: 'u2' };
  assert.equal(canDeleteMemo(memo, 'u1', sampleTrip), false);
  assert.equal(canDeleteMemo(memo, 'u2', sampleTrip), true);
  assert.equal(canDeleteMemo({ ...memo, derived: true }, 'u2', sampleTrip), false);
  assert.equal(canDeleteMemo({ ...memo, doneBy: ['u2'] }, 'u2', sampleTrip), false);
  assert.equal(canDeleteMemo({ ...memo, ownerMode: 'some', ownerIds: ['u3'] }, 'u2', sampleTrip), false);
  assert.equal(canDeleteMemo(memo, 'u2', { ...sampleTrip, status: 'locked' }), false);
  assert.equal(canDeleteMemo(sampleTrip.memos[1], 'u1', sampleTrip), true);
  assert.equal(canDeleteMemo(sampleTrip.memos[1], 'u2', sampleTrip), false);
});
