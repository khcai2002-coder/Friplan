import { adjacentPlannerDay } from './desk.ts';
import { shelfGroups, type ShelfEntry } from './shelf.ts';

const headings = {
  deleted: '已删除', voteFailed: '投票没通过', cancelledAfterVote: '通过后取消', outOfRange: '不在日期内',
};

export function shelfSections(trip: Parameters<typeof shelfGroups>[0]) {
  const groups = shelfGroups(trip);
  return (Object.keys(headings) as ShelfEntry['group'][])
    .filter(group => groups[group].length)
    .map(group => ({ heading: headings[group], entries: groups[group] as ShelfEntry[] }));
}

export type ShelfSections = ReturnType<typeof shelfSections>;

export function adjacentPage(page: 'all' | number | 'shelf', lastDay: number, hasShelf: boolean, step: -1 | 1) {
  if (page === 'shelf') return step < 0 ? lastDay : null;
  if (page === lastDay && step > 0 && hasShelf) return 'shelf';
  return adjacentPlannerDay(page, lastDay, step);
}

export function restoreDay(day: number, daysCount: number) {
  return Number.isInteger(day) && day >= 1 && day <= daysCount ? day : 1;
}

export function restoreLabel(group: ShelfEntry['group']) {
  return group === 'voteFailed' ? '重新投票' : '恢复计划';
}
