export type UserRole = 'organizer' | 'friend';

export type ScreenId = 'P1' | 'P2' | 'P3' | 'P4' | 'P5' | 'PURE_SHARE';

export type TripStatus = 'active' | 'locked';

export interface Member {
  id: string;
  name: string;
  role: UserRole;
  avatarBg: string;
  /** Fictional placeholder contact for private member list; stripped in pure share */
  mockEmail: string;
}

export type ItineraryCategory =
  | '机场'
  | '住宿'
  | '餐饮'
  | '景点'
  | '交通'
  | '购物'
  | '咖啡馆'
  | '活动'
  | '其他'
  | '体验';

export type ItineraryIconKey =
  | 'camera'
  | 'utensils'
  | 'coffee'
  | 'train'
  | 'plane'
  | 'bed'
  | 'compass'
  | 'shopping'
  | 'ticket'
  | 'pin';

export interface ItineraryItem {
  id: string;
  day: number;
  time: string;
  title: string;
  location: string;
  description: string;
  costAmount: number;
  currency: string; // 3-letter ISO-style code: EUR, MYR, JPY, CNY
  mapX: number; // 10-90 percentage on visual parchment map
  mapY: number; // 12-88 percentage on visual parchment map
  category: ItineraryCategory;
  icon?: ItineraryIconKey;
  /** True when visited/checked-in (renders sage green rubber check-in stamp) */
  completed?: boolean;
  /** False for tentative/unconfirmed stops (renders semi-transparent sticker) */
  confirmed?: boolean;
  /** When true, represents this Day in the "All Days" map overview */
  isDayPrimary?: boolean;
  bookingNote?: string;
  createdBy: string;
  fromPollId?: string;
}

export interface PollComment {
  id: string;
  authorId: string;
  authorName: string;
  content: string;
  createdAt: string;
}

export type PollStatus = 'active' | 'adopted' | 'rejected';

export interface PollProposal {
  id: string;
  title: string;
  day: number;
  time: string;
  location: string;
  description: string;
  costAmount: number;
  currency: string;
  mapX: number;
  mapY: number;
  category: ItineraryCategory;
  icon?: ItineraryIconKey;
  proposerId: string;
  proposerName: string;
  remainingHours: number;
  remainingMinutes: number;
  yesVoterIds: string[];
  noVoterIds: string[];
  status: PollStatus;
  comments: PollComment[];
}

export interface MemoItem {
  id: string;
  text: string;
  scope: 'public' | 'private';
  /** Single-owner completion flag for private memos */
  completed?: boolean;
  /** Per-member completion list for public memos */
  doneBy?: string[];
  assigneeId?: string;
  reminderTime?: string;
  ownerId?: string;
}

export interface Trip {
  id: string;
  title: string;
  destination: string;
  startDate: string;
  endDate: string;
  daysCount: number;
  countdownLabel: string;
  status: TripStatus;
  coverImage: string;
  mapImage?: string;
  albumUrl: string;
  albumLabel: string;
  inviteCode: string;
  members: Member[];
  items: ItineraryItem[];
  polls: PollProposal[];
  memos: MemoItem[];
  /** Per-day freeform journal notes inside the spiral Planner notebook */
  dailyNotes?: Record<number, string>;
}

export interface PureShareTrip {
  id: string;
  title: string;
  destination: string;
  startDate: string;
  endDate: string;
  daysCount: number;
  status: TripStatus;
  coverImage: string;
  items: ItineraryItem[];
  budgetSummary: CurrencyBudgetGroup[];
}

export interface CurrencyBudgetGroup {
  currency: string;
  total: number;
  itemCount: number;
  items: ItineraryItem[];
}

export interface TextSegment {
  type: 'text' | 'link';
  text: string;
  url?: string;
  platform?: '小红书攻略' | 'Instagram 灵感' | '参考链接';
}
