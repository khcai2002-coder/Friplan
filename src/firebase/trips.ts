import type { User } from 'firebase/auth';
import {
  collection, doc, onSnapshot, serverTimestamp, updateDoc, writeBatch,
  type QueryDocumentSnapshot, type Unsubscribe,
} from 'firebase/firestore';
import type { Trip } from '../types/trip';
import { validateTripDates } from '../utils/tripDates';
import { db } from './config';
import { docToTrip, generateInviteToken } from './tripData';

export { docToTrip, generateInviteToken };

type TripInput = Pick<Trip, 'title' | 'destination' | 'startDate' | 'endDate'>;
type TripFields = Partial<TripInput & Pick<Trip, 'daysCount'>>;

function tripDates(startDate: string, endDate: string) {
  const dates = validateTripDates(startDate, endDate);
  if (!dates.ok) throw new Error(dates.error);
  return { startDate, endDate, daysCount: dates.days };
}

export async function createTrip(
  user: Pick<User, 'uid' | 'displayName'>,
  { title, destination, startDate, endDate }: TripInput
) {
  const dates = tripDates(startDate, endDate);
  const store = db();
  const trip = doc(collection(store, 'trips'));
  const inviteToken = generateInviteToken();
  const organizerName = user.displayName?.trim() || '发起人';
  const createdAt = serverTimestamp();
  const batch = writeBatch(store);
  batch.set(trip, {
    title, destination, ...dates, status: 'active', organizerUid: user.uid, inviteToken, createdAt,
  });
  batch.set(doc(trip, 'members', user.uid), {
    displayName: organizerName, role: 'organizer', avatarBg: '#C85A32', joinedAt: createdAt,
  });
  batch.set(doc(store, 'invites', inviteToken), {
    tripId: trip.id, tripTitle: title, organizerName, createdAt,
  });
  batch.set(doc(store, 'users', user.uid, 'trips', trip.id), {
    tripId: trip.id, role: 'organizer', joinedAt: createdAt,
  });
  await batch.commit();
  return trip.id;
}

export async function updateTripFields(tripId: string, fields: TripFields) {
  const { title, destination, startDate, endDate } = fields;
  const patch: TripFields = {};
  if (title !== undefined) patch.title = title;
  if (destination !== undefined) patch.destination = destination;
  if (startDate !== undefined || endDate !== undefined || fields.daysCount !== undefined) {
    Object.assign(patch, tripDates(startDate ?? '', endDate ?? ''));
  }
  if (Object.keys(patch).length) await updateDoc(doc(db(), 'trips', tripId), patch);
}

export function setTripLocked(tripId: string, locked: boolean) {
  return updateDoc(doc(db(), 'trips', tripId), { status: locked ? 'locked' : 'active' });
}

export function subscribeTrip(
  tripId: string, cb: (trip: Trip | null) => void, onError?: () => void
): Unsubscribe {
  const ref = doc(db(), 'trips', tripId);
  let trip: QueryDocumentSnapshot | undefined;
  let members: QueryDocumentSnapshot[] | undefined;
  function publish() {
    if (trip && members) cb(docToTrip(trip, members, trip.data().inviteToken ?? ''));
  }
  function stop() {
    stopTrip();
    stopMembers();
  }
  function fail() {
    stop();
    cb(null);
    onError?.();
  }
  const stopTrip = onSnapshot(ref, snapshot => {
    if (!snapshot.exists()) {
      trip = undefined;
      cb(null);
      return;
    }
    trip = snapshot;
    publish();
  }, fail);
  const stopMembers = onSnapshot(collection(ref, 'members'), snapshot => {
    members = snapshot.docs;
    publish();
  }, fail);
  return stop;
}

export function subscribeMyTrips(
  uid: string, cb: (trips: Trip[]) => void, onError?: () => void
): Unsubscribe {
  const listeners = new Map<string, Unsubscribe>();
  const trips = new Map<string, Trip>();
  function clear() {
    listeners.forEach(stop => stop());
    listeners.clear();
    trips.clear();
  }
  // Wait for the membership batch to commit before starting member-only reads.
  const options = { includeMetadataChanges: true };
  const stopPointers = onSnapshot(collection(db(), 'users', uid, 'trips'), options, snapshot => {
    for (const change of snapshot.docChanges(options)) {
      const id = change.doc.id;
      if (change.type === 'removed') {
        listeners.get(id)?.();
        listeners.delete(id);
        trips.delete(id);
      } else if (!change.doc.metadata.hasPendingWrites && !listeners.has(id)) {
        listeners.set(id, subscribeTrip(id, trip => {
          if (trip?.members.some(member => member.id === uid)) trips.set(id, trip);
          else trips.delete(id);
          cb([...trips.values()]);
        }, onError));
      }
    }
    cb([...trips.values()]);
  }, () => {
    clear();
    cb([]);
    onError?.();
  });
  return () => {
    stopPointers();
    clear();
  };
}
