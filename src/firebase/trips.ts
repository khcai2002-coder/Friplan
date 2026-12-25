import type { User } from 'firebase/auth';
import {
  collection, doc, getDoc, getDocFromServer, getDocsFromServer, limit, onSnapshot, query,
  runTransaction, serverTimestamp, setDoc, snapshotEqual, updateDoc, writeBatch,
  type QueryDocumentSnapshot, type Unsubscribe,
} from 'firebase/firestore';
import { tr } from '../i18n/translate.ts';
import type { ItineraryItem, Member, Trip } from '../types/trip';
import type { PastCompanion } from '../utils/ticket';
import { companionWrites } from './companionData';
import { buildPublicShare, type PublicShare } from '../utils/publicShare';
import { canLeaveTrip, canRemoveMember } from '../utils/tripRules';
import { parseJoinHash } from '../utils/invite';
import { validateTripDates } from '../utils/tripDates';
import { db } from './db';
import { auth } from './authClient';
import { isRealMode } from './config';
import { cleanupPointer, finishDeparture, clearPrivate, deleteTripTree, type CleanupStore } from './tripCleanup';
import { docToTrip, generateInviteToken, isRemovedByOrganizer, isTripAccessLost, RemovedFromTripError } from './tripData';

export { docToTrip, generateInviteToken, RemovedFromTripError };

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
  const organizerName = user.displayName?.trim() || '发起人'; // stored in Firestore: data value, not translated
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

export async function addCompanions(
  trip: Pick<Trip, 'id'>, people: PastCompanion[],
): Promise<{ added: number; failed: number }> {
  const addedBy = auth().currentUser?.uid;
  if (!addedBy) throw new Error(tr('trip.signInRequired'));
  const store = db();
  let added = 0;
  for (const person of people) {
    try {
      const { viaTripId } = person;
      const source = await getDocFromServer(doc(store, 'trips', viaTripId, 'members', person.id));
      const { displayName, avatarBg } = source.data() ?? {};
      if (typeof displayName !== 'string' || typeof avatarBg !== 'string') continue;
      const profile = { displayName, avatarBg, viaTripId };
      const batch = writeBatch(store);
      const { member, pointer } = companionWrites(profile, trip.id, addedBy, serverTimestamp());
      batch.set(doc(store, 'trips', trip.id, 'members', person.id), member);
      batch.set(doc(store, 'users', person.id, 'trips', trip.id), pointer);
      await batch.commit();
      added++;
    } catch {
      // Each companion has an independent membership and pointer batch.
    }
  }
  return { added, failed: people.length - added };
}

export async function joinTrip(user: Pick<User, 'uid'>, token: string, displayName: string) {
  const invite = await getInvite(token);
  if (!invite) return null;
  const { tripId } = invite;
  const store = db();
  // A non-member can read their own pointer but cannot read the member roster.
  const pointer = doc(store, 'users', user.uid, 'trips', tripId);
  const removed = doc(store, 'trips', tripId, 'removedMembers', user.uid);
  const tombstone = await getDocFromServer(removed);
  if (tombstone.exists() && isRemovedByOrganizer(tombstone.data(), user.uid)) {
    throw new RemovedFromTripError();
  }
  if (!tombstone.exists() && (await getDocFromServer(pointer)).exists()) return tripId;

  const name = displayName.trim();
  if (!name || name.length > 20) throw new Error(tr('trip.invalidNameLength'));
  const joinedAt = serverTimestamp();
  const batch = writeBatch(store);
  if (tombstone.exists()) {
    await clearPrivate(cleanupStore(tombstone), tripId, user.uid);
    batch.delete(removed);
  }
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

export function endTrip(tripId: string) {
  return updateDoc(doc(db(), 'trips', tripId), { status: 'locked', endedAt: serverTimestamp() });
}

function departure(trip: Trip, uid: string, by: string, displayName: string, avatarBg: string) {
  const store = db();
  const batch = writeBatch(store);
  batch.delete(doc(store, 'trips', trip.id, 'members', uid));
  batch.set(doc(store, 'trips', trip.id, 'removedMembers', uid), {
    displayName: displayName.slice(0, 40), avatarBg, removedAt: serverTimestamp(), by,
  });
  return batch;
}

export async function leaveTrip(uid: string, trip: Trip, displayName: string, avatarBg: string) {
  if (!canLeaveTrip({ id: uid }, trip) || auth().currentUser?.uid !== uid) throw new Error(tr('trip.cannotLeave'));
  const batch = departure(trip, uid, uid, displayName, avatarBg);
  // Include private items in the leave batch so a rejected leave preserves them.
  const personal = collection(db(), 'trips', trip.id, 'privateMemos', uid, 'items');
  const page = await getDocsFromServer(query(personal, limit(400 - 2)));
  for (const item of page.docs) batch.delete(item.ref);
  await batch.commit();
  // Recheck even a short page for writes made before membership was revoked.
  const removed = await getDocFromServer(doc(db(), 'trips', trip.id, 'removedMembers', uid));
  if (removed.exists()) await finishDeparture(cleanupStore(removed), trip.id, uid);
}

export async function removeMember(trip: Trip, member: Member) {
  const by = auth().currentUser?.uid;
  if (!by || by === member.id || !canRemoveMember({ id: by }, trip, member)) throw new Error(tr('trip.cannotRemoveCompanion'));
  await departure(trip, member.id, by, member.name, member.avatarBg).commit();
}

export function allowRejoin(trip: Pick<Trip, 'id'>, uid: string) {
  return updateDoc(doc(db(), 'trips', trip.id, 'removedMembers', uid), { rejoinAllowed: true });
}

function cleanupStore(guard?: QueryDocumentSnapshot): CleanupStore {
  const store = db();
  return {
    async page(path, size) {
      const snapshot = await getDocsFromServer(query(collection(store, path), limit(size)));
      return snapshot.docs.map(d => d.id);
    },
    async exists(path) {
      return (await getDocFromServer(doc(store, path))).exists();
    },
    async remove(paths, markDeleting) {
      // A concurrent rejoin replaces the pointer and removes the tombstone.
      // Never let a stale cleanup erase the new membership or its private items.
      if (guard) return runTransaction(store, async tx => {
        if (!snapshotEqual(await tx.get(guard.ref), guard)) throw new Error(tr('trip.membersChanged'));
        for (const path of paths) tx.delete(doc(store, path));
      });
      const batch = writeBatch(store);
      if (markDeleting) batch.update(doc(store, markDeleting), { deleting: true });
      for (const path of paths) batch.delete(doc(store, path));
      await batch.commit();
    },
  };
}

export async function deleteTrip(trip: Trip, uid: string) {
  const current = (await getDocFromServer(doc(db(), 'trips', trip.id))).data();
  if (!current) return;
  if (uid !== current.organizerUid || auth().currentUser?.uid !== uid) throw new Error(tr('trip.cannotDelete'));
  await deleteTripTree(cleanupStore(), trip.id, uid, current.inviteToken ?? '', current.deleting === true);
}

export async function cleanupDepartedTrips(uid: string) {
  if (!isRealMode || auth().currentUser?.uid !== uid) return;
  const pointers = await getDocsFromServer(collection(db(), 'users', uid, 'trips'));
  await Promise.all(pointers.docs.map(p => cleanupPointer(cleanupStore(p), p.id, uid)));
}

export function publishShare(trip: Trip, items: ItineraryItem[]) {
  return setDoc(doc(db(), 'publicShares', trip.id), {
    ...buildPublicShare(trip, items), updatedAt: serverTimestamp(),
  });
}

export async function getPublicShare(tripId: string): Promise<PublicShare | null> {
  const share = await getDocFromServer(doc(db(), 'publicShares', tripId));
  return share.exists() ? share.data() as PublicShare : null;
}

export function subscribeTrip(
  tripId: string, cb: (trip: Trip | null, activity?: number, failed?: boolean) => void, onError?: () => void
): Unsubscribe {
  const ref = doc(db(), 'trips', tripId);
  let trip: QueryDocumentSnapshot | undefined;
  let members: QueryDocumentSnapshot[] | undefined;
  let removed: QueryDocumentSnapshot[] | undefined;
  function publish() {
    if (!trip || !members || !removed) return;
    const { inviteToken, updatedAt, createdAt } = trip.data();
    cb(docToTrip(trip, members, inviteToken ?? '', new Date(), removed), updatedAt?.toMillis?.() ?? createdAt?.toMillis?.());
  }
  function stop() {
    stopTrip();
    stopMembers();
    stopRemoved();
  }
  function fail(error: { code: string }) {
    stop();
    const failed = !isTripAccessLost(error.code);
    cb(null, undefined, failed);
    if (failed) onError?.();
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
  const stopRemoved = onSnapshot(collection(ref, 'removedMembers'), snapshot => {
    removed = snapshot.docs;
    publish();
  }, fail);
  return stop;
}

export function subscribeMyTrips(
  uid: string, cb: (trips: Trip[], activity: ReadonlyMap<string, number>) => void,
  onError?: () => void, onDropped?: (id: string) => void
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
      } else if (!change.doc.metadata.hasPendingWrites && (!listeners.has(id) || !trips.has(id))) {
        // A rejoin may overwrite a stale pointer after its old listener failed.
        listeners.get(id)?.();
        activity.delete(id);
        const joined = change.doc.data().joinedAt?.toMillis?.() ?? 0;
        let dropped = false;
        listeners.set(id, subscribeTrip(id, (trip, timestamp, failed) => {
          activity.set(id, Math.max(timestamp ?? 0, joined));
          if (trip?.members.some(member => member.id === uid)) {
            trips.set(id, trip);
            dropped = false;
          } else {
            trips.delete(id);
            if (!failed && !dropped) onDropped?.(id);
            dropped = true;
          }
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
