import type { Member, Trip } from '../types/trip';
import { canAddCompanion, companionKey, type PastCompanion } from '../utils/ticket.ts';

const avatarColors = ['#B85E47', '#5C7756', '#C98B4B', '#6B584C', '#9B6B56'];

export function addDemoCompanions(trip: Trip, people: PastCompanion[]): Trip {
  if (!canAddCompanion(trip)) return trip;
  const known = new Set([...trip.members, ...trip.departed].map(companionKey));
  const members: Member[] = [...trip.members];
  for (const { key, name, avatarBg } of people) {
    if (known.has(key)) continue;
    known.add(key);
    members.push({
      id: 'demo/' + key, name, role: 'friend', mockEmail: '',
      avatarBg: avatarBg || avatarColors[members.length % avatarColors.length],
    });
  }
  return { ...trip, members };
}

export function deleteDemoTrip(trips: Trip[], id: string) {
  return trips.filter(trip => trip.id !== id);
}

export function endDemoTrip(trip: Trip): Trip {
  return { ...trip, status: 'locked', countdownLabel: '旅程已结束', isHistory: true };
}
