// Parent approval for helper ticks (functions/chores/helper.js, firestore.rules helperTicks): a child or a cleaner ticks a chore through their link, the server
// keeps it as a PENDING record helperTicks/{linkId}__{choreId}__{day}, and a household member approves it (the chore is then done, by the helper's name) or says
// it was not done. These records are written by the function only; a member may change just `state`, `decidedBy`, `decidedAt` (then `applied`, `appliedAt`),
// so they go straight to the backend, not through the store (which adds its own stamps). No household or no backend (a device without sync): nothing pending.
const serverTime = () => ({ __fv: 'serverTime' });

// backend(): the store's backend (store._backend); hid(): the household id; me(): the signed-in uid
export function helperTicksPort({ backend, hid, me }) {
  const b = () => { const x = backend && backend(); return x && typeof x.query === 'function' ? x : null; };
  const write = async (id, data) => { const x = b(); if (!x) return { error: 'offline', message: 'This needs the household to be in sync.' }; await x.commit([{ op: 'update', path: 'helperTicks/' + id, data }]).acked; return { ok: true }; };
  return {
    // the ticks waiting for a yes or no, oldest first
    async pending() {
      const x = b(), h = hid && hid(); if (!x || !h) return [];
      const rows = await x.query('helperTicks', { where: [['hid', '==', h], ['state', '==', 'pending']], limit: 50 }, { source: 'server' }).catch(() => []);
      return rows.map((r) => ({ id: r.id, ...r.data })).filter((t) => t.linkId && t.choreId).sort((a, c) => (a.at || 0) - (c.at || 0));
    },
    decide: (id, state) => write(id, { state: state === 'confirmed' ? 'confirmed' : 'dismissed', decidedBy: me(), decidedAt: serverTime() }),
    applied: (id) => write(id, { applied: true, appliedAt: serverTime() }),
  };
}
