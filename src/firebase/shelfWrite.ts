import { setDoc, type DocumentData, type DocumentReference } from 'firebase/firestore';

// A competing restore becomes an update at the fixed ID. Only the winner may auto-vote.
export async function createOnce(ref: DocumentReference, fields: DocumentData) {
  try {
    await setDoc(ref, fields);
    return true;
  } catch (error) {
    if (error instanceof Object && 'code' in error &&
        (error.code === 'permission-denied' || error.code === 'already-exists')) return false;
    throw error;
  }
}
