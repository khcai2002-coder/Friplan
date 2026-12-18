import { addDoc, collection, doc, onSnapshot, orderBy, query, serverTimestamp, setDoc } from 'firebase/firestore';
import type { LocalPoll, Member, PollVote } from '../types/trip';
import { db } from './db';
import {
  commentDocToComment, commentToDocData, pollDocToPoll, pollToDocData, voteDocToVote, voteToDocData,
  type Author, type PollInput,
} from './pollData';

const polls = (tripId: string) => collection(db(), 'trips', tripId, 'polls');

export function subscribePolls(tripId: string, receive: (polls: LocalPoll[]) => void, fail: () => void) {
  const entries = new Map<string, { poll: LocalPoll; votesReady: boolean; stop: () => void }>();
  let stopped = false;
  function stop() {
    if (stopped) return;
    stopped = true;
    unsubscribe();
    for (const entry of entries.values()) entry.stop();
    entries.clear();
  }
  function onError() {
    if (stopped) return;
    stop();
    fail();
  }
  function publish() {
    // A missing first vote snapshot must not make a resolved poll appear open.
    const ready = [...entries.values()].filter(entry => entry.votesReady);
    receive(ready.map(entry => entry.poll).sort((a, b) => b.createdAt - a.createdAt));
  }

  const unsubscribe = onSnapshot(polls(tripId), snapshot => {
    for (const { type, doc: parent } of snapshot.docChanges()) {
      const current = entries.get(parent.id);
      if (type === 'removed') {
        current?.stop();
        entries.delete(parent.id);
        continue;
      }
      const poll = pollDocToPoll(parent);
      if (current) {
        current.poll = { ...current.poll, ...poll };
        continue;
      }
      const entry = {
        poll: { ...poll, votes: {}, comments: [] } as LocalPoll,
        votesReady: false,
        stop: () => { stopVotes(); stopComments(); },
      };
      entries.set(parent.id, entry);
      const stopVotes = onSnapshot(collection(parent.ref, 'votes'), votes => {
        const byUid = Object.fromEntries(votes.docs.map(vote => [vote.id, voteDocToVote(vote)]));
        entry.poll = { ...entry.poll, votes: byUid };
        entry.votesReady = true;
        publish();
      }, onError);
      const comments = query(collection(parent.ref, 'comments'), orderBy('createdAt'));
      const stopComments = onSnapshot(comments, snapshot => {
        entry.poll = { ...entry.poll, comments: snapshot.docs.map(commentDocToComment) };
        publish();
      }, onError);
    }
    publish();
  }, onError);
  return stop;
}

export async function createPoll(tripId: string, input: PollInput, proposer: Author, members: readonly Member[]) {
  const ref = await addDoc(polls(tripId), {
    ...pollToDocData(input, proposer, members), createdAt: serverTimestamp(),
  });
  return ref.id;
}

export function castVote(tripId: string, pollId: string, uid: string, choice: PollVote['choice']) {
  return setDoc(doc(polls(tripId), pollId, 'votes', uid), { ...voteToDocData(choice), votedAt: serverTimestamp() });
}

export function addComment(tripId: string, pollId: string, author: Author, content: string) {
  return addDoc(collection(polls(tripId), pollId, 'comments'), {
    ...commentToDocData(author, content), createdAt: serverTimestamp(),
  });
}
