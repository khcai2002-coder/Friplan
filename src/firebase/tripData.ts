import type { QueryDocumentSnapshot } from 'firebase/firestore';
import type { Trip } from '../types/trip';

type Snapshot = Pick<QueryDocumentSnapshot, 'id' | 'data'>;

export function generateInviteToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  return btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_');
}

export function docToTrip(
  tripDoc: Snapshot, memberDocs: Snapshot[], inviteToken: string, now = new Date()
): Trip {
  const { title, destination, startDate, endDate, daysCount, status, coverImage } = tripDoc.data();
  // Compare calendar dates in the user's timezone without daylight-saving offsets.
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const days = (Date.parse(startDate) - today) / 86_400_000;
  const countdownLabel = status === 'locked' || Date.parse(endDate) < today
    ? '旅程已结束'
    : days > 0 ? `还有 ${days} 天出发` : '旅途中';

  return {
    id: tripDoc.id, title, destination, startDate, endDate, daysCount, status, countdownLabel,
    coverImage: coverImage || '', albumUrl: '', albumLabel: '', inviteCode: inviteToken,
    members: memberDocs.map(member => {
      const { displayName, role, avatarBg } = member.data();
      return {
        id: member.id, role,
        name: typeof displayName === 'string' && displayName.trim() ? displayName.trim() : '旅伴',
        avatarBg: avatarBg || '#5A7D66', mockEmail: '',
      };
    }),
    items: [], polls: [], memos: [],
  };
}
