type CompanionProfile = { displayName: string; avatarBg: string; viaTripId: string };

export function companionWrites<T>(profile: CompanionProfile, tripId: string, addedBy: string, joinedAt: T) {
  return {
    member: {
      displayName: profile.displayName, role: 'friend', avatarBg: profile.avatarBg,
      joinedAt, addedBy, viaTripId: profile.viaTripId,
    },
    pointer: { tripId, role: 'friend', joinedAt },
  };
}
