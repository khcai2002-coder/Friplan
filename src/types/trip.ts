export type UserRole = 'organizer' | 'friend';

export type ScreenId = 'P1' | 'P2' | 'PURE_SHARE';

export type TripStatus = 'active' | 'locked';

export interface Member {
  id: string;
  name: string;
  role: UserRole;
  joinedAt?: number; // Unix milliseconds when available
  avatarBg: string;
  /** Fictional placeholder contact for private member list; stripped in pure share */
  mockEmail: string;
}

export type ItineraryCategory =
  | '机场'
  | '住宿'
  | '餐饮'
  | '演出'
  | '博物馆'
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
  createdAt?: number;
  day: number;
  time: string;
  title: string;
  location: string;
  description: string;
  costName?: string;
  costAmount: number;
  currency: string; // 3-letter ISO-style code: EUR, MYR, JPY, CNY
  lat: number;
  lng: number;
  category: ItineraryCategory;
  icon?: ItineraryIconKey;
  /** True when visited/checked-in (renders sage green rubber check-in stamp) */
  completed?: boolean;
  /** False for tentative/unconfirmed stops (renders semi-transparent sticker) */
  confirmed?: boolean;
  pendingNote?: string;
  /** Demo history for confirmed stops that previously needed confirmation. */
  wasPending?: boolean;
  /** When true, represents this Day in the "All Days" map overview */
  isDayPrimary?: boolean;
  createdBy: string;
  addedBy?: string;
  shelved?: boolean;
  restoredFrom?: string;
  fromPollId?: string;
  changed?: boolean;
  cancelled?: boolean;
}

export interface PollComment {
  id: string;
  authorId: string;
  authorName: string;
  content: string;
  createdAt: string | number; // Demo label or Firestore Unix milliseconds
}

export type PollStatus = 'active' | 'adopted' | 'rejected' | 'expired';

export interface PollVote {
  choice: 'yes' | 'no';
  votedAt: number; // Unix milliseconds
}

export interface Poll {
  createdAt: number; // Unix milliseconds
  memberCount: number;
  id: string;
  title: string;
  day: number;
  time: string;
  location: string;
  description: string;
  costName?: string;
  costAmount: number;
  currency: string;
  lat: number;
  lng: number;
  category: ItineraryCategory;
  icon?: ItineraryIconKey;
  proposerId: string;
  proposerName: string;
  revivedFrom?: string;
}

export type ProposalFields = Omit<Poll, 'id' | 'createdAt' | 'memberCount' | 'proposerId' | 'proposerName' | 'icon' | 'revivedFrom'>;
export type PollChangeInput = { kind: 'cancel' } | ({ kind: 'edit' } & ProposalFields);
export type PollChange = PollChangeInput & {
  id: string;
  byUid: string;
  byName: string;
  createdAt: number;
};

export interface LocalPoll extends Poll {
  changes?: PollChange[];
  changesPending?: boolean;
  votesPending?: boolean;
  votes: Record<string, PollVote>;
  comments: PollComment[];
}

export interface PollProposal extends LocalPoll {
  remainingHours: number;
  remainingMinutes: number;
  yesVoterIds: string[];
  noVoterIds: string[];
  status: PollStatus | 'loading';
}

export type LegacyPoll = Omit<PollProposal, 'createdAt' | 'memberCount' | 'votes'>;

export interface MemoOwners {
  ownerMode: 'all' | 'some';
  ownerIds: string[];
}

// Legacy demo memos without owner fields are shared by everyone.
export interface MemoItem extends Partial<MemoOwners> {
  createdBy?: string;
  createdAt?: number;
  sourceItemId?: string;
  stopDetails?: Pick<ItineraryItem, 'day' | 'time' | 'location' | 'pendingNote'>;
  derived?: boolean;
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

export interface StandaloneCost {
  id: string;
  name: string;
  amountMinor: number;
  currency: string;
  day: number;
  addedBy: string;
  createdAt?: number;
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
  isHistory: boolean;
  endedAt?: number;
  deleting?: boolean;
  departed: (Pick<Member, 'id' | 'name' | 'avatarBg'> & { removedBy?: string; rejoinAllowed?: boolean })[];
  coverImage: string;
  albumUrl: string;
  albumLabel: string;
  inviteCode: string;
  members: Member[];
  items: ItineraryItem[];
  costs: StandaloneCost[];
  polls: PollProposal[];
  pollSync?: 'syncing' | 'synced' | 'error';
  memos: MemoItem[];
  /** Per-day freeform journal notes inside the spiral Planner notebook */
  dailyNotes?: Record<number, string>;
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
  platform?: string;
}
