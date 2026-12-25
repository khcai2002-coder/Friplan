import type { QueryDocumentSnapshot } from 'firebase/firestore';
import type { Trip } from '../types/trip';
import { departedMembers, isHistoryTrip } from '../utils/tripRules.ts';

type Snapshot = Pick<QueryDocumentSnapshot, 'id' | 'data'>;

export function isTripAccessLost(code: string) {
  return code === 'permission-denied' || code === 'not-found';
}

export class RemovedFromTripError extends Error {
  constructor() {
    super('Removed from trip by organizer');
    this.name = 'RemovedFromTripError';
  }
}

export function isRemovedByOrganizer(
  tombstone: { by?: unknown; rejoinAllowed?: unknown } | undefined,
  uid: string,
): boolean {
  if (!tombstone) return false;
  if (tombstone.rejoinAllowed === true) return false;
  return typeof tombstone.by !== 'string' || !tombstone.by || tombstone.by !== uid;
}

export function generateInviteToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  return btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_');
}

export function isAlbumUrl(value: unknown): value is string {
  if (typeof value !== 'string' || value.length > 500 || !/^https?:\/\/[^\s/]+\S*$/.test(value)) return false;
  try {
    return !!new URL(value).hostname;
  } catch {
    return false;
  }
}

export function docToTrip(
  tripDoc: Snapshot, memberDocs: Snapshot[], inviteToken: string, now = new Date(), removedDocs: Snapshot[] = []
): Trip {
  const { title, destination, startDate, endDate, daysCount, status, coverImage, albumUrl, albumLabel,
    endedAt, deleting } = tripDoc.data();
  // Compare calendar dates in the user's timezone without daylight-saving offsets.
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const days = (Date.parse(startDate) - today) / 86_400_000;
  const isHistory = isHistoryTrip({ status, endDate }, now);
  const countdownLabel = isHistory
    ? '旅程已结束'
    : days > 0 ? `还有 ${days} 天出发` : '旅途中';

  return {
    id: tripDoc.id, title, destination, startDate, endDate, daysCount, status, countdownLabel,
    isHistory, departed: departedMembers(removedDocs),
    ...(typeof endedAt?.toMillis === 'function' && { endedAt: endedAt.toMillis() }),
    ...(deleting === true && { deleting: true }),
    coverImage: coverImage || '', inviteCode: inviteToken,
    albumUrl: isAlbumUrl(albumUrl) ? albumUrl : '',
    albumLabel: typeof albumLabel === 'string' && albumLabel.length <= 500 ? albumLabel : '',
    members: memberDocs.map(member => {
      const { displayName, role, avatarBg, joinedAt } = member.data();
      return {
        id: member.id, role,
        ...(typeof joinedAt?.toMillis === 'function' && { joinedAt: joinedAt.toMillis() }),
        name: typeof displayName === 'string' && displayName.trim() ? displayName.trim() : '旅伴',
        avatarBg: avatarBg || '#5A7D66', mockEmail: '',
      };
    }),
    items: [], costs: [], polls: [], memos: [],
  };
}
