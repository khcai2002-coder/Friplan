import { groupCosts, splitPerPerson } from './money.ts';
import { validateTripDates } from './tripDates.ts';
import type {
  CurrencyBudgetGroup,
  ItineraryCategory,
  ItineraryItem,
  Member,
  MemoItem,
  PollProposal,
  PollStatus,
  TextSegment,
  Trip,
  TripStatus,
  UserRole,
} from '../types/trip';

const URL_REGEX = /(https?:\/\/[^\s，。！？、）)]+)/g;

/**
 * Splits a description string into plain text and clickable external guide link segments,
 * auto-labeling Xiaohongshu and Instagram URLs.
 */
export function extractTextSegments(description: string): TextSegment[] {
  if (!description) return [];
  const segments: TextSegment[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  URL_REGEX.lastIndex = 0;
  while ((match = URL_REGEX.exec(description)) !== null) {
    if (match.index > lastIndex) {
      segments.push({
        type: 'text',
        text: description.slice(lastIndex, match.index),
      });
    }
    const url = match[0];
    let platform: TextSegment['platform'] = '参考链接';
    if (/xiaohongshu\.com|xhslink\.com/i.test(url)) {
      platform = '小红书攻略';
    } else if (/instagram\.com|instagr\.am/i.test(url)) {
      platform = 'Instagram 灵感';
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
export function sortItineraryItems(items: ItineraryItem[]): ItineraryItem[] {
  return [...items].sort((a, b) => {
    if (a.day !== b.day) return a.day - b.day;
    return a.time.localeCompare(b.time, 'en', { numeric: true });
  });
}

export function receiptLabel(item: Pick<ItineraryItem, 'costName' | 'title'>) {
  return item.costName?.trim() || item.title;
}

export function receiptPages(availableDays: number[]): ('all' | number)[] {
  return ['all', ...availableDays];
}

export function getReceiptPage(items: ItineraryItem[], page: 'all' | number, memberCount: number) {
  const groups = aggregateBudgetByCurrency(items, page);
  return {
    items: sortItineraryItems(groups.flatMap(group => group.items)),
    totals: groups.map(({ currency, total }) => ({
      currency,
      total,
      perPerson: splitPerPerson(total, memberCount),
    })),
  };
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
    total: cents / 100,
    itemCount: items.length,
    items,
  })).sort((a, b) => b.total - a.total);
}

/**
 * Strict majority (> 50% of all trip members).
 */
export function getMajorityThreshold(memberCount: number): number {
  if (memberCount <= 0) return 1;
  return Math.floor(memberCount / 2) + 1;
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
  choice: 'yes' | 'no'
): VoteResult {
  if (trip.status === 'locked') {
    return { trip, autoAdopted: false };
  }

  const target = trip.polls.find((p) => p.id === pollId);
  if (!target || target.status !== 'active') {
    return { trip, autoAdopted: false };
  }

  const threshold = getMajorityThreshold(trip.members.length);
  const nextYes = target.yesVoterIds.filter((id) => id !== voterId);
  const nextNo = target.noVoterIds.filter((id) => id !== voterId);

  if (choice === 'yes') {
    nextYes.push(voterId);
  } else {
    nextNo.push(voterId);
  }

  const reachedMajority = nextYes.length >= threshold;
  const reachedRejection = nextNo.length >= threshold;
  const nextStatus: PollStatus = reachedMajority
    ? 'adopted'
    : reachedRejection
      ? 'rejected'
      : 'active';

  const updatedPolls = trip.polls.map((poll) =>
    poll.id === pollId
      ? {
          ...poll,
          yesVoterIds: nextYes,
          noVoterIds: nextNo,
          status: nextStatus,
        }
      : poll
  );

  let updatedItems = trip.items;
  if (reachedMajority) {
    const alreadyAdded = trip.items.some((it) => it.fromPollId === target.id);
    if (!alreadyAdded) {
      const adoptedItem: ItineraryItem = {
        id: `item-adopted-${target.id}`,
        day: target.day,
        time: target.time,
        title: target.title,
        location: target.location,
        description: target.description,
        costName: target.costName ?? '',
        costAmount: target.costAmount,
        currency: target.currency,
        lat: target.lat,
        lng: target.lng,
        category: target.category,
        icon: target.icon,
        confirmed: true,
        createdBy: target.proposerName,
        fromPollId: target.id,
      };
      updatedItems = sortItineraryItems([...trip.items, adoptedItem]);
    }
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
  const ordered = sortItineraryItems(items);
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

export function canEditTimelineItem(role: UserRole, status: TripStatus, addedBy?: string, uid?: string): boolean {
  return status === 'active' && (role === 'organizer' || (!!addedBy && addedBy === uid));
}

export function canAddOrVote(status: TripStatus): boolean {
  return status === 'active';
}

export function canLockTrip(role: UserRole, status: TripStatus): boolean {
  return role === 'organizer' && status === 'active';
}

export function formatCurrencyAmount(currency: string, amount: number): string {
  const formatted = Number.isInteger(amount)
    ? amount.toLocaleString('zh-CN')
    : amount.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `${currency.toUpperCase()} ${formatted}`;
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

export function dayPrimaryChanges(trip: Pick<Trip, 'items' | 'status'>, target: ItineraryItem, role: UserRole, uid: string) {
  const affected = trip.items.filter(item =>
    item.day === target.day && (item.id === target.id || item.isDayPrimary)
  );
  if (!affected.every(item => canEditTimelineItem(role, trip.status, item.addedBy, uid))) return null;
  return affected.map(item => ({ id: item.id, isDayPrimary: item.id === target.id }));
}

export function nextCompletion(trip: Pick<Trip, 'status' | 'items'>, itemId: string) {
  if (trip.status !== 'active') return null;
  const item = trip.items.find(it => it.id === itemId);
  return item ? { target: item, nextDone: !item.completed } : null;
}

export function selectNextStop(items: ItineraryItem[]) {
  return sortItineraryItems(items).find(item => !item.completed) ?? null;
}

export function getTimelineProgress(items: ItineraryItem[]): TimelineProgress {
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
  perPerson: number;
  budgetCap: number;
  usagePercent: number;
}

const RECEIPT_CATEGORY_LABELS: Record<ItineraryCategory, string> = {
  机场: '往返航班与机场',
  住宿: '酒店住宿',
  餐饮: '餐饮美食',
  咖啡馆: '咖啡馆与甜品',
  交通: '当地交通',
  景点: '景点门票',
  购物: '购物手信',
  活动: '活动体验',
  体验: '当地体验',
  其他: '其他支出',
};

const RECEIPT_CATEGORY_ORDER: ItineraryCategory[] = [
  '机场',
  '住宿',
  '餐饮',
  '咖啡馆',
  '交通',
  '景点',
  '购物',
  '活动',
  '体验',
  '其他',
];

export function aggregateReceiptByCategory(
  items: ItineraryItem[],
  memberCount: number,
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
      perPerson: 0,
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
      label: RECEIPT_CATEGORY_LABELS[cat],
      amount: entry.cents / 100,
      itemCount: entry.items.length,
    };
  });

  const perPerson = splitPerPerson(activeGroup.total, memberCount);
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
    perPerson,
    budgetCap,
    usagePercent,
  };
}

export function getDeskPolls(polls: PollProposal[], day: number | 'all', memberId: string) {
  return polls.filter(poll =>
    poll.status === 'active' && (day === 'all' || poll.day === day) &&
    poll.proposerId !== memberId &&
    !poll.yesVoterIds.includes(memberId) && !poll.noVoterIds.includes(memberId)
  );
}

export function getDeskDays(items: ItineraryItem[], daysCount: number, day: number | 'all') {
  const days = getPlannerDays(items, daysCount);
  return day === 'all'
    ? days.map((stops, index) => ({ day: index + 1, stops }))
    : [{ day, stops: days[day - 1] ?? [] }];
}

/** Include every stop, even when another stop represents its day on the map. */
export function getPlannerDays(items: ItineraryItem[], daysCount: number) {
  const ordered = sortItineraryItems(items);
  const length = Math.max(1, daysCount, ordered.at(-1)?.day ?? 0);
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
  dayFilter: number | 'all'
): ItineraryItem[] {
  const ordered = sortItineraryItems(items);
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
    const primary = dayItems.find((it) => it.isDayPrimary) ?? dayItems[0];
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

/**
 * Returns the trip members who have ticked a public memo.
 */
export function getPublicMemoDoneMembers(
  memo: MemoItem,
  members: Member[]
): Member[] {
  if (memo.scope !== 'public') return [];
  const doneSet = new Set(memo.doneBy ?? []);
  return members.filter((m) => doneSet.has(m.id));
}

/**
 * A public memo counts as fully done only when ALL current members have ticked it.
 */
export function isPublicMemoFullyDone(
  memo: MemoItem,
  members: Member[]
): boolean {
  if (memo.scope !== 'public') return Boolean(memo.completed);
  if (members.length === 0) return false;
  const doneSet = new Set(memo.doneBy ?? []);
  return members.every((m) => doneSet.has(m.id));
}

/**
 * Returns whether the given member has ticked the memo (per-member for public, single boolean for private).
 */
export function isMemoTickedByMember(
  memo: MemoItem,
  memberId: string
): boolean {
  if (memo.scope === 'public') {
    return (memo.doneBy ?? []).includes(memberId);
  }
  return Boolean(memo.completed);
}

/**
 * Formats public memo completion progress string, e.g. "2/4 人完成" or "0/4 人完成".
 */
export function formatPublicMemoProgress(
  doneCount: number,
  totalMembers: number
): string {
  return `${doneCount}/${totalMembers} 人完成`;
}

/**
 * Pure toggle for a memo by a specific member:
 * - Public memo: adds or removes ONLY `memberId` in `doneBy`, never touching anyone else's tick.
 * - Private memo: toggles single `completed` flag.
 */
export function toggleMemoForMember(
  memo: MemoItem,
  memberId: string
): MemoItem {
  if (memo.scope === 'private') {
    return {
      ...memo,
      completed: !memo.completed,
    };
  }
  const existing = Array.isArray(memo.doneBy) ? memo.doneBy : [];
  const alreadyTicked = existing.includes(memberId);
  const nextDoneBy = alreadyTicked
    ? existing.filter((id) => id !== memberId)
    : [...existing, memberId];
  return {
    ...memo,
    doneBy: nextDoneBy,
  };
}
