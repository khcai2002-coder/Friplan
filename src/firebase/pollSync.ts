import type { LocalPoll } from '../types/trip';
import { changeDocToChange, commentDocToComment, pollDocToPoll, voteDocToVote } from './pollData.ts';

type Snapshot = Parameters<typeof pollDocToPoll>[0];
export type Watch = (
  path: [] | [string, 'votes' | 'comments' | 'changes'],
  next: (docs: Snapshot[], synced: boolean) => void,
  error: (code: string) => void,
) => () => void;

type Entry = {
  poll: LocalPoll;
  votesSynced: boolean;
  commentsSynced: boolean;
  changesSynced: boolean;
  stop: () => void;
};

export function listenForPolls(watch: Watch, receive: (polls: LocalPoll[], synced: boolean) => void, fail: (code: string) => void) {
  let retries = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let disconnect: () => void;

  function connect() {
    const entries = new Map<string, Entry>();
    let parentsSynced = false;
    let stopped = false;
    function publish() {
      if (stopped) return;
      const rows = [...entries.values()];
      receive(rows.map(row => row.poll).sort((a, b) => b.createdAt - a.createdAt),
        parentsSynced && rows.every(row => row.votesSynced && row.commentsSynced && row.changesSynced));
    }
    function onError(code: string) {
      if (stopped) return;
      disconnect();
      fail(code);
      if (retries < 3) {
        retries++;
        timer = setTimeout(connect, 5000);
      }
    }

    const stopParents = watch([], (docs, synced) => {
      if (stopped) return;
      parentsSynced = synced;
      const ids = new Set(docs.map(doc => doc.id));
      for (const [id, entry] of entries) {
        if (!ids.has(id)) {
          entry.stop();
          entries.delete(id);
        }
      }
      for (const doc of docs) {
        const poll = pollDocToPoll(doc);
        const current = entries.get(doc.id);
        if (current) {
          current.poll = { ...current.poll, ...poll };
          continue;
        }
        // Publish the proposal immediately, without presenting unknown votes as zero.
        const entry: Entry = {
          poll: { ...poll, votes: {}, votesPending: true, comments: [], changesPending: true },
          votesSynced: false,
          commentsSynced: false,
          changesSynced: false,
          stop: () => { stopVotes(); stopComments(); stopChanges(); },
        };
        entries.set(doc.id, entry);
        const stopVotes = watch([doc.id, 'votes'], (docs, synced) => {
          const votes = Object.fromEntries(docs.map(vote => [vote.id, voteDocToVote(vote)]));
          entry.votesSynced = synced;
          entry.poll = { ...entry.poll, votes, votesPending: entry.poll.votesPending && !synced };
          publish();
        }, onError);
        const stopComments = watch([doc.id, 'comments'], (docs, synced) => {
          entry.commentsSynced = synced;
          entry.poll = { ...entry.poll, comments: docs.map(commentDocToComment) };
          publish();
        }, onError);
        const stopChanges = watch([doc.id, 'changes'], (docs, synced) => {
          entry.changesSynced = synced;
          entry.poll = { ...entry.poll, changes: docs.map(changeDocToChange), changesPending: entry.poll.changesPending && !synced };
          publish();
        }, onError);
      }
      publish();
    }, onError);
    disconnect = () => {
      if (stopped) return;
      stopped = true;
      stopParents();
      for (const entry of entries.values()) entry.stop();
      entries.clear();
    };
  }
  connect();
  return () => {
    clearTimeout(timer);
    disconnect();
  };
}
