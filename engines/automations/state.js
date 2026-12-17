// What the Automations engine remembers: the person's modes, the master switch, "pause for today", the ledger of what they undid (AU-5), the open
// proposals and the recent runs. Modes, master, pause and ledger go to the `automations` record (kind exists in data/kinds.js, personal, never shared);
// proposals and runs stay on the device (kv) until Data has the kinds `proposals` and `automationRuns` (request R-19).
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
  return {
    load, get: () => rec,
    async setMaster(on) { await load(); rec.master = !!on; await save(); },
    async pause(date) { await load(); rec.pausedOn = date || null; await save(); },
    async setMode(id, mode) { await load(); rec.rules = { ...rec.rules, [id]: { ...(rec.rules[id] || {}), mode } }; await save(); },
    modeOf: (id) => (rec.rules[id] || {}).mode || null,
    async markUndone(key) { await load(); rec.ledger = { ...rec.ledger, [key]: 1 }; const keys = Object.keys(rec.ledger); if (keys.length > 400) for (const k of keys.slice(0, keys.length - 400)) delete rec.ledger[k]; await save(); },
    undone: (key) => !!rec.ledger[key],
    proposals: () => kget('automations.proposals', []), setProposals: (v) => kset('automations.proposals', v.slice(0, 100)),
    runs: () => kget('automations.runs', []),
    async addRun(r) { const all = (await kget('automations.runs', [])).filter((x) => now() - x.at < 30 * DAY); await kset('automations.runs', [r, ...all].slice(0, 200)); },
    async setRuns(v) { await kset('automations.runs', v); },
    counts: () => kget('automations.counts', {}), setCounts: (v) => kset('automations.counts', v),
  };
}
