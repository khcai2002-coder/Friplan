import test from 'node:test';
import assert from 'node:assert/strict';
import { cacheKind, oldestToRemove } from '../../public/cache-rules.js';

const scope = 'https://example.org/Friplan/';
function classify(path: string, mode = 'cors', method = 'GET', headers = {}) {
  return cacheKind({ url: new URL(path, scope).href, mode, method, headers: new Headers(headers) }, scope);
}

test('only app navigations and built resources within the Pages base qualify', () => {
  assert.equal(classify('?autostart=1', 'navigate'), 'html');
  assert.equal(classify('index.html', 'navigate'), 'html');
  assert.equal(classify('assets/index-CqUMjWYH.css'), 'shell');
  assert.equal(classify('assets/maplibre-gl-worker-Cz3vIE41.mjs'), 'shell');
  assert.equal(classify('assets/noto-sans-sc-123-400-normal-D8_1Nw6V.woff2'), 'fonts');
  assert.equal(classify('assets/cover_lisbon-JvtK0XcH.jpg'), 'images');
  assert.equal(classify('/assets/index-12345678.js'), undefined);
  assert.equal(classify('assets/private.jpg'), undefined);
  assert.equal(classify('__/auth/handler', 'navigate'), undefined);
});

test('allow the paper style and OpenFreeMap resources only for public GETs', () => {
  const tiles = 'https://tiles.openfreemap.org/';
  assert.equal(classify('map-style/paper.json'), 'map');
  for (const path of ['planet', 'planet/v1/4/5/6.pbf', 'fonts/Noto%20Sans/0-255.pbf',
    'styles/liberty', 'sprites/ofm@2x.png']) {
    assert.equal(classify(tiles + path), 'map');
  }
  assert.equal(classify(tiles + 'planet', 'cors', 'POST'), undefined);
  assert.equal(classify(tiles + 'planet', 'cors', 'GET', { authorization: 'test' }), undefined);
  for (const url of ['https://tiles.openfreemap.org.example.org/planet',
    'https://firestore.googleapis.com/v1/projects', 'https://identitytoolkit.googleapis.com/v1/accounts',
    'https://example.firebaseapp.com/__/auth/handler', 'https://nominatim.openstreetmap.org/search',
    'https://photon.komoot.io/api/', 'search?q=test']) {
    assert.equal(classify(url), undefined);
  }
});

test('make room for an incoming tile by evicting the oldest prefix under both caps', () => {
  const entries = [{ size: 2 }, { size: 4 }, { size: 3 }];
  assert.equal(oldestToRemove(entries, 1, 4, 10), 0);
  assert.equal(oldestToRemove(entries, 1, 3, 10), 1);
  assert.equal(oldestToRemove(entries, 6, 4, 10), 2);
  assert.equal(oldestToRemove(entries, 10, 3, 10), 3);
});
