import type { QueryDocumentSnapshot } from 'firebase/firestore';
import type { Member, Poll, PollComment, PollVote } from '../types/trip';

type Snapshot = Pick<QueryDocumentSnapshot, 'id' | 'data'>;
export type PollInput = Omit<Poll, 'id' | 'createdAt' | 'memberCount' | 'proposerId' | 'proposerName'>;
export type Author = Pick<Member, 'id' | 'name'>;

function millis(value: unknown): number {
  return value && typeof value === 'object' && 'toMillis' in value && typeof value.toMillis === 'function'
    ? value.toMillis() : 0;
}

export function pollDocToPoll(snapshot: Snapshot): Poll {
  const {
    day = 1, time = '', title = '', location = '', description = '', costName = '', costAmount = 0,
    currency = 'EUR', lat = 0, lng = 0, category = '其他', proposerUid = '', proposerName = '',
    memberCount = 1, createdAt,
  } = snapshot.data({ serverTimestamps: 'estimate' });
  return {
    id: snapshot.id, day, time, title, location, description, costName, costAmount, currency, lat, lng,
    category, proposerId: proposerUid, proposerName, memberCount, createdAt: millis(createdAt),
  };
}

export function pollToDocData(input: PollInput, proposer: Author, members: readonly Member[]) {
  const { day, time, title, location, description, costName = '', costAmount, currency, lat, lng, category } = input;
  return {
    day, time, title, location, description, costName, costAmount, currency, lat, lng, category,
    proposerUid: proposer.id, proposerName: proposer.name, memberCount: members.length,
  };
}

export function voteDocToVote(snapshot: Snapshot): PollVote {
  const { choice, votedAt } = snapshot.data({ serverTimestamps: 'estimate' });
  return { ...voteToDocData(choice), votedAt: millis(votedAt) };
}

export function voteToDocData(choice: PollVote['choice']) {
  if (choice !== 'yes' && choice !== 'no') throw new Error('Invalid vote');
  return { choice };
}

function capped(content: string) {
  return Array.from(content).slice(0, 500).join('');
}

export function commentDocToComment(snapshot: Snapshot): PollComment {
  const { authorUid = '', authorName = '', content = '', createdAt } = snapshot.data({ serverTimestamps: 'estimate' });
  return { id: snapshot.id, authorId: authorUid, authorName, content: capped(content), createdAt: millis(createdAt) };
}

export function commentToDocData(author: Author, content: string) {
  return { authorUid: author.id, authorName: author.name, content: capped(content) };
}
