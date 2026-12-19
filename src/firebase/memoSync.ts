import type { MemoItem } from '../types/trip';
import { doneDocToUid, memoDocToMemo, privateMemoDocToMemo } from './memoData.ts';

type Snapshot = Parameters<typeof memoDocToMemo>[0];
type Watch = (path: string[], next: (docs: Snapshot[]) => void, error: (code: string) => void) => () => void;

export function listenForMemos(watch: Watch, uid: string, receive: (rows: MemoItem[]) => void, fail: (code: string) => void) {
  const entries = new Map<string, { memo: MemoItem; stop: () => void }>();
  let personal: MemoItem[] = [];

  function publish() {
    receive([...personal, ...Array.from(entries.values(), entry => entry.memo)]
      .sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0)));
  }

  // Retry only the failed stream so other memos keep updating.
  function listen(path: string[], next: (docs: Snapshot[]) => void) {
    let stopped = false;
    let retries = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let unsubscribe: () => void;
    function connect() {
      unsubscribe = watch(path, docs => {
        if (!stopped) next(docs);
      }, code => {
        if (stopped) return;
        if (retries++ < 3) timer = setTimeout(connect, 5000);
        fail(code);
      });
    }
    connect();
    return () => {
      stopped = true;
      clearTimeout(timer);
      unsubscribe();
    };
  }

  const stopPrivate = listen(['privateMemos', uid, 'items'], docs => {
    personal = docs.map(doc => privateMemoDocToMemo(doc, uid));
    publish();
  });
  const stopPublic = listen(['memos'], docs => {
    const ids = new Set(docs.map(doc => doc.id));
    for (const [id, entry] of entries) {
      if (!ids.has(id)) {
        entry.stop();
        entries.delete(id);
      }
    }
    for (const doc of docs) {
      const memo = memoDocToMemo(doc);
      const current = entries.get(doc.id);
      if (current) {
        current.memo = { ...memo, doneBy: current.memo.doneBy };
        continue;
      }
      const stop = listen(['memos', doc.id, 'done'], ticks => {
        const entry = entries.get(doc.id);
        if (!entry) return;
        entry.memo = { ...entry.memo, doneBy: ticks.map(doneDocToUid) };
        publish();
      });
      entries.set(doc.id, { memo, stop });
    }
    publish();
  });
  return () => {
    stopPublic();
    stopPrivate();
    for (const entry of entries.values()) entry.stop();
    entries.clear();
  };
}
