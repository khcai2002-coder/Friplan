import { tr, type Key } from '../i18n/translate.ts';
import { canTick, isMemoTickedByMember, memoProgress, orderedMemoRows } from './todos.ts';
import { buildAdoptedItem, canChangeAdoptedStop, evaluatePoll, presentPoll } from './polls.ts';
export { getMajorityThreshold } from './polls.ts';
import { groupCosts, formatMinor, fromMinor, toMinor } from './money.ts';
import { isShelved, visibleItems } from './shelf.ts';
import { validateTripDates } from './tripDates.ts';
import { canManageAuthor, editable, type Roster, type TripState } from './tripAccess.ts';
export { editable } from './tripAccess.ts';
import type {
  CurrencyBudgetGroup,
  StandaloneCost,
  ItineraryCategory,
  ItineraryItem,
  Member,
  MemoItem,
  PollProposal,
  TextSegment,
  Trip,
  TripStatus,
  UserRole,
} from '../types/trip';

const URL_REGEX = /https?:\/\/[^\s<>"“”‘’，。！？、；：（）【】《》「」]+/gi;

/**
 * Splits a description string into plain text and clickable external guide link segments,
 * auto-labeling Xiaohongshu and Instagram URLs.
 */
export function extractTextSegments(description: string): TextSegment[] {
  if (!description) return [];
  const segments: TextSegment[] = [];
  let lastIndex = 0;
  for (const match of description.matchAll(URL_REGEX)) {
    // Leave sentence punctuation in the note, but keep balanced parentheses in paths.
    let url = match[0];
    const bracketed = url.includes('[');
    let extra = (url.match(/\)/g)?.length ?? 0) - (url.match(/\(/g)?.length ?? 0);
    while (/[.,!?;:'…}]$/.test(url) || (url.endsWith(')') && extra-- > 0) ||
           (url.endsWith(']') && !bracketed)) url = url.slice(0, -1);
    try { new URL(url); } catch { continue; }
    if (match.index > lastIndex) {
      segments.push({
        type: 'text',
        text: description.slice(lastIndex, match.index),
      });
    }
    let platform: TextSegment['platform'] = tr('trip.linkReference');
    if (/xiaohongshu\.com|xhslink\.com/i.test(url)) {
      platform = tr('trip.linkXiaohongshu');
    } else if (/instagram\.com|instagr\.am/i.test(url)) {
      platform = tr('trip.linkInstagram');
    }
    segments.push({
      type: 'link',
      text: url,
      url,
      platform,
    });
    lastIndex = match.index + url.length;
  }

  if (lastIndex < description.length) {
    segments.push({
      type: 'text',
      text: description.slice(lastIndex),
    });
  }
  return segments;
}

/**
 * Sorts itinerary items chronologically by day then HH:mm time.
 */
export function sortItineraryItems<T extends Pick<ItineraryItem, 'day' | 'time'>>(items: T[]): T[] {
  return [...items].sort((a, b) => {
    if (a.day !== b.day) return a.day - b.day;
    return a.time.localeCompare(b.time, 'en', { numeric: true });
  });
}

export function routeStops(items: ItineraryItem[], daysCount?: number) {
  return sortItineraryItems(visibleItems({ items, daysCount }));
}

export function receiptLabel(item: Pick<ItineraryItem, 'costName' | 'title'>) {
  return item.costName?.trim() || item.title;
}

export function receiptPages(availableDays: number[]): ('all' | number)[] {
  return ['all', 0, ...availableDays];
}

/** A left swipe advances the receipt, a right swipe goes back. */
export function resolveSwipe(dx: number, dy: number): -1 | 0 | 1 {
  if (Math.abs(dx) < 50 || Math.abs(dx) <= Math.abs(dy)) return 0;
  return dx < 0 ? 1 : -1;
}

export function getReceiptPage(items: ItineraryItem[], page: 'all' | number, daysCount: number, costs: StandaloneCost[] = []) {
  const rows: { source: ItineraryItem | StandaloneCost; currency: string; amountMinor: number; name: string }[] = [];
  const matches = (day: number) => day <= daysCount && (page === 'all' || day === page);
  for (const item of routeStops(items, daysCount)) {
    if (!matches(item.day)) continue;
    const currency = item.currency.trim().toUpperCase();
    const amountMinor = toMinor(item.costAmount, currency);
    if (currency && Number.isSafeInteger(amountMinor) && amountMinor > 0) {
      rows.push({ source: item, currency, amountMinor, name: receiptLabel(item) });
    }
  }
  for (const cost of costs) {
    if (matches(cost.day)) rows.push({ source: cost, currency: cost.currency, amountMinor: cost.amountMinor, name: cost.name });
  }
  rows.sort((a, b) => a.source.day - b.source.day);
  const sums = new Map<string, number>();
  for (const { currency, amountMinor } of rows) {
    sums.set(currency, (sums.get(currency) ?? 0) + amountMinor);
  }
  const totals = Array.from(sums, ([currency, amountMinor]) => ({ currency, amountMinor }))
    .sort((a, b) => b.amountMinor - a.amountMinor);
  return { rows, totals };
}

export function getReceiptGroups(items: ItineraryItem[], page: 'all' | number, daysCount: number, costs: StandaloneCost[] = []) {
  const { rows, totals: pageTotals } = getReceiptPage(items, page, daysCount, costs);
  if (page !== 'all') return { groups: [{ day: page, rows, totals: pageTotals }], pageTotals };

  const groups = Array.from({ length: daysCount + 1 }, (_, day) => ({
    day, rows: [] as typeof rows, totals: [] as typeof pageTotals,
  }));
  for (const row of rows) {
    const group = groups[row.source.day];
    group.rows.push(row);
    const total = group.totals.find(t => t.currency === row.currency);
    if (total) total.amountMinor += row.amountMinor;
    else group.totals.push({ currency: row.currency, amountMinor: row.amountMinor });
  }
  for (const group of groups) group.totals.sort((a, b) => b.amountMinor - a.amountMinor);
  return { groups: groups.filter(group => group.day === 0 || group.rows.length > 0), pageTotals };
}

/**
 * Aggregates itinerary item costs grouped by uppercase 3-letter currency code.
 */
export function aggregateBudgetByCurrency(
  items: ItineraryItem[],
  dayFilter: number | 'all' = 'all'
): CurrencyBudgetGroup[] {
  const filtered =
    dayFilter === 'all' ? items : items.filter((item) => item.day === dayFilter);

  const groups = groupCosts(filtered, item => item.currency.trim().toUpperCase());
  return Array.from(groups, ([currency, { cents, items }]) => ({
    currency,
    total: fromMinor(cents, currency),
    itemCount: items.length,
    items,
  })).sort((a, b) => b.total - a.total);
}

export interface VoteResult {
  trip: Trip;
  autoAdopted: boolean;
  adoptedTitle?: string;
}

/**
 * Pure state transition for voting on a 24-hour poll.
 * Reaching strict majority auto-adopts the spot into the timeline & budget.
 */
export function applyPollVote(
  trip: Trip,
  pollId: string,
  voterId: string,
  choice: 'yes' | 'no',
  now: number
): VoteResult {
  if (!editable(trip)) {
    return { trip, autoAdopted: false };
  }

  const target = trip.polls.find((p) => p.id === pollId);
  if (!target || evaluatePoll(target, target.votes, now).status !== 'active') {
    return { trip, autoAdopted: false };
  }

  const votes = { ...target.votes, [voterId]: { choice, votedAt: now } };
  const updated = presentPoll({ ...target, votes }, now);
  const updatedPolls = trip.polls.map(poll => poll.id === pollId ? updated : poll);
  const reachedMajority = updated.status === 'adopted';
  let updatedItems = trip.items;
  if (reachedMajority && !trip.items.some(item => item.fromPollId === pollId)) {
    updatedItems = sortItineraryItems([...trip.items, buildAdoptedItem(target)]);
  }

  return {
    trip: {
      ...trip,
      polls: updatedPolls,
      items: updatedItems,
    },
    autoAdopted: reachedMajority,
    adoptedTitle: reachedMajority ? target.title : undefined,
  };
}

/**
 * Builds an external Google Maps route URL without requiring any paid Maps API key.
 */
export function buildGoogleMapsDirectionsUrl(
  items: ItineraryItem[],
  destination: string,
  useCoordinates = true
): string {
  const ordered = routeStops(items);
  if (ordered.length === 0) {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(destination)}`;
  }
  const point = (item: ItineraryItem) => useCoordinates
    ? `${item.lat},${item.lng}` : `${item.location}, ${destination}`;
  if (ordered.length === 1) {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
      useCoordinates ? point(ordered[0]) : `${ordered[0].location} ${destination}`
    )}`;
  }

  const origin = point(ordered[0]);
  const dest = point(ordered[ordered.length - 1]);
  const waypoints = ordered
    .slice(1, -1)
    .slice(0, 8)
    .map(point)
    .join('|');

  const params = new URLSearchParams({
    api: '1',
    origin,
    destination: dest,
    ...(!useCoordinates && { travelmode: 'transit' }),
  });
  if (waypoints) {
    params.set('waypoints', waypoints);
  }
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}

export function canEditTimelineItem(role: UserRole, status: TripStatus): boolean {
  return status === 'active' && role === 'organizer';
}

type StopTrip = Roster & Pick<Trip, 'polls'>;

export function canEditStop(status: TripStatus, addedBy: string | undefined, uid: string): boolean;
export function canEditStop(trip: StopTrip, item: ItineraryItem, memberId: string): boolean;
export function canEditStop(trip: StopTrip | TripStatus, item: ItineraryItem | string | undefined, uid: string) {
  if (typeof trip === 'string') return trip === 'active' && !!item && item === uid;
  if (!editable(trip) || !item || typeof item === 'string') return false;
  return item.fromPollId ? canChangeAdoptedStop(trip, item, uid) : canManageItem(trip, item, uid);
}

export function isHistoryTrip(trip: Pick<Trip, 'status' | 'endDate'>, now = new Date()) {
  if (trip.status === 'locked') return true;
  const { endDate } = trip;
  if (typeof endDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(endDate)) return false;
  const [year, month, day] = endDate.split('-').map(Number);
  // Date.UTC maps years 0–99 to 1900–1999. Preserve literal four-digit years.
  const midnight = year < 100 ? Date.parse(endDate + 'T00:00:00Z') : Date.UTC(year, month - 1, day);
  if (!year || !Number.isFinite(midnight) || new Date(midnight).toISOString().slice(0, 10) !== endDate) return false;
  return now.getTime() >= midnight + 36 * 3600 * 1000;
}

type Actor = Pick<Member, 'id'>;

export function canEndTrip(role: UserRole, trip: TripState) {
  return role === 'organizer' && editable(trip);
}

export function canDeleteTrip(role: UserRole) {
  return role === 'organizer';
}

export function canRemoveMember(actor: Actor, trip: Roster, target: Actor) {
  return editable(trip) && trip.members.some(m => m.id === target.id && m.role === 'friend')
    && (actor.id === target.id || trip.members.some(m => m.id === actor.id && m.role === 'organizer'));
}

export function canLeaveTrip(actor: Actor, trip: Roster) {
  return canRemoveMember(actor, trip, actor);
}

export function departedMembers(
  docs: { id: string; data(): { displayName?: unknown; avatarBg?: unknown; by?: unknown; rejoinAllowed?: unknown } }[]
): Trip['departed'] {
  return docs.map(doc => {
    const { displayName, avatarBg, by, rejoinAllowed } = doc.data();
    return {
      id: doc.id, name: typeof displayName === 'string' && displayName.trim() || tr('common.companion'),
      avatarBg: typeof avatarBg === 'string' && avatarBg || '#5A7D66',
      ...(typeof by === 'string' && by && { removedBy: by }),
      ...(rejoinAllowed === true && { rejoinAllowed: true }),
    };
  });
}

export function stopAdderLabel(item: Pick<ItineraryItem, 'addedBy' | 'createdBy'>, trip: Roster) {
  const member = trip.members.find(m => m.id === item.addedBy);
  if (member) return member.name;
  const former = trip.departed.find(m => m.id === item.addedBy);
  return former ? tr('stop.adderLeft', { name: former.name }) : item.createdBy || tr('common.companion');
}

export function canManageItem(trip: Roster, item: Pick<ItineraryItem, 'addedBy'>, uid: string) {
  return canManageAuthor(trip, item.addedBy, uid);
}

export function canManageMemo(trip: Roster, memo: Pick<MemoItem, 'scope' | 'createdBy' | 'ownerId'>, uid: string) {
  return memo.scope === 'private'
    ? memo.ownerId === uid && canManageAuthor(trip, uid, uid)
    : canManageAuthor(trip, memo.createdBy, uid);
}

export function canDeleteMemo(memo: MemoItem, uid: string, trip: Roster) {
  if (memo.derived || !canManageMemo(trip, memo, uid) || isMemoTickedByMember(memo, uid)) return false;
  return memo.scope === 'private' || !memoProgress(memo, trip.members).complete;
}

export function canTickMemo(trip: Roster, memo: MemoItem, uid: string) {
  if (!editable(trip)) return false;
  if (!memo.derived) return canTick(memo, uid, trip.status);
  return !!memo.sourceItemId && !!memo.createdBy && canManageItem(trip, { addedBy: memo.createdBy }, uid);
}

export function removeDemoMember(trip: Trip, { id, name, avatarBg }: Member): Trip {
  return {
    ...trip,
    members: trip.members.filter(m => m.id !== id),
    departed: [...trip.departed, { id, name, avatarBg }],
    memos: trip.memos.filter(m => m.scope !== 'private' || m.ownerId !== id),
  };
}

export function canAddOrVote(status: TripStatus): boolean {
  return status === 'active';
}

export function canLockTrip(role: UserRole, status: TripStatus): boolean {
  return role === 'organizer' && status === 'active';
}

export function formatCurrencyAmount(currency: string, amount: number): string {
  return formatMinor(toMinor(amount, currency), currency);
}

export interface TimelineProgress {
  completedCount: number;
  totalCount: number;
  progressPercent: number;
  nextStopId: string | null;
  nextStopTitle: string | null;
  nextStopTime: string | null;
  nextStopDay: number | null;
}

export function dayPrimaryChanges(trip: Pick<Trip, 'items' | 'status' | 'members'> & Partial<TripState> & { daysCount?: number }, target: ItineraryItem, uid: string) {
  if (!editable(trip) || !trip.members.some(member => member.id === uid)) return null;
  if (isShelved(trip, target) || target.fromPollId || target.confirmed === false) return null;
  const affected = visibleItems(trip).filter(item =>
    item.day === target.day && (item.id === target.id || item.isDayPrimary)
  );
  return affected.map(item => ({ id: item.id, isDayPrimary: item.id === target.id }));
}

export function nextCompletion(trip: Pick<Trip, 'status' | 'items'> & Partial<TripState> & { daysCount?: number }, itemId: string) {
  if (!editable(trip)) return null;
  const item = trip.items.find(it => it.id === itemId);
  return item && !isShelved(trip, item) ? { target: item, nextDone: !item.completed } : null;
}

export function selectNextStop(items: ItineraryItem[]) {
  return routeStops(items).find(item => !item.completed) ?? null;
}

export function getTimelineProgress(items: ItineraryItem[], daysCount?: number): TimelineProgress {
  items = visibleItems({ items, daysCount });
  const totalCount = items.length;
  const completedCount = items.filter(item => item.completed).length;
  const nextStop = selectNextStop(items);

  return {
    completedCount,
    totalCount,
    progressPercent:
      totalCount === 0 ? 0 : Math.round((completedCount / totalCount) * 100),
    nextStopId: nextStop?.id ?? null,
    nextStopTitle: nextStop?.title ?? null,
    nextStopTime: nextStop?.time ?? null,
    nextStopDay: nextStop?.day ?? null,
  };
}

export interface ReceiptCategoryRow {
  category: ItineraryCategory;
  label: string;
  amount: number;
  itemCount: number;
}

export interface ReceiptSummary {
  items: ItineraryItem[];
  currency: string;
  availableCurrencies: Array<{ currency: string; total: number; itemCount: number }>;
  categories: ReceiptCategoryRow[];
  total: number;
  budgetCap: number;
  usagePercent: number;
}

const RECEIPT_CATEGORY_LABEL_KEYS: Record<ItineraryCategory, Key> = {
  机场: 'receipt.catAirport',
  住宿: 'receipt.catHotel',
  餐饮: 'receipt.catFood',
  咖啡馆: 'receipt.catCafe',
  交通: 'receipt.catTransit',
  景点: 'receipt.catSight',
  演出: 'category.show',
  博物馆: 'category.museum',
  购物: 'receipt.catShopping',
  活动: 'receipt.catActivity',
  体验: 'receipt.catExperience',
  其他: 'receipt.catOther',
};

const RECEIPT_CATEGORY_ORDER: ItineraryCategory[] = [
  '机场',
  '住宿',
  '餐饮',
  '咖啡馆',
  '交通',
  '景点',
  '演出',
  '博物馆',
  '购物',
  '活动',
  '体验',
  '其他',
];

export function aggregateReceiptByCategory(
  items: ItineraryItem[],
  _memberCount: number,
  preferredCurrency?: string,
  dayFilter: number | 'all' = 'all'
): ReceiptSummary {
  const groups = aggregateBudgetByCurrency(items, dayFilter);
  const availableCurrencies = groups.map((g) => ({
    currency: g.currency,
    total: g.total,
    itemCount: g.itemCount,
  }));

  if (groups.length === 0) {
    return {
      currency: preferredCurrency?.toUpperCase() || 'CNY',
      items: [],
      availableCurrencies: [],
      categories: [],
      total: 0,
      budgetCap: 0,
      usagePercent: 0,
    };
  }

  const normalizedPref = preferredCurrency?.trim().toUpperCase();
  const activeGroup =
    (normalizedPref ? groups.find((g) => g.currency === normalizedPref) : undefined) ??
    groups[0];

  const byCat = groupCosts(activeGroup.items, item => item.category);
  const categories: ReceiptCategoryRow[] = RECEIPT_CATEGORY_ORDER.filter((cat) =>
    byCat.has(cat)
  ).map((cat) => {
    const entry = byCat.get(cat)!;
    return {
      category: cat,
      label: tr(RECEIPT_CATEGORY_LABEL_KEYS[cat]),
      amount: fromMinor(entry.cents, activeGroup.currency),
      itemCount: entry.items.length,
    };
  });

  const rawCap = activeGroup.total * 1.28;
  const roundStep = rawCap >= 5000 ? 500 : rawCap >= 500 ? 100 : 50;
  const budgetCap = Math.max(roundStep, Math.ceil(rawCap / roundStep) * roundStep);
  const usagePercent = Math.min(100, Math.round((activeGroup.total / budgetCap) * 100));

  return {
    items: activeGroup.items,
    currency: activeGroup.currency,
    availableCurrencies,
    categories,
    total: activeGroup.total,
    budgetCap,
    usagePercent,
  };
}

export function getDeskPolls(polls: PollProposal[], day: number | 'all', memberId: string) {
  return polls.filter(poll =>
    poll.status === 'active' && (day === 'all' || poll.day === day) &&
    !poll.yesVoterIds.includes(memberId) && !poll.noVoterIds.includes(memberId)
  );
}

export function myOpenTaskRows(trip: Roster & Pick<Trip, 'polls' | 'memos'>, memberId: string) {
  if (!editable(trip)) return [];
  return orderedMemoRows(trip, memberId, 'both').filter(({ memo, poll, checked }) =>
    !checked && (!!poll || canTickMemo(trip, memo, memberId))
  );
}

export function countMyOpenTasks(
  trip: Pick<Trip, 'status'> & Partial<Roster>, memberId: string, polls: Trip['polls'], memos: Trip['memos']
): number {
  return myOpenTaskRows({ isHistory: false, departed: [], members: [], ...trip, polls, memos }, memberId).length;
}

export function taskBadgeText(count: number): string {
  return count === 0 ? '' : count > 9 ? '9+' : String(count);
}

export function plannerRows(trip: Pick<Trip, 'items' | 'polls'> & { daysCount?: number }, day: number) {
  if (day > (trip.daysCount ?? Infinity)) return [];
  return sortItineraryItems([
    ...visibleItems(trip).filter(item => item.day === day),
    ...trip.polls.filter(poll => poll.day === day && poll.status === 'active'),
  ]);
}

/** The planner, map detail and overview all receive one day's chronological rows. */
export function dayPrimary(rows: (ItineraryItem | PollProposal)[]): ItineraryItem | undefined {
  const stops = rows.filter((row): row is ItineraryItem => !('proposerId' in row) && !row.cancelled && !row.shelved);
  return stops.find(stop => stop.isDayPrimary) ?? stops[0];
}

/** Include every stop, even when another stop represents its day on the map. */
export function getPlannerDays(items: ItineraryItem[], daysCount: number) {
  const ordered = routeStops(items, daysCount);
  const length = Math.max(1, daysCount);
  const days = Array.from({ length }, () => [] as ItineraryItem[]);
  for (const item of ordered) days[item.day - 1]?.push(item);
  return days;
}

/**
 * Selects which itinerary items to display on the map:
 * - 'all': shows each day's designated primary stop (`isDayPrimary`), falling back to that day's first stop.
 * - specific Day N: shows all stops on Day N in chronological order.
 */
export function getMapDisplayItems(
  items: ItineraryItem[],
  dayFilter: number | 'all',
  daysCount?: number
): ItineraryItem[] {
  const ordered = routeStops(items, daysCount);
  if (dayFilter !== 'all') {
    return ordered.filter((it) => it.day === dayFilter);
  }

  const daysMap = new Map<number, ItineraryItem[]>();
  for (const item of ordered) {
    const arr = daysMap.get(item.day);
    if (arr) {
      arr.push(item);
    } else {
      daysMap.set(item.day, [item]);
    }
  }

  const anchors: ItineraryItem[] = [];
  const sortedDays = Array.from(daysMap.keys()).sort((a, b) => a - b);
  for (const day of sortedDays) {
    const dayItems = daysMap.get(day)!;
    const primary = dayPrimary(dayItems);
    if (primary) anchors.push(primary);
  }
  return anchors;
}

/** Southwest and northeast corners in MapLibre's [longitude, latitude] order. */
export function computeMapCameraFocus(
  points: Pick<ItineraryItem, 'lat' | 'lng'>[]
): [[number, number], [number, number]] | null {
  if (!points.length) return null;
  const lngs = points.map(p => p.lng);
  const lats = points.map(p => p.lat);
  return [[Math.min(...lngs), Math.min(...lats)], [Math.max(...lngs), Math.max(...lats)]];
}

/**
 * Returns one day for invalid dates for compatibility with numeric callers.
 */
export function calculateTripDaysInclusive(startDate: string, endDate: string): number {
  const result = validateTripDates(startDate, endDate);
  return result.ok ? result.days : 1;
}

export {
  formatPublicMemoProgress, getPublicMemoDoneMembers, isMemoTickedByMember,
  isPublicMemoFullyDone, toggleMemoForMember,
} from './todos.ts';
