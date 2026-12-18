import { createCache } from './cache.ts';
import { fetchPlaces, type Place, type Provider } from './providers.ts';

async function readFirestore() {
  const { db } = await import('../firebase/config.ts');
  const { doc, getDoc } = await import('firebase/firestore');
  return (await getDoc(doc(db(), 'config', 'search'))).data();
}

export async function readSearchConfig(realMode: boolean, read = readFirestore) {
  const data = realMode ? await read() : undefined;
  const enabled = data?.enabled !== false;
  return { enabled, typing: enabled && data?.typing !== false };
}

export function createLimiter(now = Date.now) {
  let lastSubmit = -Infinity;
  let typing: number[] = [];
  return (provider: Provider) => {
    const time = now();
    if (provider !== 'photon') {
      if (time - lastSubmit < 1000) return false;
      lastSubmit = time;
    } else {
      typing = typing.filter(start => time - start < 2000);
      if (typing.length >= 3 || time - typing[typing.length - 1] < 400) return false;
      typing.push(time);
    }
    return true;
  };
}

const sharedLimit = createLimiter();
const sharedCache = createCache();

const cjk = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u;

export function createSearchClient(
  config: { enabled: boolean; typing: boolean },
  { request = fetch, allow = sharedLimit, cache = sharedCache } = {},
) {
  let quiet = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let active: AbortController | undefined;

  function cancel() {
    clearTimeout(timer);
    active?.abort();
  }

  function search(provider: Provider, input: string, show: (results: Place[]) => void) {
    cancel();
    const query = input.trim();
    const typing = provider === 'photon';
    const minimum = typing ? (cjk.test(query) ? 2 : 3) : 1;
    if (!config.enabled || [...query].length < minimum || (typing && (!config.typing || quiet))) {
      show([]);
      return;
    }
    active = new AbortController();
    const { signal } = active;
    async function run() {
      const key = provider + ':' + query;
      let results = await cache.get(key);
      if (signal.aborted) return;
      if (!results && allow(provider)) {
        try {
          results = await fetchPlaces(provider, query, signal, request);
          if (!signal.aborted) void cache.set(key, results);
        } catch {
          if (typing && !signal.aborted) quiet = true;
        }
      }
      if (!signal.aborted) show(results ?? []);
    }
    if (typing) timer = setTimeout(run, 400);
    else void run();
  }

  return {
    cancel,
    reverse(lat: number, lng: number, language: string, show: (place?: Place) => void) {
      const params = new URLSearchParams({ lat: String(lat), lon: String(lng), 'accept-language': language });
      search('reverse', params.toString(), results => show(results[0]));
    },
    suggest: (input: string, show: (results: Place[]) => void) => search('photon', input, show),
    submit: (input: string, show: (results: Place[]) => void) => search('nominatim', input, show),
  };
}
