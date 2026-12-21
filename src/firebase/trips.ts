import type { User } from 'firebase/auth';
import {
  collection, doc, getDoc, getDocsFromServer, onSnapshot, serverTimestamp, updateDoc, writeBatch,
  type QueryDocumentSnapshot, type Unsubscribe,
} from 'firebase/firestore';
import type { Trip } from '../types/trip';
import { parseJoinHash } from '../utils/invite';
import { validateTripDates } from '../utils/tripDates';
import { db } from './db';
import { docToTrip, generateInviteToken } from './tripData';

export { docToTrip, generateInviteToken };

export async function updateMemberNames(uid: string, displayName: string) {
  const store = db();
  const index = await getDocsFromServer(collection(store, 'users', uid, 'trips'));
  const results = await Promise.allSettled(index.docs.map(({ id }) =>
    updateDoc(doc(store, 'trips', id, 'members', uid), { displayName })
  ));
  const failed = results.filter(result => result.status === 'rejected').length;
  return { succeeded: results.length - failed, failed };
}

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

export type Invite = { tripId: string; tripTitle: string; organizerName: string };

export async function getInvite(token: string): Promise<Invite | null> {
  if (!parseJoinHash(`#/join/${token}`)) return null;
  const data = (await getDoc(doc(db(), 'invites', token))).data();
  if (!data) return null;
  const { tripId, tripTitle, organizerName } = data;
  if (typeof tripId !== 'string' || !tripId || tripId.includes('/') ||
      typeof tripTitle !== 'string' || typeof organizerName !== 'string') return null;
  return { tripId, tripTitle, organizerName };
}

export async function joinTrip(user: Pick<User, 'uid'>, token: string, displayName: string) {
  const invite = await getInvite(token);
  if (!invite) return null;
  const { tripId } = invite;
  const store = db();
  // A non-member can read their own pointer but cannot read the member roster.
  const pointer = doc(store, 'users', user.uid, 'trips', tripId);
  if ((await getDoc(pointer)).exists()) return tripId;

  const name = displayName.trim();
  if (!name || name.length > 20) throw new Error('请输入 1 至 20 个字符的名字');
  const joinedAt = serverTimestamp();
  const batch = writeBatch(store);
  batch.set(doc(store, 'trips', tripId, 'members', user.uid), {
    displayName: name, role: 'friend', avatarBg: '#5A7D66', joinedAt, inviteToken: token,
  });
  batch.set(pointer, { tripId, role: 'friend', joinedAt });
  await batch.commit();
  return tripId;
}

export async function updateTripFields(trip: Pick<Trip, 'id' | 'title' | 'inviteCode'>, fields: TripFields) {
  const { title, destination, startDate, endDate } = fields;
  const patch: TripFields = {};
  if (title !== undefined && title !== trip.title) patch.title = title;
  if (destination !== undefined) patch.destination = destination;
  if (startDate !== undefined || endDate !== undefined || fields.daysCount !== undefined) {
    Object.assign(patch, tripDates(startDate ?? '', endDate ?? ''));
  }
  if (!Object.keys(patch).length) return;
  const store = db();
  const batch = writeBatch(store);
  batch.update(doc(store, 'trips', trip.id), patch);
  if (patch.title !== undefined) {
    batch.update(doc(store, 'invites', trip.inviteCode), { tripTitle: patch.title });
  }
  await batch.commit();
}

export function saveAlbum(tripId: string, albumUrl: string, albumLabel: string) {
  return updateDoc(doc(db(), 'trips', tripId), { albumUrl, albumLabel });
}

export function setTripLocked(tripId: string, locked: boolean) {
  return updateDoc(doc(db(), 'trips', tripId), { status: locked ? 'locked' : 'active' });
}

export function subscribeTrip(
  tripId: string, cb: (trip: Trip | null, activity?: number) => void, onError?: () => void
): Unsubscribe {
  const ref = doc(db(), 'trips', tripId);
  let trip: QueryDocumentSnapshot | undefined;
  let members: QueryDocumentSnapshot[] | undefined;
  function publish() {
    if (!trip || !members) return;
    const { inviteToken, updatedAt, createdAt } = trip.data();
    cb(docToTrip(trip, members, inviteToken ?? ''), updatedAt?.toMillis?.() ?? createdAt?.toMillis?.());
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
  uid: string, cb: (trips: Trip[], activity: ReadonlyMap<string, number>) => void, onError?: () => void
): Unsubscribe {
  const listeners = new Map<string, Unsubscribe>();
  const trips = new Map<string, Trip>();
  const activity = new Map<string, number>();
  function publish() {
    // Each pointer starts independent trip and roster reads. Don't pick a trip
    // from a partial initial snapshot or report an empty desk while they load.
    if (activity.size === listeners.size) cb([...trips.values()], new Map(activity));
  }
  function clear() {
    listeners.forEach(stop => stop());
    listeners.clear();
    trips.clear();
    activity.clear();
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
        activity.delete(id);
      } else if (!change.doc.metadata.hasPendingWrites && !listeners.has(id)) {
        const joined = change.doc.data().joinedAt?.toMillis?.() ?? 0;
        listeners.set(id, subscribeTrip(id, (trip, timestamp) => {
          activity.set(id, Math.max(timestamp ?? 0, joined));
          if (trip?.members.some(member => member.id === uid)) trips.set(id, trip);
          else trips.delete(id);
          publish();
        }, onError));
      }
    }
    publish();
  }, () => {
    clear();
    publish();
    onError?.();
  });
  return () => {
    stopPointers();
    clear();
  };
}
