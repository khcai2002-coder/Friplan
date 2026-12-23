import type { Member, Trip } from '../../../types/trip';
import type { PastCompanion } from '../../../utils/ticket';
import type { TripMetaUpdatePayload } from '../../TravelDeskWorkspace';
import type { DrawerProps } from '../DeskModuleDrawers';
import { TicketStack } from '../boardingPass/TicketStack';

export type BoardingMode = {
  history: boolean;
  returnTripId?: string;
  stampedOutsideId?: string;
  stampId?: string;
  create?: boolean;
};

export interface TicketActions {
  trip: Trip;
  onToggleRole: () => void;
  onOpenAlbumNotice: () => void;
  onMemberAction: (action: Member | 'leave') => Promise<void>;
  stopsReady: boolean;
  onDeleteTrip: (tripId: string) => Promise<void>;
  onOpenPureSharePreview: () => void;
  onCopyPureShareLink: () => void;
  onUpdateTripMeta: (patch: TripMetaUpdatePayload) => Promise<boolean>;
}

export interface BoardingProps {
  activeDrawer: 'boarding';
  mode: BoardingMode;
  trips: Trip[];
  currentMember: Member;
  actions?: TicketActions;
  creating: boolean;
  openingId: string;
  toast: string | null;
  onToast: (message: string) => void;
  onOpenTrip: (id: string) => void;
  onCreateTrip: (input: Omit<TripMetaUpdatePayload, 'members'>) => Promise<string | undefined>;
  onAddCompanions: (people: PastCompanion[], tripId?: string) => void;
  onClose: () => void;
  onOpenSecondary: () => void;
  onStampFinish: () => void;
}

export default function BoardingPassDrawer(props: DrawerProps<BoardingProps>) {
  return <TicketStack {...props} />;
}
