import type {
  CurrencyBudgetGroup,
  ItineraryCategory,
  ItineraryItem,
  Member,
  MemoItem,
  PollStatus,
  PureShareTrip,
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
    return a.time.localeCompare(b.time);
  });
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

  const map = new Map<string, CurrencyBudgetGroup>();

  for (const item of filtered) {
    const code = item.currency.trim().toUpperCase();
    if (!code || item.costAmount <= 0) continue;
    const existing = map.get(code);
    if (existing) {
      existing.total = Number((existing.total + item.costAmount).toFixed(2));
      existing.itemCount += 1;
      existing.items.push(item);
    } else {
      map.set(code, {
        currency: code,
        total: Number(item.costAmount.toFixed(2)),
        itemCount: 1,
        items: [item],
      });
    }
  }

  return Array.from(map.values()).sort((a, b) => b.total - a.total);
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
        costAmount: target.costAmount,
        currency: target.currency,
        mapX: target.mapX,
        mapY: target.mapY,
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
  destination: string
): string {
  const ordered = sortItineraryItems(items);
  if (ordered.length === 0) {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(destination)}`;
  }
  if (ordered.length === 1) {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
      `${ordered[0].location} ${destination}`
    )}`;
  }

  const origin = `${ordered[0].location}, ${destination}`;
  const dest = `${ordered[ordered.length - 1].location}, ${destination}`;
  const waypoints = ordered
    .slice(1, -1)
    .slice(0, 8)
    .map((item) => `${item.location}, ${destination}`)
    .join('|');

  const params = new URLSearchParams({
    api: '1',
    origin,
    destination: dest,
    travelmode: 'transit',
  });
  if (waypoints) {
    params.set('waypoints', waypoints);
  }
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}

/**
 * Strictly sanitized read-only public itinerary view.
 */
export function extractPureShareData(trip: Trip): PureShareTrip {
  const sortedItems = sortItineraryItems(trip.items);
  return {
    id: trip.id,
    title: trip.title,
    destination: trip.destination,
    startDate: trip.startDate,
    endDate: trip.endDate,
    daysCount: trip.daysCount,
    status: trip.status,
    coverImage: trip.coverImage,
    items: sortedItems,
    budgetSummary: aggregateBudgetByCurrency(sortedItems, 'all'),
  };
}

export function canEditTimelineItem(role: UserRole, status: TripStatus): boolean {
  return role === 'organizer' && status === 'active';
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

export function getTimelineProgress(items: ItineraryItem[]): TimelineProgress {
  const ordered = sortItineraryItems(items);
  const totalCount = ordered.length;
  const completedCount = ordered.filter((item) => Boolean(item.completed)).length;
  const nextStop = ordered.find((item) => !item.completed) ?? null;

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

  const byCat = new Map<ItineraryCategory, { amount: number; itemCount: number }>();
  for (const item of activeGroup.items) {
    const prev = byCat.get(item.category);
    if (prev) {
      prev.amount = Number((prev.amount + item.costAmount).toFixed(2));
      prev.itemCount += 1;
    } else {
      byCat.set(item.category, {
        amount: Number(item.costAmount.toFixed(2)),
        itemCount: 1,
      });
    }
  }

  const categories: ReceiptCategoryRow[] = RECEIPT_CATEGORY_ORDER.filter((cat) =>
    byCat.has(cat)
  ).map((cat) => {
    const entry = byCat.get(cat)!;
    return {
      category: cat,
      label: RECEIPT_CATEGORY_LABELS[cat],
      amount: entry.amount,
      itemCount: entry.itemCount,
    };
  });

  const safeMembers = Math.max(1, memberCount);
  const perPerson = Number((activeGroup.total / safeMembers).toFixed(2));
  const rawCap = activeGroup.total * 1.28;
  const roundStep = rawCap >= 5000 ? 500 : rawCap >= 500 ? 100 : 50;
  const budgetCap = Math.max(roundStep, Math.ceil(rawCap / roundStep) * roundStep);
  const usagePercent = Math.min(100, Math.round((activeGroup.total / budgetCap) * 100));

  return {
    currency: activeGroup.currency,
    availableCurrencies,
    categories,
    total: activeGroup.total,
    perPerson,
    budgetCap,
    usagePercent,
  };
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

export interface MapCameraFocus {
  /** Center X offset in percentage (-35..35) to shift focus toward viewport center */
  offsetXPercent: number;
  /** Center Y offset in percentage (-35..35) to shift focus toward viewport center */
  offsetYPercent: number;
  /** Target zoom multiplier (1.0..1.7) */
  scale: number;
}

/**
 * Computes a bounded smooth camera focus (pan offset + zoom scale) for a cluster of map coordinates.
 */
export function computeMapCameraFocus(
  points: Array<{ mapX: number; mapY: number }>,
  isAllDays: boolean
): MapCameraFocus {
  if (isAllDays || points.length === 0) {
    return { offsetXPercent: 0, offsetYPercent: 0, scale: 1 };
  }

  let minX = 100;
  let maxX = 0;
  let minY = 100;
  let maxY = 0;
  for (const p of points) {
    minX = Math.min(minX, p.mapX);
    maxX = Math.max(maxX, p.mapX);
    minY = Math.min(minY, p.mapY);
    maxY = Math.max(maxY, p.mapY);
  }

  const centerX = (minX + maxX) / 2;
  const centerY = (minY + maxY) / 2;
  const span = Math.max(maxX - minX, maxY - minY, 16);

  const rawScale = span < 28 ? 1.55 : span < 45 ? 1.35 : 1.18;
  const scale = Number(Math.max(1.05, Math.min(1.65, rawScale)).toFixed(2));

  // Shift so (centerX, centerY) moves smoothly toward (50, 50), clamped to avoid empty edges
  const maxShift = (scale - 1) * 44;
  const offsetXPercent = Number(
    Math.max(-maxShift, Math.min(maxShift, (50 - centerX) * 0.72)).toFixed(1)
  );
  const offsetYPercent = Number(
    Math.max(-maxShift, Math.min(maxShift, (50 - centerY) * 0.72)).toFixed(1)
  );

  return { offsetXPercent, offsetYPercent, scale };
}

/**
 * Calculates inclusive day count between ISO dates (YYYY-MM-DD), clamped to 1..30.
 */
export function calculateTripDaysInclusive(startDate: string, endDate: string): number {
  const s = /^(\d{4})-(\d{2})-(\d{2})$/.exec(startDate.trim());
  const e = /^(\d{4})-(\d{2})-(\d{2})$/.exec(endDate.trim());
  if (!s || !e) return 1;
  const startUtc = Date.UTC(Number(s[1]), Number(s[2]) - 1, Number(s[3]));
  const endUtc = Date.UTC(Number(e[1]), Number(e[2]) - 1, Number(e[3]));
  if (endUtc < startUtc) return 1;
  const diffDays = Math.round((endUtc - startUtc) / 86400000) + 1;
  return Math.max(1, Math.min(30, diffDays));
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
