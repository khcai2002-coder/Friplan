import { cacheKind, oldestToRemove } from './cache-rules.js';

const scope = self.registration.scope;
const prefix = 'friplan:' + scope + ':';
const names = Object.fromEntries(['shell', 'fonts', 'images', 'map'].map(kind =>
  [kind, prefix + kind + ':v1']));

self.addEventListener('install', event => {
  event.waitUntil(caches.open(names.shell).then(cache => cache.add(new Request(scope, { cache: 'reload' }))));
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) {
      if (name.startsWith(prefix) && !Object.values(names).includes(name)) await caches.delete(name);
    }
    await self.clients.claim();
  })());
});

let mapEntries;
let mapWrites = Promise.resolve();
const sizeHeader = 'x-friplan-bytes';

async function storeMap(cache, request, response) {
  // Store decoded size on the cache key only. Never send it over the network.
  mapEntries ??= (await cache.keys()).map(key => ({
    key, size: Number(key.headers.get(sizeHeader)),
  }));
  if (mapEntries.some(entry => entry.key.url === request.url)) return;
  const size = (await response.clone().arrayBuffer()).byteLength;
  if (size > 150_000_000) return;
  const remove = oldestToRemove(mapEntries, size);
  for (let i = 0; i < remove; i++) {
    await cache.delete(mapEntries[0].key);
    mapEntries.shift();
  }
  const headers = new Headers(request.headers);
  headers.set(sizeHeader, String(size));
  const key = new Request(request.url, { headers });
  await cache.put(key, response);
  mapEntries.push({ key, size });
}

async function load(request, kind) {
  const html = kind === 'html';
  const cache = await caches.open(html ? names.shell : names[kind]).catch(() => null);
  const key = html ? scope : request;
  const cached = await cache?.match(key).catch(() => null);
  if (cached && !html) return { response: cached };

  let response;
  try {
    response = await fetch(request);
  } catch (error) {
    if (cached) return { response: cached };
    throw error;
  }
  if (html && cached && response.status >= 500) return { response: cached };
  if (!cache || response.status !== 200 || response.redirected) return { response };
  const copy = response.clone();
  if (kind === 'map') {
    // Serialize eviction and insertion across concurrent tile downloads.
    mapWrites = mapWrites.then(() => storeMap(cache, request, copy)).catch(() => {
      mapEntries = undefined;
    });
    return { response, write: mapWrites };
  }
  return { response, write: cache.put(key, copy).catch(() => {}) };
}

self.addEventListener('fetch', event => {
  const kind = cacheKind(event.request, scope);
  if (!kind) return;
  const result = load(event.request, kind);
  event.respondWith(result.then(item => item.response));
  event.waitUntil(result.then(item => item.write, () => {}));
});

// The first page loaded before registration. Recover only local resources it used.
self.addEventListener('message', event => {
  if (event.data?.type !== 'first-load' || !event.source?.url?.startsWith(scope)) return;
  event.waitUntil(Promise.all(event.data.urls.map(async url => {
    if (!url.startsWith(scope)) return;
    const request = new Request(url, { cache: 'force-cache' });
    const kind = cacheKind(request, scope);
    if (kind) await (await load(request, kind)).write;
  })));
});
