// Pause sharing (D-17): `pausedUntil` on each of my share records. firestore.rules reads it, so the pause holds on the server and
// ends by itself; the partner's app reads the same field (data/sharing-levels.js).
import { SHAREABLE } from '../../data/kinds.js';

export async function pauseSharing(store, uid, until) {
  for (const kind of SHAREABLE) {
    const ref = { kind: 'shares', id: kind, owner: uid }, r = await store.get(ref).catch(() => null);
    if (r && !r.deleted) await store.update(ref, { pausedUntil: until });
    else if (until) await store.create('shares', { kind, level: 'view', pausedUntil: until }, { id: kind });
  }
}
export async function isPaused(store, uid, now) {
  const r = await store.get({ kind: 'shares', id: SHAREABLE[0], owner: uid }).catch(() => null);
  return !!r && r.pausedUntil > now;
}
