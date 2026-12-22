// The Grocery automations (17-automations-2.md): each has a mode (Do it / Ask me / Off) and one Undo. Nothing is silent: every run leaves a line in `log`.
//  AUT-031 low stock -> list (Ask)        AUT-032 low stock -> one "Restock" task (Do)        AUT-033 meal plan -> list (Ask)
//  AUT-035 bought -> stock (Do)           AUT-036 trip -> Budget spending (Do)               AUT-037 Skin product low -> list (Ask)
//  AUT-012 trip eve -> task of what is left (Do)   AUT-020 trip block in Schedule (Show)   AUT-040 use-by alert (Do)
// Your own choice wins (AU-5): an undone run is not repeated for the same item that day.
export const RULES = {
  'AUT-031': { name: 'Low stock goes on the list', kind: 'ask', mode: 'ask' }, 'AUT-032': { name: 'Low stock makes a Restock task', kind: 'do', mode: 'do' },
  'AUT-033': { name: 'Your meal plan builds the list', kind: 'ask', mode: 'ask' }, 'AUT-035': { name: 'Bought items go into stock', kind: 'do', mode: 'do' },
  'AUT-036': { name: 'A finished trip is logged in Budget', kind: 'do', mode: 'do' }, 'AUT-037': { name: 'Skin product low goes on the list', kind: 'ask', mode: 'ask' },
  'AUT-012': { name: 'The evening before: a task of what is left', kind: 'do', mode: 'do' }, 'AUT-020': { name: 'Show the trip in Schedule', kind: 'show', mode: 'on' }, 'AUT-040': { name: 'Use-by alert', kind: 'do', mode: 'do' },
};
export const MODES = { do: 'Do it', ask: 'Ask me', off: 'Off', on: 'On' };
const modesFor = (kind) => (kind === 'show' ? ['on', 'off'] : ['do', 'ask', 'off']);

// deps: {grocery, bus, store (for the saved modes), today, io: {budget: {addExpense({amount, category, date, note, ref}) -> id, removeExpense(id)}, tasks: {add({title, items, tag, due}) -> id, remove(id)}, reminders: {schedule({at, text, ref}) -> id, cancel(id)}}}
export function createAutomations({ grocery: g, bus, store, today, io = {}, newUser = false }) {
  let modes = Object.fromEntries(Object.entries(RULES).map(([k, v]) => [k, v.mode])), undone = {}, started = false;
  if (newUser) { modes['AUT-036'] = 'ask'; modes['AUT-032'] = 'off'; }                // Q-3 and Q-4: money asks first for new users; one place to look
  const proposals = [], log = []; let seq = 0;
  const A = { RULES, proposals, log, modes: () => ({ ...modes }) };
  A.load = async () => { const r = store && (await store.get({ kind: 'automations', id: 'grocery' })); if (r && r.modes) { modes = { ...modes, ...r.modes }; if (r.modes['AUT-035']) g.hooks.restock = () => modes['AUT-035'] !== 'off'; } return A.modes(); };
  A.setMode = async (id, mode) => { if (!RULES[id] || !modesFor(RULES[id].kind).includes(mode)) return { error: 'Not a choice for this one' }; modes[id] = mode; if (id === 'AUT-035') g.hooks.restock = () => modes[id] !== 'off'; if (store) await store.create('automations', { modes }, { id: 'grocery' }); return { mode }; };
  const key = (rule, ref) => rule + '|' + ref + '|' + today();
  // run a rule: Off does nothing, Ask keeps a proposal ready, Do does it and logs it with its Undo
  async function fire(rule, ref, summary, apply) {
    const mode = modes[rule]; if (mode === 'off') return { status: 'off' }; if (undone[key(rule, ref)]) return { status: 'skipped' };
    if (mode === 'ask') { if (proposals.some((p) => p.rule === rule && p.ref === ref)) return { status: 'proposed' }; const p = { id: 'p' + ++seq, rule, ref, summary, accept: async () => { proposals.splice(proposals.indexOf(p), 1); return run(rule, ref, summary, apply); }, dismiss: () => { proposals.splice(proposals.indexOf(p), 1); undone[key(rule, ref)] = true; } }; proposals.push(p); return { status: 'proposed', proposal: p }; }
    return run(rule, ref, summary, apply);
  }
  async function run(rule, ref, summary, apply) {
    const r = await apply(), entry = { id: 'a' + ++seq, rule, ref, summary, date: today(), undone: false, undo: async () => { entry.undone = true; undone[key(rule, ref)] = true; if (r && r.undo) await r.undo(); } };
    log.unshift(entry); return { status: 'done', entry };
  }
  A.undo = async (id) => { const e = log.find((x) => x.id === id); if (!e || e.undone) return null; await e.undo(); return e.summary; };
  const names = (list) => list.map((p) => p.name).join(', ');
  // ---- the rules ----
  A.onLowStock = async (productId) => {                                                  // AUT-031, AUT-032
    const low = (await g.lowStock()).filter((p) => !productId || true); if (!low.length) return [];
    const out = [await fire('AUT-031', 'low', 'Running low: ' + names(low), () => g.addLow())];
    if (io.tasks) out.push(await fire('AUT-032', 'restock', 'Restock task: ' + names(low), async () => { const id = await io.tasks.add({ title: 'Restock', items: low.map((p) => p.name), tag: 'from Pantry', due: today() }); return { undo: () => io.tasks.remove(id) }; }));
    return out;
  };
  A.onPlan = async (needs) => {                                                          // AUT-033
    const rows = await g.fromPlan(needs); if (!rows.length) return { status: 'none' };
    return fire('AUT-033', 'plan', 'From your meal plan: ' + rows.length + ' items', () => g.addPlan(rows));
  };
  A.onTripDone = async ({ week, actual }) => {                                          // AUT-036
    if (!io.budget || !(actual > 0)) return { status: 'none' };
    return fire('AUT-036', 'trip-' + week, 'Groceries $' + actual.toFixed(2) + ' logged in Budget', async () => { const id = await io.budget.addExpense({ amount: actual, category: 'Groceries', date: today(), note: 'Grocery trip', ref: 'shop-' + week }); return { undo: () => io.budget.removeExpense(id) }; });
  };
  A.onSkinLow = async (product) => {                                                      // AUT-037 (the product is the person's own: checked by Skin)
    const p = (await g.products()).find((x) => x.id === product.id || x.name === product.name); if (!p) return { status: 'none' };
    return fire('AUT-037', 'skin-' + p.id, p.name + ' low · Add to Grocery', () => g.addLow((x) => x.id === p.id));
  };
  A.tripEve = async () => {                                                               // AUT-012: the evening before the trip
    if (!io.tasks) return { status: 'none' }; const s = await g.settings(), w = s.activeWeek, left = (await g.remainder(w));
    if (!left.length) return { status: 'none' }; const products = await g.products(), by = {}; left.forEach((x) => { const st = (x.productId && (products.find((p) => p.id === x.productId) || {}).store) || x.store || 'Other'; (by[st] = by[st] || []).push(x.name || (products.find((p) => p.id === x.productId) || {}).name); });
    return fire('AUT-012', 'eve-' + w, 'Task: ' + left.length + ' items left, by store', async () => { const id = await io.tasks.add({ title: 'Grocery trip', items: Object.entries(by).map(([st, l]) => st + ': ' + l.join(', ')), tag: 'from Grocery', due: today() }); return { undo: () => io.tasks.remove(id) }; });
  };
  A.tripBlock = async () => { if (modes['AUT-020'] === 'off') return null; const s = await g.settings(), w = s.activeWeek; return { week: w, date: (await import('./cycle.js')).weekStart(s.startDate, w), left: (await g.remainder(w)).length }; };
  A.useByAlerts = async () => {                                                           // AUT-040: two days before
    const soon = await g.useFirst(2); if (!soon.length || !io.reminders) return { status: 'none' };
    return fire('AUT-040', 'useby', 'Use first: ' + soon.map((x) => x.product.name).join(', '), async () => { const ids = []; for (const x of soon) ids.push(await io.reminders.schedule({ at: today(), text: 'Use ' + x.product.name.toLowerCase() + ' first (estimate, check the pack)', ref: 'useby-' + x.product.id })); return { undo: async () => { for (const i of ids) await io.reminders.cancel(i); } }; });
  };
  A.start = () => { if (started || !bus) return A; started = true;
    bus.on('stock.low', (e) => { A.onLowStock(e.data.productId).catch(() => {}); }); bus.on('shop.weekCompleted', (e) => { A.onTripDone(e.data).catch(() => {}); }); return A; };
  return A;
}
