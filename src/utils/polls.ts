import type { ItineraryItem, LegacyPoll, LocalPoll, Poll, PollProposal, PollStatus, PollVote } from '../types/trip';

const DAY = 24 * 60 * 60 * 1000;

export function getMajorityThreshold(memberCount: number): number {
  return Math.max(1, Math.floor(memberCount / 2) + 1);
}

function inVotingWindow({ votedAt }: PollVote, createdAt: number) {
  return votedAt >= createdAt && votedAt < createdAt + DAY;
}

// One current vote per member, keyed by voter ID. All times are Unix milliseconds.
export function evaluatePoll(
  poll: Pick<Poll, 'createdAt' | 'memberCount'>,
  votes: Readonly<Record<string, PollVote>>,
  now: number
) {
  const deadline = poll.createdAt + DAY;
  const remainingMs = Math.max(0, deadline - now);
  const threshold = getMajorityThreshold(poll.memberCount);
  let yes = 0;
  let no = 0;
  for (const vote of Object.values(votes)) {
    if (!inVotingWindow(vote, poll.createdAt)) continue;
    if (vote.choice === 'yes') yes++;
    else no++;
  }
  // A decision reached within the window survives the deadline.
  let status: PollStatus = 'active';
  if (yes >= threshold) status = 'adopted';
  else if (poll.memberCount - no < threshold) status = 'rejected';
  else if (!remainingMs) status = 'expired';
  return { status, yes, no, remainingMs };
}

export function buildAdoptedItem(poll: Poll): ItineraryItem {
  const { day, time, title, location, description, costName, costAmount, currency, lat, lng, category, icon } = poll;
  return {
    id: `poll-${poll.id}`, day, time, title, location, description,
    costName: costName ?? '', costAmount, currency, lat, lng, category, icon,
    confirmed: true, createdBy: poll.proposerName, fromPollId: poll.id,
  };
}

export function mergeAdoptedItems(items: ItineraryItem[], polls: PollProposal[]) {
  const byId = new Map(items.map(item => [item.id, item]));
  for (const poll of polls) {
    if (poll.status !== 'adopted') continue;
    const item = buildAdoptedItem(poll);
    if (!byId.has(item.id)) byId.set(item.id, item);
  }
  return [...byId.values()];
}

export function presentPoll(poll: LocalPoll, now: number): PollProposal {
  const { status, remainingMs } = evaluatePoll(poll, poll.votes, now);
  const minutes = Math.ceil(remainingMs / 60000);
  const ids = Object.keys(poll.votes).filter(id => inVotingWindow(poll.votes[id], poll.createdAt));
  return {
    ...poll, status: poll.votesPending ? 'loading' : status,
    remainingHours: Math.floor(minutes / 60), remainingMinutes: minutes % 60,
    yesVoterIds: ids.filter(id => poll.votes[id].choice === 'yes'),
    noVoterIds: ids.filter(id => poll.votes[id].choice === 'no'),
  };
}

// Seed data and older demo saves only have a countdown and voter lists.
export function restorePoll(poll: LegacyPoll | LocalPoll, memberCount: number, now: number) {
  if ('votes' in poll) return presentPoll(poll, now);
  const createdAt = now - DAY + (poll.remainingHours * 60 + poll.remainingMinutes) * 60000;
  const votes: Record<string, PollVote> = {};
  for (const id of poll.yesVoterIds) votes[id] = { choice: 'yes', votedAt: createdAt };
  for (const id of poll.noVoterIds) votes[id] = { choice: 'no', votedAt: createdAt };
  return presentPoll({ ...poll, createdAt, memberCount, votes }, now);
}
