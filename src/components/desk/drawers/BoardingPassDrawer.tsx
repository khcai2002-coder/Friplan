import type { Member, Trip } from '../../../types/trip';
import type { PastCompanion } from '../../../utils/ticket';
import type { TripMetaUpdatePayload } from '../../TravelDeskWorkspace';
import type { DrawerProps } from '../DeskModuleDrawers';
import { TicketStack } from '../boardingPass/TicketStack';

export type BoardingMode = {
  history: boolean;
  frontId?: string;
  afterRemoval?: boolean;
  stampId?: string;
  create?: boolean;
};

export interface TicketActions {
  trip: Trip;
  onToggleRole: () => void;
  onOpenAlbumNotice: () => void;
  onMemberAction: (action: Member | 'leave') => Promise<void>;
  onAllowRejoin?: (uid: string) => Promise<void>;
  stopsReady: boolean;
  onDeleteTrip: (tripId: string) => Promise<void>;
  onUpdateTripMeta: (patch: TripMetaUpdatePayload) => Promise<boolean>;
}

export interface BoardingProps {
  activeDrawer: 'boarding';
  mode: BoardingMode;
  deskId: string | null;
  trips: Trip[];
  currentMember: Member;
  actions?: TicketActions;
  creating: boolean;
  openingId: string;
  toast: string | null;
  onToast: (message: string) => void;
  onBrowse: (id: string, afterRemoval?: boolean) => void;
  onChoose: (id: string) => void;
  onCreateTrip: (input: Omit<TripMetaUpdatePayload, 'members'>) => Promise<string | undefined>;
  onAddCompanions: (people: PastCompanion[], tripId?: string) => Promise<void>;
  onClose: () => void;
  onStampFinish: () => void;
}

export default function BoardingPassDrawer(props: DrawerProps<BoardingProps>) {
  return <TicketStack {...props} />;
}
