import type { PastCompanion } from '../utils/ticket';

export function companionWrites<T>(person: PastCompanion, tripId: string, addedBy: string, joinedAt: T) {
  return {
    member: {
      displayName: person.name.trim().slice(0, 40), role: 'friend', avatarBg: person.avatarBg,
      joinedAt, addedBy, viaTripId: person.viaTripId,
    },
    pointer: { tripId, role: 'friend', joinedAt },
  };
}
