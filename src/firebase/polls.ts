import { addDoc, collection, doc, onSnapshot, orderBy, query, serverTimestamp, setDoc } from 'firebase/firestore';
import type { Member, Poll, PollChangeInput, PollVote, Trip } from '../types/trip';
import { buildRevivedPoll } from '../utils/shelf';
import { createOnce } from './shelfWrite';
import { listenForPolls } from './pollSync';
import { db } from './db';
import {
  changeToDocData, commentToDocData, pollToDocData, voteToDocData,
  type Author, type PollInput,
} from './pollData';

const polls = (tripId: string) => collection(db(), 'trips', tripId, 'polls');

export function subscribePolls(tripId: string, receive: Parameters<typeof listenForPolls>[1], fail: (code: string) => void) {
  return listenForPolls((path, next, error) => {
    const ref = collection(db(), 'trips', tripId, 'polls', ...path);
    const source = path[1] === 'comments' || path[1] === 'changes' ? query(ref, orderBy('createdAt')) : ref;
    return onSnapshot(source, { includeMetadataChanges: true }, snapshot => {
      next(snapshot.docs, !snapshot.metadata.fromCache && !snapshot.metadata.hasPendingWrites);
    }, err => error(err.code));
  }, receive, fail);
}

export async function createPoll(tripId: string, input: PollInput, proposer: Author, members: readonly Member[]) {
  const ref = await addDoc(polls(tripId), {
    ...pollToDocData(input, proposer, members), createdAt: serverTimestamp(),
  });
  return ref.id;
}

export async function revivePoll(trip: Trip, poll: Poll, author: Author) {
  const revived = buildRevivedPoll(poll, author.id, author.name);
  const created = await createOnce(doc(polls(trip.id), revived.id), {
    ...pollToDocData(revived, author, trip.members), createdAt: serverTimestamp(),
  });
  if (!created) return false;
  try {
    await castVote(trip.id, revived.id, author.id, 'yes');
    return true;
  } catch {
    return 'auto-vote-failed' as const;
  }
}

export function castVote(tripId: string, pollId: string, uid: string, choice: PollVote['choice']) {
  return setDoc(doc(polls(tripId), pollId, 'votes', uid), { ...voteToDocData(choice), votedAt: serverTimestamp() });
}

export function addPollChange(tripId: string, pollId: string, author: Author, input: PollChangeInput) {
  return addDoc(collection(polls(tripId), pollId, 'changes'), {
    ...changeToDocData(author, input), createdAt: serverTimestamp(),
  });
}

export function addComment(tripId: string, pollId: string, author: Author, content: string) {
  return addDoc(collection(polls(tripId), pollId, 'comments'), {
    ...commentToDocData(author, content), createdAt: serverTimestamp(),
  });
}
