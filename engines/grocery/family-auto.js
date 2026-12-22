// The Grocery automations screen (p16) on the ONE shell Automations engine (engines/automations): the rules it does not have yet, safe re-registrations of the
// two whose Undo could not be saved, an Undo that still works after the app was closed, and the old Settings shape so both screens show the same modes.
//   G-STOCK  bought items go into the pantry      G-BUSY  a busy day: a quick meal      G-EXPIRE  food expiring: meal ideas
//   G-USEBY  use-by alert                         AUT-020 show the trip in Schedule (only if Schedule has not registered it)
// ports (all optional; a rule whose port is missing plans nothing): {busyDay() -> {date, label, why}|null, quickMeal(date) -> token|{undo}, unQuick(token),
//   schedule: {get() -> 'on'|'off', set(mode)}}. Adapters (through ctx.a): grocery (the engine adapter), reminders {schedule, cancel}.
import * as Ln from './lines.js';
import { round } from './units.js';

export const ORDER = ['AUT-033', 'AUT-031', 'G-STOCK', 'AUT-036', 'AUT-037', 'G-BUSY', 'G-EXPIRE', 'AUT-032', 'AUT-012', 'G-USEBY', 'AUT-020'];
export const TITLES = { 'AUT-033': 'Meal plan fills the list', 'AUT-031': 'Running low goes on the list', 'G-STOCK': 'Bought items go into the pantry', 'AUT-036': 'Finished trip goes to Budget', 'AUT-037': 'Skin product low goes on the list',
  'G-BUSY': 'Busy week: quick meals from Schedule', 'G-EXPIRE': 'Food expiring: meal ideas', 'AUT-032': 'Running low makes a Restock task', 'AUT-012': 'Evening before: a task of what’s left', 'G-USEBY': 'Use-by alert', 'AUT-020': 'Show the trip in Schedule' };

// the pantry moves of a bought week: what is already stocked and what is not
async function weekStock(g, week) {
  const products = await g.products(), moves = new Map((await g.moves()).map((m) => [m.id, m])), out = { in: [], out: [] };
  for (const x of await g.linesOf(week)) { if (!x.productId || !((x.purchasedQty || 0) > 0)) continue; const p = products.find((q) => q.id === x.productId), m = moves.get(x.id + '_' + x.productId);
    (m ? out.in : out.out).push({ lineId: x.id, productId: x.productId, qty: x.purchasedQty, units: round(x.purchasedQty * ((p && p.purchaseQty) || 1), 3), name: Ln.itemName(x, products) }); }
  return out;
}

export function groceryRules({ grocery: g, today, ports = {}, has = () => false }) {
  const rule = (o) => ({ kind: 'do', app: 'grocery', default: 'do', needs: ['grocery'], ...o });
  const hook = (mode) => { g.hooks.restock = () => mode === 'do'; };
  let stockMode = null;
  const out = [
    // override of the pack's AUT-031: the Undo token is the added line ids, so it survives a restart
    rule({ id: 'AUT-031', title: TITLES['AUT-031'], default: 'ask', when: ['stock.low'], time: true, input: () => ({}),
      async plan() { const low = await g.lowStock(); return low.length ? { ref: 'low:' + low.map((p) => p.id).sort().join(','), text: 'Add ' + low.length + ' running low: ' + low.map((p) => p.name).join(', '), data: {} } : null; },
      async apply() { const w = (await g.settings()).activeWeek, had = new Set((await g.linesOf(w)).map((x) => x.id)); await g.addLow(); return (await g.linesOf(w)).filter((x) => !had.has(x.id)).map((x) => x.id); },
      async undo(ids) { for (const id of ids || []) await g.removeLine(id); } }),
    // Do: the engine stocks each tick itself, and the finished trip is listed with its Undo. Ask / Off: ticks do not stock.
    rule({ id: 'G-STOCK', title: TITLES['G-STOCK'], when: ['shop.weekCompleted'], input: (e) => ({ week: e.data.week }), loadMode: async () => stockMode, legacySet: (m) => { stockMode = m; hook(m); },
      async plan({ week }) { const s = await weekStock(g, week), n = s.in.length + s.out.length; return n ? { ref: 'stock-' + week, text: n + (n === 1 ? ' item' : ' items') + ' went into the pantry', data: { week } } : null; },
      async apply({ week }) {
        const s = await weekStock(g, week);
        for (const x of s.out) { await g.move({ productId: x.productId, delta: x.units, reason: 'trip', sourceKind: 'shopLine', sourceId: x.lineId }); await g.store.create('pantryMoves', { productId: x.productId, delta: x.units, qty: x.qty, reason: 'trip', sourceKind: 'shopLine', sourceId: x.lineId, date: today() }, { id: x.lineId + '_' + x.productId }); }
        return [...s.in, ...s.out].map((x) => ({ lineId: x.lineId, productId: x.productId, units: x.units }));
      },
      async undo(list) { for (const x of list || []) { const m = await g.store.get({ kind: 'pantryMoves', id: x.lineId + '_' + x.productId }); if (!m || m.deleted) continue; await g.move({ productId: x.productId, delta: -x.units, reason: 'manual', sourceKind: 'undo' }); await g.store.softDelete({ kind: 'pantryMoves', id: x.lineId + '_' + x.productId }); } } }),
    rule({ id: 'G-BUSY', title: TITLES['G-BUSY'], default: 'ask', when: ['time.dayChanged'], time: true, input: () => ({}), ready: !!(ports.busyDay && ports.quickMeal),
      async plan() { const b = ports.busyDay && ports.quickMeal ? await ports.busyDay() : null; return b ? { ref: 'busy-' + b.date, text: 'Busy ' + b.label + ': a quick meal' + (b.why ? ' (' + b.why + ')' : ''), data: { date: b.date } } : null; },
      apply: ({ date }) => ports.quickMeal(date), undo: async (t) => { if (ports.unQuick) await ports.unQuick(t); } }),
    rule({ id: 'G-EXPIRE', title: TITLES['G-EXPIRE'], default: 'ask', when: ['time.dayChanged'], time: true, needs: ['grocery', 'reminders'], input: () => ({}),
      async plan() { const soon = await g.useFirst(3); return soon.length ? { ref: 'cook-' + soon.map((x) => x.product.id).sort().join(','), text: 'Cook with what expires first: ' + soon.map((x) => x.product.name).join(', '), data: { names: soon.map((x) => x.product.name) } } : null; },
      async apply({ names }, ctx) { return (await ctx.a('reminders')).schedule({ app: 'grocery', at: today() + 'T16:00', text: 'Meal idea: cook with ' + names.join(', ').toLowerCase(), ref: 'cook-' + today() }); },
      async undo(t, ctx) { await (await ctx.a('reminders')).cancel(t); } }),
    rule({ id: 'G-USEBY', title: TITLES['G-USEBY'], when: ['time.dayChanged'], time: true, needs: ['grocery', 'reminders'], input: () => ({}),
      async plan() { const soon = await g.useFirst(2); return soon.length ? { ref: 'useby-' + soon.map((x) => x.product.id).sort().join(','), text: 'Use first: ' + soon.map((x) => x.product.name).join(', '), data: { items: soon.map((x) => ({ id: x.product.id, name: x.product.name })) } } : null; },
      async apply({ items }, ctx) { const r = await ctx.a('reminders'), ids = []; for (const x of items) ids.push(await r.schedule({ app: 'grocery', at: today() + 'T09:00', text: 'Use ' + x.name.toLowerCase() + ' first (estimate, check the pack)', ref: 'useby-' + x.id })); return ids; },
      async undo(ids, ctx) { const r = await ctx.a('reminders'); for (const id of ids || []) await r.cancel(id); } }),
  ];
  if (!has('AUT-020')) out.push({ id: 'AUT-020', app: 'grocery', kind: 'show', title: TITLES['AUT-020'], default: 'on', ...(ports.schedule ? { loadMode: ports.schedule.get, legacySet: ports.schedule.set } : {}) });
  return out;
}

// Adds the rules to the shell engine and keeps every Undo token (kv), so Recent can undo after a restart too.
// -> {auto, list(), setMode, proposals(), accept(id), dismiss(id), recent(), undo(runId), load()}
export function createGroceryAuto({ auto, grocery: g, today, kv, adapter, ports = {}, bus = null }) {
  const have = () => auto.rules().some((r) => r.id === 'AUT-020');
  const mine = groceryRules({ grocery: g, today, ports, has: (id) => id === 'AUT-020' && have() });
  const byId = new Map(), key = (rid, ref) => 'grocery.auto.tok.' + rid + '|' + ref;
  let pending = null;                                                          // the plan being applied: the token is saved under its ref
  auto.register(mine.map((r) => { if (r.kind === 'show') return r; const w = { ...r, async plan(i, ctx) { const p = await r.plan(i, ctx); if (p) p.data = { ...p.data, _ref: p.ref }; return p; },
    async apply(d, ctx) { const t = await r.apply(d, ctx); pending = d._ref; if (kv) await kv.set(key(r.id, pending), t === undefined ? null : JSON.parse(JSON.stringify(t))); return t; } }; byId.set(r.id, w); return w; }));
  const A = { auto, ORDER };
  const ctx = () => ({ today: today(), date: today(), a: adapter, can: () => true });
  A.list = async () => { const all = await auto.refresh(), by = new Map(all.map((r) => [r.id, r])); return ORDER.map((id) => by.get(id)).filter(Boolean).map((r) => ({ ...r, title: TITLES[r.id] || r.title, ready: r.id !== 'G-BUSY' || !!(ports.busyDay && ports.quickMeal) })); };
  A.setMode = async (id, mode) => auto.setMode(id, mode);
  A.load = async () => {
    await auto.state.load(); await carryModes(A, g);                                 // first: the sync below writes the mode as this engine's own
    const l = await A.list(), stock = l.find((r) => r.id === 'G-STOCK'); if (stock) await auto.setMode('G-STOCK', stock.mode);   // puts the engine's restock hook in step with the saved mode
    await auto.checkNow();                                                                                                                     // the time rules run on load
    return A;
  };
  A.proposals = async () => { const seen = new Set(); return (await auto.proposals()).filter((p) => ORDER.includes(p.ruleId) && !seen.has(p.ruleId + p.text) && seen.add(p.ruleId + p.text)); };
  A.accept = (id) => auto.accept(id);
  A.dismiss = (id) => auto.dismiss(id);
  A.recent = async (limit = 8) => (await auto.recent()).filter((r) => ORDER.includes(r.ruleId) && r.status === 'done').slice(0, limit);
  A.undo = async (runId) => {
    const run = (await auto.recent()).find((r) => r.runId === runId); if (!run || run.undone) return { error: 'Nothing to undo' };
    const r = await auto.undo(runId); if (r.ok) return { msg: 'Undone' };
    const rule = byId.get(run.ruleId), tok = kv ? await kv.get(key(run.ruleId, run.ref || '')) : undefined;
    if (r.error !== 'expired' || !rule || tok === undefined || tok === null) return { error: 'This one can’t be undone here any more' };
    try { await rule.undo(tok, ctx()); } catch { return { error: 'It was changed since, so it was not undone' }; }
    await auto.state.markUndone(run.key); await auto.state.setRuns((await auto.state.runs()).map((x) => (x.runId === runId ? { ...x, undone: true } : x)));
    if (bus) bus.emit('automation.undone', { runId });
    return { msg: 'Undone' };
  };
  return A;
}

// The shape the Settings sheet and Finish trip read (engines/grocery/automations.js), answered by the shell engine, so every screen agrees and nothing is
// proposed twice. Give it to model.useAutomations(). `old` (optional, the local engine) only keeps the modes of rules the shell engine does not have here.
export const OLD_ID = { 'G-STOCK': 'AUT-035', 'G-USEBY': 'AUT-040' };
const NEW_ID = Object.fromEntries(Object.entries(OLD_ID).map(([a, b]) => [b, a]));
export function asGroceryAutomations(A, old = null) {
  const cache = { modes: {}, locked: {}, proposals: [], log: [] }, oldId = (id) => OLD_ID[id] || id;
  const sync = async () => {
    const list = await A.list();
    cache.modes = Object.fromEntries(list.map((r) => [oldId(r.id), r.mode])); cache.locked = Object.fromEntries(list.filter((r) => r.locked).map((r) => [oldId(r.id), r.locked]));
    cache.proposals = (await A.proposals()).map((p) => ({ id: p.id, rule: oldId(p.ruleId), ref: p.id, summary: p.text, accept: async () => { const r = await A.accept(p.id); await sync(); return { status: r.status, entry: r.runId ? { id: r.runId, undo: () => A.undo(r.runId) } : null }; }, dismiss: () => A.dismiss(p.id).then(sync) }));
    cache.log = (await A.recent()).map((r) => ({ id: r.runId, rule: oldId(r.ruleId), ref: r.ref, summary: r.text, undone: !!r.undone, date: new Date(r.at).toLocaleDateString('en-CA') }));
  };
  return { live: true, load: sync, modes: () => ({ ...(old ? old.modes() : {}), ...cache.modes }), locked: () => ({ ...cache.locked }),
    setMode: async (id, m) => { const rid = NEW_ID[id] || id, r = rid in Object.fromEntries((await A.list()).map((x) => [x.id, 1])) || !old ? await A.setMode(rid, m) : await old.setMode(id, m); await sync(); return r; },
    get proposals() { return cache.proposals; }, get log() { return cache.log; }, undo: async (id) => { await A.undo(id); await sync(); } };
}
// Modes the person had chosen on the old Settings screen are copied once into the shell engine (its own choice wins; the old record is left as it is).
export async function carryModes(A, grocery) {
  const rec = await grocery.store.get({ kind: 'automations', id: 'grocery' }).catch(() => null), saved = (rec && rec.modes) || {};
  await A.auto.state.load();
  for (const r of await A.list()) { const m = saved[OLD_ID[r.id] || r.id]; if (m && !A.auto.state.modeOf(r.id) && r.modes.includes(m)) await A.setMode(r.id, m); }
}
