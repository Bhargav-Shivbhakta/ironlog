// What the Automations engine remembers: the person's modes, the master switch, "pause for today", the ledger of what they undid (AU-5), the open
// proposals and the recent runs. Modes, master, pause and ledger go to the `automations` record (kind exists in data/kinds.js, personal, never shared);
// proposals and runs are records of the kinds `proposals` (id = the proposal id) and `automationRuns` (id = the run id), both personal and never shared (R-19);
// with no store (tests, or no session yet) they stay on the device (kv) as before.
const REF = { kind: 'automations', id: 'rules' };
const DAY = 86400000;

export function createState({ store = null, kv = null, now = Date.now }) {
  let rec = { master: true, pausedOn: null, rules: {}, ledger: {} }, loaded = false;
  const mem = {};
  const kget = async (k, d) => { if (!kv) return mem[k] ?? d; try { const v = await kv.get(k); return v == null ? d : v; } catch { return mem[k] ?? d; } };
  const kset = async (k, v) => { mem[k] = v; if (kv) { try { await kv.set(k, v); } catch { /* memory only */ } } };
  async function load() {
    if (loaded) return rec; loaded = true;
    if (store) { try { const r = await store.get(REF); if (r) rec = { master: r.master !== false, pausedOn: r.pausedOn || null, rules: r.rules || {}, ledger: r.ledger || {} }; } catch { /* first run, or no session yet */ } }
    return rec;
  }
  async function save() { if (!store) return; try { await store.create('automations', { master: rec.master, pausedOn: rec.pausedOn, rules: rec.rules, ledger: rec.ledger }, { id: 'rules' }); } catch { /* kept in memory; the next save tries again */ } }
  // one record per proposal / run: the list is cached, a whole-list write is turned into creates, updates and deletes of what changed
  const cache = {}, KEEP = { proposals: 100, automationRuns: 200 };
  async function items(kind) {
    if (cache[kind]) return cache[kind];
    try { cache[kind] = (await store.query(kind, [])).filter((r) => !r.deleted).map(({ id, owner, createdBy, createdAt, updatedBy, updatedAt, deleted, ...d }) => d); }
    catch { cache[kind] = null; return null; }                                  // no session yet: the device copy answers
    return cache[kind];
  }
  async function sync(kind, idKey, next) {
    const old = (await items(kind)) || [], by = new Map(old.map((x) => [x[idKey], x])), keep = next.slice(0, KEEP[kind]), ids = new Set(keep.map((x) => x[idKey]));
    cache[kind] = keep;
    try {
      for (const x of keep) { const o = by.get(x[idKey]); if (!o) await store.create(kind, x, { id: x[idKey] }); else if (JSON.stringify(o) !== JSON.stringify(x)) await store.update({ kind, id: x[idKey] }, x); }
      for (const o of old) if (!ids.has(o[idKey])) await store.softDelete({ kind, id: o[idKey] });
    } catch { /* kept in memory and on the device; the next write tries again */ }
  }
  const viaStore = async (kind, key, dflt) => { if (!store) return kget(key, dflt); const v = await items(kind); return v == null ? kget(key, dflt) : v; };
  return {
    load, get: () => rec,
    async setMaster(on) { await load(); rec.master = !!on; await save(); },
    async pause(date) { await load(); rec.pausedOn = date || null; await save(); },
    async setMode(id, mode) { await load(); rec.rules = { ...rec.rules, [id]: { ...(rec.rules[id] || {}), mode } }; await save(); },
    modeOf: (id) => (rec.rules[id] || {}).mode || null,
    async markUndone(key) { await load(); rec.ledger = { ...rec.ledger, [key]: 1 }; const keys = Object.keys(rec.ledger); if (keys.length > 400) for (const k of keys.slice(0, keys.length - 400)) delete rec.ledger[k]; await save(); },
    undone: (key) => !!rec.ledger[key],
    proposals: () => viaStore('proposals', 'automations.proposals', []),
    async setProposals(v) { await kset('automations.proposals', v.slice(0, 100)); if (store) await sync('proposals', 'id', v); },
    runs: () => viaStore('automationRuns', 'automations.runs', []),
    async addRun(r) { const all = ((await viaStore('automationRuns', 'automations.runs', [])) || []).filter((x) => now() - x.at < 30 * DAY), next = [r, ...all].slice(0, 200); await kset('automations.runs', next); if (store) await sync('automationRuns', 'runId', next); },
    async setRuns(v) { await kset('automations.runs', v); if (store) await sync('automationRuns', 'runId', v); },
    counts: () => kget('automations.counts', {}), setCounts: (v) => kset('automations.counts', v),
  };
}
