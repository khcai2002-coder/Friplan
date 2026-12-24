// Paths are relative to the database root. Always query the server again after
// deleting a page so a retry needs neither saved cursors nor cached snapshots.
export interface CleanupStore {
  page(path: string, limit: number): Promise<string[]>;
  remove(paths: string[], markDeleting?: string): Promise<void>;
  exists(path: string): Promise<boolean>;
}

async function drain(store: CleanupStore, path: string, children: string[] = [], keep?: string) {
  while (true) {
    const page = await store.page(path, 400);
    const ids = page.filter(id => id !== keep);
    if (!ids.length) return;
    for (const id of ids) {
      for (const child of children) await drain(store, `${path}/${id}/${child}`);
    }
    await store.remove(ids.map(id => `${path}/${id}`));
    if (page.length < 400) return;
  }
}

export function clearPrivate(store: CleanupStore, id: string, uid: string) {
  return drain(store, `trips/${id}/privateMemos/${uid}/items`);
}

export async function deleteTripTree(store: CleanupStore, id: string, uid: string, token: string, deleting: boolean) {
  const root = `trips/${id}`;
  const invite = `invites/${token}`;
  const links = token && await store.exists(invite) ? [invite] : [];
  // Revocation and the flag commit together, even if cleanup never resumes.
  await store.remove([...links, `publicShares/${id}`], deleting ? undefined : root);
  await drain(store, `${root}/items`);
  await drain(store, `${root}/memos`, ['done']);
  await drain(store, `${root}/polls`, ['votes', 'comments', 'changes']);
  await drain(store, `${root}/presence`);
  await drain(store, `${root}/costs`);
  await drain(store, `${root}/members`, [], uid);
  await drain(store, `${root}/removedMembers`);
  // Private deletes are blocked while deleting. Keep the pointer for retries.
  await store.remove([`${root}/members/${uid}`, root]);
  await finishDeparture(store, id, uid);
}

export async function cleanupPointer(store: CleanupStore, id: string, uid: string) {
  const root = `trips/${id}`;
  try {
    if (await store.exists(root)) return;
  } catch (error) {
    if ((error as { code?: string })?.code !== 'permission-denied') throw error;
    if (!await store.exists(`${root}/removedMembers/${uid}`)) return;
  }
  await finishDeparture(store, id, uid);
}

export async function finishDeparture(store: CleanupStore, id: string, uid: string) {
  await clearPrivate(store, id, uid);
  await store.remove([`users/${uid}/trips/${id}`]);
}
