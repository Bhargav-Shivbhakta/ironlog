// Theme, wallpaper and icons follow the account, as the old Hub synced them per profile: own `settings` records (never shared).
// The device copy (localStorage) is only what doors/look-boot.js paints before the account has answered.
import * as P from './settings-prefs.js';

const ref = (id) => ({ kind: 'settings', id });
const values = (id) => Object.fromEntries(P.SYNCED[id].map((k) => [k, P.get(k)]));

async function push(store, id) {
  const sent = values(id), r = await store.get(ref(id));
  if (r && !r.deleted) await store.update(ref(id), sent); else await store.create('settings', sent, { id });
  if (JSON.stringify(values(id)) === JSON.stringify(sent)) P.adopt('dirty.' + id, null);
}

// -> {changed, cleared}: what the account's answer did to this device's copy. uid: the signed-in account.
export async function startLookSync({ store, uid }) {
  const owner = P.get('lookOwner'), mine = !owner || owner === uid;
  let changed = false, cleared = false, queue = Promise.resolve();
  for (const id of Object.keys(P.SYNCED)) {
    try {
      const has = P.SYNCED[id].some((k) => P.get(k) != null);
      if (mine && P.get('dirty.' + id)) { await push(store, id); continue; }        // changed here and not saved yet (offline, or closed too soon)
      const r = await store.get(ref(id));
      if (r && !r.deleted) {
        for (const k of P.SYNCED[id]) { const v = r[k] ?? null; if (v !== P.get(k)) { P.adopt(k, v); changed = true; } }
        P.adopt('dirty.' + id, null);
      } else if (!mine) {        // another account's copy: never carried over
        for (const k of P.SYNCED[id]) if (P.get(k) != null) { P.adopt(k, null); cleared = true; }
        P.adopt('dirty.' + id, null);
      } else if (has) await push(store, id);          // first sign-in: what was chosen on this device goes to the account
    } catch { return { changed, cleared }; }          // no answer: the device copy stands until next time
  }
  P.adopt('lookOwner', uid);
  P.onLookChange((id) => { queue = queue.then(() => push(store, id)).catch(() => {}); });
  return { changed, cleared, settled: () => queue };
}
