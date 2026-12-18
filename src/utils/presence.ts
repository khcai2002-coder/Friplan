export function countOnline(lastSeen: number[], now: number): number {
  return lastSeen.filter(time => time <= now + 300_000 && time >= now - 120_000).length;
}
