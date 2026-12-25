import assert from 'node:assert/strict';
import test from 'node:test';
import zhCN from '../i18n/dict/zh-CN.ts';
import { LOCALES } from '../i18n/locales.ts';
import { createTranslator, loadDictionary, setActiveTranslator, type Dictionary, type Key } from '../i18n/translate.ts';
import type { Trip } from '../types/trip';
import {
  DEMO_SEED_KEY,
  carryOverDemoPollState,
  commitDemoReseed,
  formatDemoSeedMarker,
  parseDemoSeedMarker,
  resolveDemoReseed,
  serializeDemoTrips,
  shouldReseedDemoTrips,
  stableHash,
  type SavedDemoTrip,
} from '../utils/demoSeed.ts';
import { restorePoll } from '../utils/polls.ts';
import { buildGoogleMapsDirectionsUrl } from '../utils/tripRules.ts';
import { buildInitialTripsWith } from './demoSeedData.ts';

const TEST_COVERS = {
  lisbon: '/src/assets/images/cover_lisbon.jpg',
  kyoto: '/src/assets/images/cover_kyoto.jpg',
  penang: '/src/assets/images/cover_penang.jpg',
} as const;

const buildInitialTrips = () => buildInitialTripsWith(TEST_COVERS);

// Frozen snapshot of the original zh-CN demo trip text before moving to the dictionary.
const FROZEN_ZH = [
  {
    id: 'trip-lisbon-2027',
    title: '葡萄牙里斯本之旅',
    destination: '葡萄牙 · 里斯本',
    countdownLabel: '还有 12 天出发',
    albumLabel: '里斯本4人共享云相册（外链）',
    dailyNotes: {
      1: '首日节奏放慢：机场集合后先去阿法玛红瓦阳台喝杯意式浓缩，傍晚步行去 Ramiro 吃蒜香虾，饭后沿特茹河散步消食。',
      2: '早起 8:40 去 Martim Moniz 排 28 路黄电车首班，下午沿河去贝伦塔看日落，顺路打包一盒肉桂蛋挞带回酒店。',
      3: '上午从后方卡尔莫平台免排队俯瞰圣胡斯塔下城红瓦，下午逛旧厂书店并挑选软木明信片寄回国内。',
    },
    members: ['小林', '晓婷', '阿木', '浩子'],
    items: [
      ['lsb-1', '里斯本机场', 'Humberto Delgado Airport (LIS)', '落地后在到达厅汇合取欧洲流量卡，打车20分钟直达老城酒店。行前打包参考 https://www.xiaohongshu.com/explore/lisbon-pack-tips', '机场', '小林'],
      ['lsb-2', '老城红瓦酒店', 'Alfama Rua dos Remédios', '放下行李在阳台喝浓缩咖啡看红瓦坡道，休整后再去海边散步。机位参考 https://www.instagram.com/explore/tags/alfamalisbon/', '住宿', '小林'],
      ['lsb-3', 'Ramiro 海鲜餐厅', 'Av. Almirante Reis 1, Lisboa', '晓婷备注：必点蒜香虾、鹅颈藤壶和牛油烤面包！小红书点菜攻略 https://www.xiaohongshu.com/explore/lisbon-ramiro-seafood', '餐饮', '晓婷'],
      ['lsb-4', '商业广场手信街', 'Praça do Comércio', '晚饭后沿着特茹河畔石阶散步吹海风，顺路逛百年沙丁鱼罐头店挑伴手礼。攻略 https://www.xiaohongshu.com/explore/lisbon-souvenir', '购物', '浩子'],
      ['lsb-5', '28路复古电车', 'Praça Martim Moniz 起点站', '9点前排队最稳，选右侧靠窗座位拍石板坡道转弯。避坑提醒见 https://www.xiaohongshu.com/explore/tram28-lisbon', '交通', '小林'],
      ['lsb-6', '贝伦塔与百年蛋挞', 'Torre de Belém, Lisboa', '沿着塔霍河走到世界遗产贝伦塔，再去 Pastéis de Belém 吃刚出炉的肉桂蛋挞。', '景点', '阿木'],
      ['lsb-7', '巴西人百年咖啡馆', 'Café A Brasileira, Chiado', '在诗人佩索阿雕像旁喝早安 Bica 咖啡配葡式蛋挞，开启老城漫步。', '咖啡馆', '晓婷'],
      ['lsb-8', '特茹河日落帆船（待确认）', 'Doca de Santo Amaro', '看当天风浪天气决定是否成行，2小时日落巡航包含欢迎起泡酒。', '活动', '浩子'],
    ],
    polls: [
      ['poll-belem-tart', '辛特拉佩纳宫童话山城一日游', 'Palácio Nacional da Pena, Sintra', '从罗西奥火车站乘城际线 40 分钟直达，色彩缤纷的山顶童话城堡。攻略 https://www.xiaohongshu.com/explore/sintra-pena-guide', '景点', '晓婷', [
        ['c-1', '阿木', '顺路太合理了！听说提前3天线上订票能省掉山脚排长队。', '2小时前'],
        ['c-2', '浩子', '我赞成，顺便下午还可以去罗卡角看海风日落！', '48分钟前'],
      ]],
      ['poll-roca-sunset', 'LX Factory 旧厂书店与屋顶晚餐', 'LX Factory, Alcântara', '打卡 Ler Devagar 悬空单车书店与涂鸦旧厂区，顺便寄明信片。', '活动', '浩子', [
        ['c-3', '晓婷', '书店灯光超适合胶片拍照，支持安排进 Day 3 下午～', '1小时前'],
      ]],
      ['poll-ramiro-adopted', 'Ramiro 海鲜餐厅首日晚餐', 'Av. Almirante Reis 1, Lisboa', '首日晚餐必须冲当地最经典的蒜香海鲜老店！', '餐饮', '晓婷', [
        ['c-4', '小林', '全票通过！已经帮大家订好 Day 1 18:30 四人座并同步进预算。', '昨天 20:15'],
      ]],
    ],
    memos: [
      ['memo-pub-1', '确认所有人护照有效期（6个月以上）', '04.05 20:00'],
      ['memo-pub-2', '线上预订 Sintra 佩纳宫早鸟门票', '04.09 19:00'],
      ['memo-pub-3', '换取小额欧元现金与交通卡零钱', '04.10 15:00'],
      ['memo-pub-4', '带欧标圆孔转换插头与多孔排插', '04.11 21:00'],
      ['memo-pub-5', '确认 Ramiro 海鲜餐厅四人订座邮件', '04.12 12:00'],
      ['memo-priv-lin-1', '随身带一卷 400 度胶片拍 28 路黄电车', '出发前一晚'],
      ['memo-priv-lin-2', '长途航班带降噪耳机与真丝眼罩', '04.11 22:00'],
      ['memo-priv-amu-1', '帮老妈挑两套手工彩绘软木隔热垫', 'Day 2 下午'],
    ],
  },
  {
    id: 'trip-kyoto-2026',
    title: '京都枫叶与喫茶店巡礼',
    destination: '日本 · 京都',
    countdownLabel: '旅途中',
    albumLabel: '京都枫叶胶片共享相册（外链）',
    dailyNotes: {
      1: '清晨趁旅行团未到前逛南禅寺水路阁，下午去六曜社地下店喝深烘手冲。',
      2: '出町柳买豆饼坐鸭川河畔晒太阳，傍晚看永观堂夜枫。',
      3: '岚山晨雾散步，买完伴手礼从京都站返程。',
    },
    members: ['阿木', '小林', '晓婷', '浩子', '思琪'],
    items: [
      ['kyo-1', '南禅寺水路阁红叶', '京都市左京区南禅寺', '清晨光线斜照红砖拱桥最出片。机位笔记 https://www.xiaohongshu.com/explore/kyoto-nanzenji', '景点', '阿木'],
      ['kyo-2', '六曜社地下店喫茶', '河原町三条 六曜社', '昭和感满满的老派喫茶店，推荐深烘曼特宁配现炸肉桂甜甜圈。探店 https://www.instagram.com/explore/tags/kyotokissa/', '咖啡馆', '晓婷'],
      ['kyo-3', '鸭川跳乌龟与古书市', '出町柳 鸭川三角洲', '顺路买豆饼坐河岸晒太阳聊天。', '活动', '小林'],
      ['kyo-4', '岚山渡月桥晨雾', '岚山渡月桥北岸', '提前预约小火车座位，回程前买伴手礼。', '景点', '思琪'],
    ],
    polls: [
      ['poll-kyo-night', '永观堂夜枫点灯场次', '禅林寺 永观堂', '池塘倒影夜枫超梦幻，5人一起排队入场。', '活动', '思琪', []],
    ],
    memos: [
      ['memo-kyo-1', '准备少量日元硬币坐京都巴士和投币香油钱', '12.13 18:00'],
      ['memo-kyo-2', '帮朋友代购京都限定抹茶粉', 'Day 3 上午'],
    ],
  },
  {
    id: 'trip-penang-2026',
    title: '槟城老城南洋味觉漫步',
    destination: '马来西亚 · 槟城乔治市',
    countdownLabel: '旅程已结束',
    albumLabel: '槟城夏日胶片回忆相册（外链）',
    dailyNotes: {
      1: '多春茶室炭烤吐司开启清晨，傍晚去姓周桥吹海风。',
      2: '逛翠绿娘惹博物馆，门口拐角来一碗潮州煎蕊消暑。',
      3: '升旗山缆车看日落晚霞，给南洋周末画上句号。',
    },
    members: ['阿木', '小林', '晓婷', '浩子'],
    items: [
      ['png-1', '多春茶室炭烤面包', 'Lebuh Campbell, George Town', '巷子里的木桌碳火半熟蛋吐司，早点去不用久等。攻略 https://www.xiaohongshu.com/explore/penang-tohsoon', '餐饮', '阿木'],
      ['png-2', '姓周桥与老街壁画', 'Chew Jetty & Armenian Street', '一路边走边拍南洋百叶窗骑楼，傍晚在桥尾吹风发呆。', '景点', '晓婷'],
      ['png-3', '娘惹博物馆与煎蕊', 'Pinang Peranakan Mansion', '逛翠绿南洋洋楼看彩绘瓷器，出门拐角吃冰凉煎蕊。', '活动', '小林'],
      ['png-4', '升旗山缆车晚霞', 'Penang Hill Lower Station', '山顶凉爽，看城市灯光一盏盏亮起来结束完美周末。', '景点', '浩子'],
    ],
    polls: [
      ['poll-png-done', '娘惹博物馆与潮州煎蕊消暑', 'Pinang Peranakan Mansion', '经典必逛行程！', '活动', '小林', []],
    ],
    memos: [
      ['memo-png-1', '带防晒喷雾与折叠晴雨伞', '08.17 20:00'],
    ],
  },
] as const;

function projectTrip(trip: ReturnType<typeof buildInitialTrips>[number]) {
  return {
    id: trip.id,
    title: trip.title,
    destination: trip.destination,
    countdownLabel: trip.countdownLabel,
    albumLabel: trip.albumLabel,
    dailyNotes: trip.dailyNotes,
    members: trip.members.map(m => m.name),
    items: trip.items.map(it => [it.id, it.title, it.location, it.description, it.category, it.createdBy]),
    polls: trip.polls.map(p => [
      p.id, p.title, p.location, p.description, p.category, p.proposerName,
      p.comments.map(c => [c.id, c.authorName, c.content, c.createdAt]),
    ]),
    memos: trip.memos.map(m => [m.id, m.text, m.reminderTime]),
  };
}

test('zh-CN demo seed matches the previous constant byte-for-byte', () => {
  const demoKeys = (Object.keys(zhCN) as Key[]).filter(k => k.startsWith('demo.'));
  assert.equal(demoKeys.length, 82);
  assert.equal(demoKeys.some(k => k.endsWith('.location')), false);
  for (const key of demoKeys) assert.ok(zhCN[key].length > 0, key);

  const trips = buildInitialTrips();
  assert.deepEqual(trips.map(projectTrip), FROZEN_ZH);
  assert.deepEqual(
    trips.map(trip => trip.coverImage),
    [TEST_COVERS.lisbon, TEST_COVERS.kyoto, TEST_COVERS.penang],
  );
});

test('fake translated dictionary translates readable text while keeping keys, names, categories, and destinations identical', t => {
  t.after(() => setActiveTranslator(createTranslator({})));
  const zhTrips = buildInitialTrips();

  const fakeDict: Dictionary = {};
  for (const key of Object.keys(zhCN) as Key[]) {
    if (key.startsWith('demo.')) fakeDict[key] = `EN:${key}`;
  }
  setActiveTranslator(createTranslator(fakeDict));
  const enTrips = buildInitialTrips();

  assert.equal(enTrips.length, zhTrips.length);
  for (let i = 0; i < zhTrips.length; i++) {
    const z = zhTrips[i];
    const e = enTrips[i];
    // Non-translatable trip fields stay identical.
    assert.equal(e.id, z.id);
    assert.equal(e.destination, z.destination);
    assert.equal(e.startDate, z.startDate);
    assert.equal(e.endDate, z.endDate);
    assert.equal(e.daysCount, z.daysCount);
    assert.equal(e.isHistory, z.isHistory);
    assert.equal(e.status, z.status);
    assert.equal(e.albumUrl, z.albumUrl);
    assert.equal(e.inviteCode, z.inviteCode);
    assert.deepEqual(e.members, z.members);

    // Readable trip fields switch to the active dictionary.
    assert.ok(e.title.startsWith('EN:demo.'));
    assert.ok(e.countdownLabel.startsWith('EN:demo.'));
    assert.ok(e.albumLabel.startsWith('EN:demo.'));
    for (const day of [1, 2, 3]) assert.ok(e.dailyNotes?.[day]?.startsWith('EN:demo.'));

    for (let j = 0; j < z.items.length; j++) {
      const zi = z.items[j];
      const ei = e.items[j];
      assert.equal(ei.id, zi.id);
      assert.equal(ei.category, zi.category);
      assert.equal(ei.createdBy, zi.createdBy);
      assert.equal(ei.currency, zi.currency);
      assert.equal(ei.icon, zi.icon);
      assert.equal(ei.lat, zi.lat);
      assert.equal(ei.lng, zi.lng);
      assert.ok(ei.title.startsWith('EN:demo.'));
      assert.ok(ei.description.startsWith('EN:demo.'));
      // Item location feeds Google Maps search/routing in demo mode and must never be translated.
      assert.equal(ei.location, zi.location);
    }

    assert.equal(
      buildGoogleMapsDirectionsUrl(e.items, e.destination, false),
      buildGoogleMapsDirectionsUrl(z.items, z.destination, false),
    );

    for (let j = 0; j < z.polls.length; j++) {
      const zp = z.polls[j];
      const ep = e.polls[j];
      assert.equal(ep.id, zp.id);
      assert.equal(ep.location, zp.location);
      assert.equal(ep.category, zp.category);
      assert.equal(ep.proposerId, zp.proposerId);
      assert.equal(ep.proposerName, zp.proposerName);
      assert.deepEqual(ep.yesVoterIds, zp.yesVoterIds);
      assert.deepEqual(ep.noVoterIds, zp.noVoterIds);
      assert.equal(ep.status, zp.status);
      assert.ok(ep.title.startsWith('EN:demo.'));
      assert.ok(ep.description.startsWith('EN:demo.'));
      for (let k = 0; k < zp.comments.length; k++) {
        assert.equal(ep.comments[k].id, zp.comments[k].id);
        assert.equal(ep.comments[k].authorId, zp.comments[k].authorId);
        assert.equal(ep.comments[k].authorName, zp.comments[k].authorName);
        assert.ok(ep.comments[k].content.startsWith('EN:demo.'));
        assert.ok(String(ep.comments[k].createdAt).startsWith('EN:demo.'));
      }
    }

    for (let j = 0; j < z.memos.length; j++) {
      const zm = z.memos[j];
      const em = e.memos[j];
      assert.equal(em.id, zm.id);
      assert.equal(em.scope, zm.scope);
      assert.equal(em.ownerId, zm.ownerId);
      assert.equal(em.assigneeId, zm.assigneeId);
      assert.deepEqual(em.doneBy, zm.doneBy);
      assert.ok(em.text.startsWith('EN:demo.'));
      if (zm.reminderTime && /[\u4e00-\u9fff]/.test(zm.reminderTime)) {
        assert.ok(em.reminderTime?.startsWith('EN:demo.'));
      } else {
        assert.equal(em.reminderTime, zm.reminderTime);
      }
    }
  }
});

test('demo re-seed decision: untouched reseeds when text differs (even same locale), edited/missing-marker keep, same text is no-op', t => {
  t.after(() => setActiveTranslator(createTranslator({})));
  const now = 1_700_000_000_000;
  const seeded: Trip[] = buildInitialTrips().map(trip => ({
    ...trip,
    polls: trip.polls.map(poll => restorePoll(poll, trip.members.length, now)),
  }));
  const savedSerialized = serializeDemoTrips(seeded);
  const rawMarker = formatDemoSeedMarker('zh-CN', savedSerialized);
  const marker = parseDemoSeedMarker(rawMarker);
  assert.ok(marker);
  assert.equal(marker.locale, 'zh-CN');
  assert.equal(marker.signature, stableHash(savedSerialized));

  const fakeDict: Dictionary = {};
  for (const key of Object.keys(zhCN) as Key[]) {
    if (key.startsWith('demo.')) fakeDict[key] = `EN:${key}`;
  }
  setActiveTranslator(createTranslator(fakeDict));
  const freshEn: Trip[] = buildInitialTrips().map(trip => ({
    ...trip,
    polls: trip.polls.map(poll => restorePoll(poll, trip.members.length, now)),
  }));
  const freshSerialized = serializeDemoTrips(freshEn);
  assert.notEqual(freshSerialized, savedSerialized);

  // Untouched seed + changed text -> reseed (both different locale and same locale marker)
  assert.equal(shouldReseedDemoTrips({ savedSerialized, freshSerialized, marker }), true);
  const sameLocaleMarker = parseDemoSeedMarker(formatDemoSeedMarker('en', savedSerialized));
  assert.ok(sameLocaleMarker);
  assert.equal(shouldReseedDemoTrips({ savedSerialized, freshSerialized, marker: sameLocaleMarker }), true);

  // Same text (same locale or fallback) -> no-op
  assert.equal(shouldReseedDemoTrips({ savedSerialized, freshSerialized: savedSerialized, marker }), false);
  assert.equal(shouldReseedDemoTrips({ savedSerialized, freshSerialized: savedSerialized, marker: sameLocaleMarker }), false);

  // Missing or malformed marker -> keep
  assert.equal(shouldReseedDemoTrips({ savedSerialized, freshSerialized, marker: null }), false);
  assert.equal(parseDemoSeedMarker(null), null);
  assert.equal(parseDemoSeedMarker('not-json'), null);
  assert.equal(parseDemoSeedMarker(JSON.stringify({ locale: 'xx', signature: 'abc' })), null);
  assert.equal(parseDemoSeedMarker(JSON.stringify({ locale: 'zh-CN', signature: '' })), null);

  // Any edit (stop title, vote, comment, memo) -> keep
  const editedTitle = seeded.map((trip, i) => i === 0
    ? { ...trip, items: trip.items.map((it, j) => j === 0 ? { ...it, title: 'My stop' } : it) }
    : trip);
  const editedVote = seeded.map((trip, i) => i === 0
    ? {
        ...trip,
        polls: trip.polls.map((p, j) => j === 0
          ? { ...p, votes: { ...p.votes, 'm-xiaolin': { choice: 'yes' as const, votedAt: now } } }
          : p),
      }
    : trip);
  const editedComment = seeded.map((trip, i) => i === 0
    ? {
        ...trip,
        polls: trip.polls.map((p, j) => j === 0
          ? { ...p, comments: [...p.comments, { id: 'c-new', authorId: 'm-xiaolin', authorName: '小林', content: 'hi', createdAt: '刚刚' }] }
          : p),
      }
    : trip);
  const editedMemo = seeded.map((trip, i) => i === 0
    ? { ...trip, memos: trip.memos.map((m, j) => j === 0 ? { ...m, doneBy: [] } : m) }
    : trip);

  for (const variant of [editedTitle, editedVote, editedComment, editedMemo]) {
    assert.equal(
      shouldReseedDemoTrips({ savedSerialized: serializeDemoTrips(variant), freshSerialized, marker }),
      false,
    );
  }

  // Round-trip through JSON + restorePoll (simulating a page reload without edits) stays untouched.
  const reloaded: Trip[] = (JSON.parse(savedSerialized) as Trip[]).map(trip => ({
    ...trip,
    polls: trip.polls.map(poll => restorePoll(poll, trip.members.length, now + 60_000)),
  }));
  assert.equal(
    shouldReseedDemoTrips({ savedSerialized: serializeDemoTrips(reloaded), freshSerialized, marker }),
    true,
  );
  assert.equal(
    shouldReseedDemoTrips({ savedSerialized: serializeDemoTrips(reloaded), freshSerialized: savedSerialized, marker }),
    false,
  );
});

test('resolveDemoReseed reads current localStorage fresh so a stale tab cannot overwrite another tab or unreadable storage', t => {
  t.after(() => setActiveTranslator(createTranslator({})));
  const STORAGE_KEY = 'friplan_notebook_trips_v5';
  const t0 = 1_700_000_000_000;
  const seeded: Trip[] = buildInitialTrips().map(trip => ({
    ...trip,
    polls: trip.polls.map(poll => restorePoll(poll, trip.members.length, t0)),
  }));
  const initialSerialized = serializeDemoTrips(seeded);
  const initialMarker = formatDemoSeedMarker('zh-CN', initialSerialized);

  const fakeDict: Dictionary = {};
  for (const key of Object.keys(zhCN) as Key[]) {
    if (key.startsWith('demo.')) fakeDict[key] = `EN:${key}`;
  }
  setActiveTranslator(createTranslator(fakeDict));

  // Another tab edited a stop, cast a vote, or added a comment in localStorage while this tab still holds the untouched seed.
  const editedByOtherTab = seeded.map((trip, i) => i === 0
    ? {
        ...trip,
        polls: trip.polls.map((p, j) => j === 0
          ? { ...p, votes: { ...p.votes, 'm-xiaolin': { choice: 'yes' as const, votedAt: t0 + 1000 } } }
          : p),
      }
    : trip);
  const storage = new Map<string, string>([
    [STORAGE_KEY, serializeDemoTrips(editedByOtherTab)],
    [DEMO_SEED_KEY, initialMarker],
  ]);
  assert.equal(
    resolveDemoReseed({
      readStorage: key => storage.get(key) ?? null,
      storageKey: STORAGE_KEY,
      buildFreshTrips: buildInitialTrips,
    }),
    null,
  );

  // Unreadable localStorage -> do nothing.
  assert.equal(
    resolveDemoReseed({
      readStorage: () => { throw new Error('SecurityError'); },
      storageKey: STORAGE_KEY,
      buildFreshTrips: buildInitialTrips,
    }),
    null,
  );

  // Missing saved data -> do nothing.
  storage.delete(STORAGE_KEY);
  assert.equal(
    resolveDemoReseed({
      readStorage: key => storage.get(key) ?? null,
      storageKey: STORAGE_KEY,
      buildFreshTrips: buildInitialTrips,
    }),
    null,
  );

  // Malformed JSON or non-array saved value (even if hash matches marker) -> do nothing.
  for (const bad of ['{not json', JSON.stringify({ not: 'an array' })]) {
    storage.set(STORAGE_KEY, bad);
    storage.set(DEMO_SEED_KEY, formatDemoSeedMarker('zh-CN', bad));
    assert.equal(
      resolveDemoReseed({
        readStorage: key => storage.get(key) ?? null,
        storageKey: STORAGE_KEY,
        buildFreshTrips: buildInitialTrips,
      }),
      null,
    );
  }

  // Current localStorage still matches marker -> reseeds in new language.
  storage.set(STORAGE_KEY, initialSerialized);
  storage.set(DEMO_SEED_KEY, initialMarker);
  const reseeded = resolveDemoReseed({
    readStorage: key => storage.get(key) ?? null,
    storageKey: STORAGE_KEY,
    buildFreshTrips: buildInitialTrips,
  });
  assert.ok(reseeded);
  assert.ok(reseeded[0].title.startsWith('EN:demo.'));
});

test('re-seeding carries over poll timestamps and state so deadlines never reset and expired polls stay expired', t => {
  t.after(() => setActiveTranslator(createTranslator({})));
  const STORAGE_KEY = 'friplan_notebook_trips_v5';
  const HOUR = 60 * 60 * 1000;
  const t0 = 1_700_000_000_000;
  const t1 = t0 + 20 * HOUR; // Past poll-belem-tart (16h42m) and poll-kyo-night (8h30m); poll-roca-sunset has 1h15m left.

  const initialSeeded: Trip[] = buildInitialTrips().map(trip => ({
    ...trip,
    polls: trip.polls.map(poll => restorePoll(poll, trip.members.length, t0)),
  }));
  const initialSerialized = serializeDemoTrips(initialSeeded);
  const initialMarker = formatDemoSeedMarker('zh-CN', initialSerialized);
  const storage = new Map<string, string>([
    [STORAGE_KEY, initialSerialized],
    [DEMO_SEED_KEY, initialMarker],
  ]);

  const fakeDict: Dictionary = {};
  for (const key of Object.keys(zhCN) as Key[]) {
    if (key.startsWith('demo.')) fakeDict[key] = `EN:${key}`;
  }
  setActiveTranslator(createTranslator(fakeDict));

  const reseededRaw = resolveDemoReseed({
    readStorage: key => storage.get(key) ?? null,
    storageKey: STORAGE_KEY,
    buildFreshTrips: buildInitialTrips,
  });
  assert.ok(reseededRaw);

  const reseeded: Trip[] = reseededRaw.map(trip => ({
    ...trip,
    polls: trip.polls.map(poll => restorePoll(poll, trip.members.length, t1)),
  }));

  // Every poll keeps exact original createdAt, memberCount, and votes while switching readable text.
  for (let i = 0; i < initialSeeded.length; i++) {
    for (let j = 0; j < initialSeeded[i].polls.length; j++) {
      const before = initialSeeded[i].polls[j];
      const after = reseeded[i].polls[j];
      assert.equal(after.id, before.id);
      assert.equal(after.createdAt, before.createdAt);
      assert.equal(after.memberCount, before.memberCount);
      assert.deepEqual(after.votes, before.votes);
      assert.equal(after.location, before.location);
      assert.ok(after.title.startsWith('EN:demo.'));
      assert.ok(after.description.startsWith('EN:demo.'));
    }
  }

  // Expired polls must NOT reopen on re-seed.
  const belem = reseeded[0].polls.find(p => p.id === 'poll-belem-tart')!;
  assert.equal(belem.status, 'expired');
  assert.equal(belem.remainingHours, 0);
  assert.equal(belem.remainingMinutes, 0);

  const kyoNight = reseeded[1].polls.find(p => p.id === 'poll-kyo-night')!;
  assert.equal(kyoNight.status, 'expired');
  assert.equal(kyoNight.remainingHours, 0);
  assert.equal(kyoNight.remainingMinutes, 0);

  // Active poll keeps its remaining 1h15m from the original deadline (not reset to 21h15m).
  const roca = reseeded[0].polls.find(p => p.id === 'poll-roca-sunset')!;
  assert.equal(roca.status, 'active');
  assert.equal(roca.remainingHours, 1);
  assert.equal(roca.remainingMinutes, 15);

  // Adopted polls stay adopted.
  const ramiro = reseeded[0].polls.find(p => p.id === 'poll-ramiro-adopted')!;
  assert.equal(ramiro.status, 'adopted');
  const pngDone = reseeded[2].polls.find(p => p.id === 'poll-png-done')!;
  assert.equal(pngDone.status, 'adopted');

  // Optional non-text poll state fields (changes, pending flags, revivedFrom) are preserved too.
  const savedWithExtras = JSON.parse(initialSerialized) as SavedDemoTrip[];
  const targetSavedPoll = savedWithExtras[0].polls[0];
  assert.ok('votes' in targetSavedPoll);
  targetSavedPoll.changes = [{ id: 'ch-1', kind: 'cancel', byUid: 'm-xiaoting', byName: '晓婷', createdAt: t0 + 5000 }];
  targetSavedPoll.changesPending = true;
  targetSavedPoll.votesPending = false;
  targetSavedPoll.revivedFrom = 'poll-old';

  const carried = carryOverDemoPollState(buildInitialTrips(), savedWithExtras);
  const carriedPoll = carried[0].polls[0];
  assert.ok('votes' in carriedPoll);
  assert.deepEqual(carriedPoll.changes, targetSavedPoll.changes);
  assert.equal(carriedPoll.changesPending, true);
  assert.equal(carriedPoll.votesPending, false);
  assert.equal(carriedPoll.revivedFrom, 'poll-old');
});

test('same-locale dictionary release: changed text reseeds once with updated marker, same text is no-op, edited keeps', t => {
  t.after(() => setActiveTranslator(createTranslator({})));
  const STORAGE_KEY = 'friplan_notebook_trips_v5';
  const t0 = 1_700_000_000_000;

  // Visitor first loaded in 'en' before English demo translations existed (fallback Chinese saved with marker.locale = 'en').
  setActiveTranslator(createTranslator({}));
  const fallbackSeeded: Trip[] = buildInitialTrips().map(trip => ({
    ...trip,
    polls: trip.polls.map(poll => restorePoll(poll, trip.members.length, t0)),
  }));
  const fallbackSerialized = serializeDemoTrips(fallbackSeeded);
  const enFallbackMarker = formatDemoSeedMarker('en', fallbackSerialized);
  const storage = new Map<string, string>([
    [STORAGE_KEY, fallbackSerialized],
    [DEMO_SEED_KEY, enFallbackMarker],
  ]);

  // Same locale + same text -> no-op.
  assert.equal(
    resolveDemoReseed({
      readStorage: key => storage.get(key) ?? null,
      storageKey: STORAGE_KEY,
      buildFreshTrips: buildInitialTrips,
    }),
    null,
  );

  // Later release ships English demo translations while locale is still 'en'.
  const enDict: Dictionary = {};
  for (const key of Object.keys(zhCN) as Key[]) {
    if (key.startsWith('demo.')) enDict[key] = `EN:${key}`;
  }
  setActiveTranslator(createTranslator(enDict));

  // Same locale + changed text -> reseeds.
  const reseeded = resolveDemoReseed({
    readStorage: key => storage.get(key) ?? null,
    storageKey: STORAGE_KEY,
    buildFreshTrips: buildInitialTrips,
  });
  assert.ok(reseeded);
  assert.ok(reseeded[0].title.startsWith('EN:demo.'));

  // Commit updates storage + marker (locale = 'en', new signature).
  const committed = commitDemoReseed({
    readStorage: key => storage.get(key) ?? null,
    writeStorage: (key, value) => { storage.set(key, value); },
    storageKey: STORAGE_KEY,
    locale: 'en',
    serialized: serializeDemoTrips(reseeded),
  });
  assert.deepEqual(committed, { status: 'written' });
  const nextMarker = parseDemoSeedMarker(storage.get(DEMO_SEED_KEY));
  assert.ok(nextMarker);
  assert.equal(nextMarker.locale, 'en');
  assert.equal(nextMarker.signature, stableHash(storage.get(STORAGE_KEY)!));

  // Next check with same locale + now-matching text -> no-op (no loop).
  assert.equal(
    resolveDemoReseed({
      readStorage: key => storage.get(key) ?? null,
      storageKey: STORAGE_KEY,
      buildFreshTrips: buildInitialTrips,
    }),
    null,
  );

  // Edited saved trips with same locale + changed text -> keep.
  const editedFallback = fallbackSeeded.map((trip, i) => i === 0
    ? { ...trip, items: trip.items.map((it, j) => j === 0 ? { ...it, title: 'Custom edited stop' } : it) }
    : trip);
  storage.set(STORAGE_KEY, serializeDemoTrips(editedFallback));
  storage.set(DEMO_SEED_KEY, enFallbackMarker);
  assert.equal(
    resolveDemoReseed({
      readStorage: key => storage.get(key) ?? null,
      storageKey: STORAGE_KEY,
      buildFreshTrips: buildInitialTrips,
    }),
    null,
  );

  // Missing or malformed marker with same locale + changed text -> keep.
  storage.set(STORAGE_KEY, fallbackSerialized);
  storage.delete(DEMO_SEED_KEY);
  assert.equal(
    resolveDemoReseed({
      readStorage: key => storage.get(key) ?? null,
      storageKey: STORAGE_KEY,
      buildFreshTrips: buildInitialTrips,
    }),
    null,
  );
  storage.set(DEMO_SEED_KEY, '{bad');
  assert.equal(
    resolveDemoReseed({
      readStorage: key => storage.get(key) ?? null,
      storageKey: STORAGE_KEY,
      buildFreshTrips: buildInitialTrips,
    }),
    null,
  );
});

test('commitDemoReseed re-checks storage right before writing so another tab edit/vote/comment is never overwritten', t => {
  t.after(() => setActiveTranslator(createTranslator({})));
  const STORAGE_KEY = 'friplan_notebook_trips_v5';
  const t0 = 1_700_000_000_000;

  const seeded: Trip[] = buildInitialTrips().map(trip => ({
    ...trip,
    polls: trip.polls.map(poll => restorePoll(poll, trip.members.length, t0)),
  }));
  const initialSerialized = serializeDemoTrips(seeded);
  const initialMarker = formatDemoSeedMarker('zh-CN', initialSerialized);

  const enDict: Dictionary = {};
  for (const key of Object.keys(zhCN) as Key[]) {
    if (key.startsWith('demo.')) enDict[key] = `EN:${key}`;
  }
  setActiveTranslator(createTranslator(enDict));

  const storage = new Map<string, string>([
    [STORAGE_KEY, initialSerialized],
    [DEMO_SEED_KEY, initialMarker],
  ]);

  // Step 1: Tab A decides to re-seed while storage is still untouched.
  const pendingReseed = resolveDemoReseed({
    readStorage: key => storage.get(key) ?? null,
    storageKey: STORAGE_KEY,
    buildFreshTrips: buildInitialTrips,
  });
  assert.ok(pendingReseed);
  const pendingSerialized = serializeDemoTrips(pendingReseed);

  // Step 2: Before Tab A saves, Tab B casts a vote and adds a comment in storage.
  const otherTabTrips = seeded.map((trip, i) => i === 0
    ? {
        ...trip,
        polls: trip.polls.map((p, j) => j === 0
          ? {
              ...p,
              votes: { ...p.votes, 'm-xiaolin': { choice: 'yes' as const, votedAt: t0 + 2000 } },
              comments: [...p.comments, { id: 'c-tab-b', authorId: 'm-xiaolin', authorName: '小林', content: 'Tab B comment', createdAt: '刚刚' }],
            }
          : p),
      }
    : trip);
  const otherTabSerialized = serializeDemoTrips(otherTabTrips);
  storage.set(STORAGE_KEY, otherTabSerialized);

  // Step 3: Tab A's save effect calls commitDemoReseed -> skips write and returns Tab B's data to reload.
  let writes = 0;
  const skipped = commitDemoReseed({
    readStorage: key => storage.get(key) ?? null,
    writeStorage: (key, value) => { writes++; storage.set(key, value); },
    storageKey: STORAGE_KEY,
    locale: 'en',
    serialized: pendingSerialized,
  });
  assert.equal(writes, 0);
  assert.equal(storage.get(STORAGE_KEY), otherTabSerialized);
  assert.equal(storage.get(DEMO_SEED_KEY), initialMarker);
  assert.equal(skipped.status, 'skipped');
  assert.ok(skipped.reloadTrips);
  assert.equal(serializeDemoTrips(skipped.reloadTrips), otherTabSerialized);

  // Unreadable storage or missing saved value -> skips without writing or throwing.
  const unreadable = commitDemoReseed({
    readStorage: () => { throw new Error('SecurityError'); },
    writeStorage: () => { writes++; },
    storageKey: STORAGE_KEY,
    locale: 'en',
    serialized: pendingSerialized,
  });
  assert.equal(writes, 0);
  assert.deepEqual(unreadable, { status: 'skipped', reloadTrips: null });

  storage.delete(STORAGE_KEY);
  const missing = commitDemoReseed({
    readStorage: key => storage.get(key) ?? null,
    writeStorage: () => { writes++; },
    storageKey: STORAGE_KEY,
    locale: 'en',
    serialized: pendingSerialized,
  });
  assert.equal(writes, 0);
  assert.deepEqual(missing, { status: 'skipped', reloadTrips: null });

  // Untouched storage -> writes re-seeded trips and updates marker.
  storage.set(STORAGE_KEY, initialSerialized);
  storage.set(DEMO_SEED_KEY, initialMarker);
  const written = commitDemoReseed({
    readStorage: key => storage.get(key) ?? null,
    writeStorage: (key, value) => { writes++; storage.set(key, value); },
    storageKey: STORAGE_KEY,
    locale: 'en',
    serialized: pendingSerialized,
  });
  assert.equal(writes, 2);
  assert.deepEqual(written, { status: 'written' });
  assert.equal(storage.get(STORAGE_KEY), pendingSerialized);
  assert.deepEqual(parseDemoSeedMarker(storage.get(DEMO_SEED_KEY)), {
    locale: 'en',
    signature: stableHash(pendingSerialized),
  });
});

test('real translated dictionaries keep saved demo fields and person names intact across locales', async t => {
  t.after(() => setActiveTranslator(createTranslator({})));
  const personNames = ['小林', '晓婷', '阿木', '浩子', '思琪'] as const;
  const zhTrips = buildInitialTrips();
  const nonChineseLocales = new Set<string>(LOCALES.map(l => l.code).filter(code => code !== 'zh-CN' && code !== 'zh-Hant'));
  const translatedLocales = LOCALES.map(l => l.code).filter(code => code !== 'zh-CN');

  const checkNames = (zhText: string, translatedText: string, context: string) => {
    for (const name of personNames) {
      if (zhText.includes(name)) {
        assert.ok(translatedText.includes(name), `${context} must keep person name ${name}`);
      }
    }
  };

  for (const code of translatedLocales) {
    const dict = await loadDictionary(code);
    setActiveTranslator(createTranslator(dict));
    const trips = buildInitialTrips();

    assert.equal(trips.length, zhTrips.length, code);
    for (let i = 0; i < zhTrips.length; i++) {
      const z = zhTrips[i];
      const cur = trips[i];
      assert.equal(cur.id, z.id, `${code}: trip id`);
      assert.equal(cur.destination, z.destination, `${code}: destination`);
      assert.equal(cur.coverImage, z.coverImage, `${code}: coverImage`);
      assert.deepEqual(cur.members, z.members, `${code}: members`);
      assert.deepEqual(cur.members.map(m => m.name), z.members.map(m => m.name), `${code}: member names`);
      checkNames(z.title, cur.title, `${code}: ${z.id} title`);
      if (nonChineseLocales.has(code)) {
        assert.notEqual(cur.title, z.title, `${code}: ${z.id} title should be translated`);
      }

      assert.equal(cur.items.length, z.items.length, `${code}: items length`);
      for (let j = 0; j < z.items.length; j++) {
        const zi = z.items[j];
        const ci = cur.items[j];
        assert.equal(ci.id, zi.id, `${code}: item id`);
        assert.equal(ci.createdBy, zi.createdBy, `${code}: createdBy`);
        assert.equal(ci.category, zi.category, `${code}: category`);
        assert.equal(ci.location, zi.location, `${code}: item location`);
        checkNames(zi.title, ci.title, `${code}: ${zi.id} title`);
        checkNames(zi.description, ci.description, `${code}: ${zi.id} description`);
      }

      assert.equal(
        buildGoogleMapsDirectionsUrl(cur.items, cur.destination, false),
        buildGoogleMapsDirectionsUrl(z.items, z.destination, false),
        `${code}: maps directions url`,
      );

      assert.equal(cur.polls.length, z.polls.length, `${code}: polls length`);
      for (let j = 0; j < z.polls.length; j++) {
        const zp = z.polls[j];
        const cp = cur.polls[j];
        assert.equal(cp.id, zp.id, `${code}: poll id`);
        assert.equal(cp.category, zp.category, `${code}: poll category`);
        assert.equal(cp.location, zp.location, `${code}: poll location`);
        assert.equal(cp.proposerId, zp.proposerId, `${code}: poll proposerId`);
        assert.equal(cp.proposerName, zp.proposerName, `${code}: poll proposerName`);
        checkNames(zp.title, cp.title, `${code}: ${zp.id} title`);
        checkNames(zp.description, cp.description, `${code}: ${zp.id} description`);
        assert.equal(cp.comments.length, zp.comments.length, `${code}: poll comments length`);
        for (let k = 0; k < zp.comments.length; k++) {
          assert.equal(cp.comments[k].id, zp.comments[k].id, `${code}: comment id`);
          assert.equal(cp.comments[k].authorId, zp.comments[k].authorId, `${code}: comment authorId`);
          assert.equal(cp.comments[k].authorName, zp.comments[k].authorName, `${code}: comment authorName`);
          checkNames(zp.comments[k].content, cp.comments[k].content, `${code}: ${zp.comments[k].id} content`);
        }
      }

      assert.equal(cur.memos.length, z.memos.length, `${code}: memos length`);
      for (let j = 0; j < z.memos.length; j++) {
        const zm = z.memos[j];
        const cm = cur.memos[j];
        assert.equal(cm.id, zm.id, `${code}: memo id`);
        assert.equal(cm.ownerId, zm.ownerId, `${code}: memo ownerId`);
        assert.equal(cm.assigneeId, zm.assigneeId, `${code}: memo assigneeId`);
        checkNames(zm.text, cm.text, `${code}: ${zm.id} text`);
      }
    }
  }
});
