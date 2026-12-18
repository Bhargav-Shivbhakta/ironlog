import { ymAdd, pad2 } from './dates.js';
// The Budget book kept in memory and patched one record at a time (tools/perf/REPORT.md §4 Budget item 3).
// Two views of the same data: `win` (this and last month, plus anything waiting for review or not settled: what the widget and the month need)
// and `full` (every transaction, loaded the first time a screen asks for history, search, tax or export). A write patches both with ONE read of the
// record it wrote; a change that arrives from another device does the same through the bus. Records are replaced, never edited in place.
const SCOPES = ['personal', 'shared'];
export const windowStart = (today) => { const [y, m] = ymAdd(+today.slice(0, 4), +today.slice(5, 7) - 1, -1); return `${y}-${pad2(m + 1)}-01`; };

export function createCache({ store, kinds, own, fromRec, me, bus = null }) {
  const names = Object.keys(kinds), byKind = {}; names.forEach((k) => { byKind[kinds[k]] = k; });
  let full = null, win = null, from = null, loadingFull = null, loadingWin = null, st = { reads: 0 };
  const empty = () => ({ me, personal: {}, shared: {}, prefs: { acct: {} }, settings: {} });
  const split = (b) => { for (const sc of SCOPES) { const all = b[sc].categories; b[sc].categories = all.filter((c) => c.kind !== 'income'); b[sc].incomeCats = all.filter((c) => c.kind === 'income'); } return b; };
  const q = async (sc, k, where = []) => { const r = (await store.query(kinds[k], where, own(sc))).map(fromRec); st.reads += r.length; return r; };
  const withSettings = async (b) => { const s = await store.get({ kind: 'settings', id: 'budget' }); b.settings = s || {}; b.prefs = { acct: (s && s.acct) || {} }; return b; };
  async function loadFull() {
    const b = empty();
    await Promise.all(SCOPES.flatMap((sc) => names.map(async (k) => { b[sc][k] = await q(sc, k); })));
    return withSettings(split(b));
  }
  async function loadWin(start) {
    const b = empty();
    await Promise.all(SCOPES.flatMap((sc) => names.map(async (k) => {
      if (k !== 'transactions') { b[sc][k] = await q(sc, k); return; }
      const parts = await Promise.all([q(sc, k, [['date', '>=', start]]), q(sc, k, [['status', '==', 'review']]), ...(sc === 'shared' ? [q(sc, k, [['settled', '==', false]])] : [])]);
      const seen = new Set(); b[sc][k] = parts.flat().filter((t) => !seen.has(t.id) && seen.add(t.id));
    })));
    return withSettings(split(b));
  }
  const inWin = (t, start) => (t.date || '') >= start || t.status === 'review' || t.settled === false;
  function put(b, sc, key, id, rec, isWin) {
    const lists = key === 'categories' ? ['categories', 'incomeCats'] : [key];
    for (const l of lists) { const a = b[sc][l], i = a.findIndex((x) => x.id === id); if (i >= 0) a.splice(i, 1); }
    if (!rec) return;
    if (isWin && key === 'transactions' && !inWin(rec, from)) return;
    const l = key === 'categories' && rec.kind === 'income' ? 'incomeCats' : key; b[sc][l].push(rec);
  }
  // after a write (or a remote change): read the one record and patch what is loaded
  async function touch(kind, id, owner) {
    const key = byKind[kind]; if (!key || (!full && !win)) return;
    const sc = owner === null ? 'shared' : (owner === undefined || owner === me) ? 'personal' : null; if (!sc) return;
    const r = await store.get({ kind, id, ...(sc === 'shared' ? { owner: null } : {}) }); st.reads += r ? 1 : 0;
    const rec = r && !r.deleted ? fromRec(r) : null;
    if (full) put(full, sc, key, id, rec, false); if (win) put(win, sc, key, id, rec, true);
  }
  async function touchSettings() { const s = await store.get({ kind: 'settings', id: 'budget' }); for (const b of [full, win]) if (b) { b.settings = s || {}; b.prefs = { acct: (s && s.acct) || {} }; } }
  if (bus && bus.on) Object.keys(byKind).concat('settings').forEach((kind) => bus.on(`${kind}.changed`, (e) => { const d = e && (e.data || e.payload || e); if (!d || d.source !== 'remote') return; (d.refs || []).forEach((r) => (kind === 'settings' ? touchSettings() : touch(r.kind, r.id, r.owner)).catch(() => { full = win = null; })); }));
  return {
    async win(today) { const s = windowStart(today); if (win && from === s) return win; if (full && from !== s) { win = null; } return (loadingWin = loadingWin || loadWin((from = s)).then((b) => { win = b; loadingWin = null; return b; }, (e) => { loadingWin = null; throw e; })); },
    async full() { if (full) return full; return (loadingFull = loadingFull || loadFull().then((b) => { full = b; loadingFull = null; return b; }, (e) => { loadingFull = null; throw e; })); },
    touch, touchSettings, drop() { full = win = null; }, loaded: () => ({ full: !!full, win: !!win }), stats: st, from: () => from,
  };
}
