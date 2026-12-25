import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

type HeaderEntry = { key: string; value: string };
type HeaderRule = { source: string; headers: HeaderEntry[] };
type FirebaseJson = {
  hosting?: {
    public?: string;
    ignore?: string[];
    rewrites?: unknown;
    headers?: HeaderRule[];
  };
};

function cacheControlFor(rules: HeaderRule[], source: string): string | undefined {
  const rule = rules.find(entry => entry.source === source);
  return rule?.headers.find(header => header.key.toLowerCase() === 'cache-control')?.value;
}

test('firebase.json configures Hosting only with expected public dir and cache headers', () => {
  const raw = readFileSync(new URL('../firebase.json', import.meta.url), 'utf8');
  const config = JSON.parse(raw) as FirebaseJson;

  assert.deepEqual(Object.keys(config), ['hosting']);
  const hosting = config.hosting!;
  assert.equal(hosting.public, 'dist');
  assert.equal(hosting.rewrites, undefined);

  const rules = hosting.headers ?? [];
  const assetsCache = cacheControlFor(rules, '/assets/**') ?? '';
  assert.match(assetsCache, /\bmax-age=31536000\b/);
  assert.match(assetsCache, /\bimmutable\b/);

  for (const source of ['/', '/index.html', '/sw.js', '/cache-rules.js', '/version.json', '/map-style/**']) {
    assert.equal(cacheControlFor(rules, source), 'no-cache', `expected no-cache for ${source}`);
  }
});

test('.firebaserc points the default project to friplan', () => {
  const raw = readFileSync(new URL('../.firebaserc', import.meta.url), 'utf8');
  const rc = JSON.parse(raw) as { projects?: Record<string, string> };
  assert.equal(rc.projects?.default, 'friplan');
});
