import { collection, doc, onSnapshot, serverTimestamp, setDoc, Timestamp } from 'firebase/firestore';
import { countOnline } from '../utils/presence';
import { db } from './db';

export function subscribePresence(tripId: string, uid: string, locked: boolean, receive: (count: number) => void) {
  const presence = collection(db(), 'trips', tripId, 'presence');
  let lastSeen: number[] = [];
  const refresh = () => receive(countOnline(lastSeen, Date.now()));
  const unsubscribe = onSnapshot(presence, snapshot => {
    lastSeen = snapshot.docs.map(entry => entry.get('lastSeen', { serverTimestamps: 'estimate' }))
      .filter(value => value instanceof Timestamp).map(value => value.toMillis());
    refresh();
  }, () => {
    lastSeen = [];
    refresh();
  });

  // Recount even if everyone else has closed the app and snapshots stop.
  let nextWrite = 0;
  function tick() {
    if (document.visibilityState !== 'visible') return;
    refresh();
    const now = Date.now();
    if (locked || now < nextWrite) return;
    nextWrite = now + 60_000;
    void setDoc(doc(presence, uid), { lastSeen: serverTimestamp() })
      .catch(() => { /* Retry on the next visible heartbeat. */ });
  }
  tick();
  const timer = window.setInterval(tick, 5_000);
  document.addEventListener('visibilitychange', tick);
  return () => {
    unsubscribe();
    window.clearInterval(timer);
    document.removeEventListener('visibilitychange', tick);
  };
}
