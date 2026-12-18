import test from 'node:test';
import assert from 'node:assert/strict';
import { setImmediate as flush } from 'node:timers/promises';
import { createLimiter, createSearchClient, readSearchConfig } from './client.ts';
import { createCache } from './cache.ts';
import { guessCategory, mapReverse, stopFields, type Place } from './providers.ts';

test('stop selection preserves manual fields independently and handles missing addresses', () => {
  const place: Place = { name: '曼谷', address: '泰国', lat: 13.75, lng: 100.5, category: '其他' };
  assert.deepEqual(stopFields(place, true, false), { location: '泰国', title: undefined, category: '其他' });
  assert.deepEqual(stopFields({ ...place, address: '' }, false, true),
    { location: '曼谷', title: '曼谷', category: undefined });
});

const enabled = { enabled: true, typing: true };
const photon = { features: [{
  properties: { name: 'Ramiro', city: 'Lisbon', osm_key: 'amenity', osm_value: 'restaurant' },
  geometry: { coordinates: [-9, 38] },
}] };
const rows = [{ display_name: 'Museum, Lisbon', category: 'tourism', type: 'museum', lat: '38', lon: '-9' }];
const memory = () => createCache({ async get() { return undefined; }, async set() {} });

test('reverse maps a single result and rejects missing addresses', () => {
  assert.deepEqual(mapReverse(rows[0]), [
    { name: 'Museum', address: 'Museum, Lisbon', lat: 38, lng: -9, category: '景点' },
  ]);
  assert.deepEqual(mapReverse({ error: 'No result' }), []);
  assert.deepEqual(mapReverse({ ...rows[0], name: 'Museum', display_name: '' }), []);
});

test('reverse shares the submit limit and caches by point and language', async () => {
  let time = 0;
  const urls: URL[] = [];
  const options = {
    allow: createLimiter(() => time), cache: memory(),
    request: async (url: RequestInfo | URL) => {
      urls.push(url as URL);
      return Response.json(urls.length === 1 ? rows : rows[0]);
    },
  };
  const search = createSearchClient(enabled, options);
  const picker = createSearchClient(enabled, options);
  const reverse = (lang = 'zh-CN') => new Promise<Place | undefined>(
    resolve => picker.reverse(38.1, -9, lang, resolve)
  );
  await new Promise<Place[]>(resolve => search.submit('Lisbon', resolve));
  time = 999;
  assert.equal(await reverse(), undefined);
  time = 1000;
  assert.equal((await reverse())?.address, 'Museum, Lisbon');
  assert.equal(urls[1].pathname, '/reverse');
  assert.deepEqual(Object.fromEntries(urls[1].searchParams), {
    format: 'jsonv2', lat: '38.1', lon: '-9', 'accept-language': 'zh-CN',
  });
  assert.equal((await reverse())?.name, 'Museum');
  assert.equal(await reverse('en'), undefined);
  assert.deepEqual(await new Promise<Place[]>(resolve => search.submit('Porto', resolve)), []);
  assert.equal(urls.length, 2);
});

test('category table', () => {
  for (const [key, value, expected] of [
    ['amenity', 'restaurant', '餐饮'], ['tourism', 'hotel', '住宿'],
    ['aeroway', 'aerodrome', '机场'], ['railway', 'station', '交通'],
    ['highway', 'bus_stop', '交通'], ['amenity', 'cafe', '咖啡馆'],
    ['tourism', 'attraction', '景点'], ['tourism', 'museum', '景点'],
    ['shop', 'books', '购物'], ['other', 'hotel', '其他'],
  ]) assert.equal(guessCategory(key, value), expected);
});

test('independent rolling limits include exact boundary times', () => {
  let time = 0;
  const allow = createLimiter(() => time);
  assert.equal(allow('nominatim'), true);
  for (const [i, start] of [0, 399, 400, 800, 1200, 1999, 2000].entries()) {
    time = start;
    assert.equal(allow('photon'), [0, 2, 3, 6].includes(i));
    if (time === 800) assert.equal(allow('nominatim'), false);
  }
  time = 1000;
  assert.equal(allow('nominatim'), true);
});

test('persistent cache survives recreation, storage errors fall back to memory', async () => {
  const saved = new Map<string, Place[]>();
  const storage = {
    async get(key: string) { return saved.get(key); },
    async set(key: string, value: Place[]) { saved.set(key, value); },
  };
  await createCache(storage).set('a', []);
  assert.deepEqual(await createCache(storage).get('a'), []);
  const fail = async () => { throw Error(); };
  const cache = createCache({ get: fail, set: fail });
  assert.equal(await cache.get('b'), undefined);
  await cache.set('b', []);
  assert.deepEqual(await cache.get('b'), []);
});

test('Photon suggests from two characters with CJK and three otherwise', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const queries: string[] = [];
  const client = createSearchClient(enabled, {
    cache: memory(), allow: () => true,
    request: async url => {
      queries.push((url as URL).searchParams.get('q')!);
      return Response.json(photon);
    },
  });
  const eligible = ['曼谷', 'かな', 'カナ', '서울', 'A谷', 'Ram'];
  for (const input of [' Ra ', '曼', '𠀀', ...eligible]) {
    client.suggest(input, () => {});
    t.mock.timers.tick(400);
    await flush();
  }
  assert.deepEqual(queries, eligible);
});

test('Enter submits one trimmed character to Nominatim and ignores blanks', async () => {
  const urls: URL[] = [];
  const client = createSearchClient(enabled, {
    cache: memory(), allow: () => true,
    request: async url => {
      urls.push(url as URL);
      return Response.json(rows);
    },
  });
  for (const input of [' ', ' A ']) {
    await new Promise<Place[]>(resolve => client.submit(input, resolve));
  }
  assert.equal(urls.length, 1);
  assert.equal(urls[0].hostname, 'nominatim.openstreetmap.org');
  assert.equal(urls[0].searchParams.get('q'), 'A');
});

test('debounce, abort stale results, map both providers and cache separately', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const urls: URL[] = [];
  let started!: () => void;
  const firstRequest = new Promise<void>(resolve => { started = resolve; });
  const signals: AbortSignal[] = [];
  const shown: Place[][] = [];
  const show = (places: Place[]) => shown.push(places);
  const client = createSearchClient(enabled, {
    cache: memory(), allow: () => true,
    request: async (url, options) => {
      urls.push(url as URL);
      started();
      signals.push(options!.signal!);
      return Response.json(urls.length < 3 ? photon : rows);
    },
  });
  for (const q of ['Ram', 'Rami', 'Ramir']) {
    client.suggest(q, show);
    t.mock.timers.tick(399);
  }
  await flush();
  assert.equal(urls.length, 0);
  t.mock.timers.tick(1);
  await firstRequest;
  client.suggest('里斯本', show);
  assert.equal(signals[0].aborted, true);
  t.mock.timers.tick(400);
  await flush();
  assert.equal(urls[0].searchParams.get('q'), 'Ramir');
  assert.equal(urls[1].searchParams.get('q'), '里斯本');
  assert.equal(urls[1].hostname, 'photon.komoot.io');
  assert.deepEqual(shown, [[{ name: 'Ramiro', address: 'Lisbon', lat: 38, lng: -9, category: '餐饮' }]]);
  client.submit('里斯本', show);
  await flush();
  client.submit(' 里斯本 ', show);
  await flush();
  assert.equal(urls.length, 3);
  assert.equal(urls[2].hostname, 'nominatim.openstreetmap.org');
  assert.equal(urls[2].searchParams.get('format'), 'jsonv2');
  assert.deepEqual(shown[1], [{ name: 'Museum', address: 'Museum, Lisbon', lat: 38, lng: -9, category: '景点' }]);
  assert.deepEqual(shown[2], shown[1]);
});

test('429 and network errors silence typing while submit still works', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  for (const status of [429, 0]) {
    let calls = 0;
    const client = createSearchClient(enabled, {
      cache: memory(), allow: createLimiter(),
      request: async url => {
        calls++;
        if (String(url).includes('nominatim')) return Response.json(rows);
        if (!status) throw Error();
        return new Response(null, { status });
      },
    });
    for (const q of ['Ram', 'Rami']) {
      client.suggest(q, places => assert.deepEqual(places, []));
      t.mock.timers.tick(400);
      await flush();
    }
    const result = await new Promise<Place[]>(resolve => client.submit('Ram', resolve));
    assert.equal(result.length, 1);
    assert.equal(calls, 2);
  }
});

test('demo, missing config, switches and short inputs', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  assert.deepEqual(await readSearchConfig(false, async () => assert.fail()), enabled);
  assert.deepEqual(await readSearchConfig(true, async () => undefined), enabled);
  for (const flags of [{ enabled: false }, { typing: false }, {}]) {
    const config = await readSearchConfig(true, async () => flags);
    const hosts: string[] = [];
    const client = createSearchClient(config, {
      cache: memory(), allow: () => true,
      request: async url => { hosts.push((url as URL).hostname); return Response.json(rows); },
    });
    for (const q of ['', ' Ra ', 'Ram']) {
      client.suggest(q, () => {});
      t.mock.timers.tick(400);
      await flush();
      client.submit(q, () => {});
      await flush();
    }
    assert.deepEqual(hosts, flags.enabled === false ? [] : flags.typing === false
      ? ['nominatim.openstreetmap.org', 'nominatim.openstreetmap.org']
      : ['nominatim.openstreetmap.org', 'photon.komoot.io', 'nominatim.openstreetmap.org']);
  }
});
