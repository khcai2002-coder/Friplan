export function cacheKind(request, scope) {
  if (request.method !== 'GET' || request.headers.has('authorization') || request.headers.has('range')) return;
  const url = new URL(request.url);
  if (url.origin === 'https://tiles.openfreemap.org' &&
      /^\/(planet|fonts|styles|sprites)(\/|$)/.test(url.pathname)) return 'map';
  if (!url.href.startsWith(scope)) return;
  const path = url.pathname.slice(new URL(scope).pathname.length);
  if (request.mode === 'navigate' && (path === '' || path === 'index.html')) return 'html';
  if (path === 'map-style/paper.json') return 'map';
  if (!/^assets\/[^/]+-[\w-]{8}\.(m?js|css|woff2|jpg)$/.test(path)) return;
  if (path.endsWith('.woff2')) return 'fonts';
  if (/^assets\/cover_.*\.jpg$/.test(path)) return 'images';
  if (/\.(m?js|css)$/.test(path)) return 'shell';
}

// Cache.keys() preserves insertion order, including after a worker restart.
export function oldestToRemove(entries, incoming, maxCount = 3000, maxBytes = 150_000_000) {
  let bytes = incoming;
  for (const entry of entries) bytes += entry.size;
  let count = 0;
  while (count < entries.length && (entries.length - count >= maxCount || bytes > maxBytes)) {
    bytes -= entries[count++].size;
  }
  return count;
}
