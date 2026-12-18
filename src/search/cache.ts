import type { Place } from './providers.ts';

interface Storage {
  get(key: string): Promise<Place[] | undefined>;
  set(key: string, value: Place[]): Promise<void>;
}

function indexedStorage(): Storage {
  let connection: Promise<IDBDatabase> | undefined;
  function open() {
    return connection ??= new Promise((resolve, reject) => {
      const request = indexedDB.open('friplan-search', 1);
      request.onupgradeneeded = () => request.result.createObjectStore('places');
      request.onsuccess = () => resolve(request.result);
      request.onerror = request.onblocked = () => reject();
    });
  }
  return {
    async get(key) {
      const db = await open();
      return new Promise((resolve, reject) => {
        const request = db.transaction('places').objectStore('places').get(key);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject();
      });
    },
    async set(key, value) {
      const db = await open();
      return new Promise<void>((resolve, reject) => {
        const tx = db.transaction('places', 'readwrite');
        tx.oncomplete = () => resolve();
        tx.onabort = () => reject();
        tx.objectStore('places').put(value, key);
      });
    },
  };
}

export function createCache(storage = indexedStorage()): Storage {
  const memory = new Map<string, Place[]>();
  return {
    async get(key) {
      return memory.get(key) ?? storage.get(key).catch(() => undefined);
    },
    async set(key, value) {
      memory.set(key, value);
      await storage.set(key, value).catch(() => {});
    },
  };
}
