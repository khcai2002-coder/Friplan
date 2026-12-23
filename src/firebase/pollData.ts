import type { QueryDocumentSnapshot } from 'firebase/firestore';
import type { Member, Poll, PollChange, PollChangeInput, PollComment, PollVote, ProposalFields } from '../types/trip';

type Snapshot = Pick<QueryDocumentSnapshot, 'id' | 'data'>;
export type PollInput = ProposalFields & Pick<Poll, 'revivedFrom'>;
export type Author = Pick<Member, 'id' | 'name'>;

function millis(value: unknown): number {
  return value && typeof value === 'object' && 'toMillis' in value && typeof value.toMillis === 'function'
    ? value.toMillis() : 0;
}

function readProposal(data: ReturnType<Snapshot['data']>): ProposalFields {
  const {
    day = 1, time = '', title = '', location = '', description = '', costName = '', costAmount = 0,
    currency = 'EUR', lat = 0, lng = 0, category = '其他',
  } = data;
  return { day, time, title, location, description, costName, costAmount, currency, lat, lng, category };
}

export function pollDocToPoll(snapshot: Snapshot): Poll {
  const data = snapshot.data({ serverTimestamps: 'estimate' });
  const { proposerUid = '', proposerName = '', memberCount = 1, createdAt, revivedFrom } = data;
  return {
    ...(revivedFrom !== undefined && { revivedFrom }),
    id: snapshot.id, ...readProposal(data), proposerId: proposerUid, proposerName, memberCount, createdAt: millis(createdAt),
  };
}

export function pollToDocData(input: PollInput, proposer: Author, members: readonly Member[]) {
  return {
    ...readProposal(input),
    ...(input.revivedFrom !== undefined && { revivedFrom: input.revivedFrom }),
    proposerUid: proposer.id, proposerName: proposer.name, memberCount: members.length,
  };
}

export function changeToDocData(author: Author, input: PollChangeInput) {
  const by = { byUid: author.id, byName: author.name };
  const { kind } = input;
  if (kind === 'cancel') return { kind, ...by };
  if (kind === 'edit') return { kind, ...by, ...readProposal(input) };
  throw new Error('Invalid poll change');
}

export function changeDocToChange(snapshot: Snapshot): PollChange {
  const data = snapshot.data({ serverTimestamps: 'estimate' });
  const { kind, byUid = '', byName = '', createdAt } = data;
  const meta = { id: snapshot.id, byUid, byName, createdAt: millis(createdAt) };
  if (kind === 'cancel') return { kind, ...meta };
  if (kind === 'edit') return { kind, ...meta, ...readProposal(data) };
  throw new Error('Invalid poll change');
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
