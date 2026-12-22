// The one-time import of the old Grocery data (DUP-7, DUP-8): `modernState` (whole app in one document) and `inventory` (a copy of its pantry)
// become one record per product, per pantry item, per week and per line. The old `inventory` copy is only used for products modernState lacks.
// Diet's own counters (purchases / pantry / pantryUsage) are Diet's to drop; Diet's foods keep `groceryProductId`.
import { withDetail } from './catalogue.js';
import { cyclesFromSettings } from './cycles.js';

const j = (v) => JSON.parse(JSON.stringify(v));
// modern: the parsed modernState. inventoryDoc: the parsed `inventory` copy (or null). cfg: {schedule, everyWeek, defaults, macros} (the cycle lived in code, not in the data).
export function fromLegacy(modern, inventoryDoc, cfg = {}) {
  const m = j(modern || {}), products = (m.products || []).map((p) => ({ allergens: [], mayContain: [], allergenSource: null, ...withDetail(p, cfg.defaults, cfg.macros) }));
  const pantry = {}, conflicts = [];
  for (const [pid, inv] of Object.entries(m.inventory || {})) pantry[pid] = inv;
  for (const [pid, inv] of Object.entries(inventoryDoc || {})) {
    if (!pantry[pid]) pantry[pid] = inv; else if (JSON.stringify(pantry[pid]) !== JSON.stringify(inv)) conflicts.push(pid);   // modernState wins
  }
  const bought = new Map((m.purchaseLog || []).map((l) => [l.key, l.date]));
  const weeks = [], lines = [];
  for (const [w, wk] of Object.entries(m.weeks || {})) {
    const rec = (m.history || []).find((h) => h.week === +w);
    weeks.push({ id: String(w), week: +w, completed: !!wk.completed, ...(rec ? { record: { date: rec.date, planned: rec.planned, actual: rec.actual, lines: rec.lines, moved: rec.moved || [] } } : {}) });
    for (const x of wk.items || []) { const d = bought.get(w + ':' + x.id); lines.push({ ...x, week: +w, ...(d ? { boughtAt: d } : {}) }); }
  }
  const moves = (m.stockLog || []).map((e, i) => ({ id: 'legacy-' + i + '_' + e.pid, productId: e.pid, delta: -Math.abs(e.delta), reason: 'manual', sourceKind: 'legacy', sourceId: String(i), date: e.date }));
  const settings = { startDate: m.startDate, activeWeek: m.activeWeek || 1, weeklyBudget: m.budget || 150, catalogVersion: 4, cycle: cfg.schedule || {}, everyWeek: cfg.everyWeek || [] };
  if (settings.startDate) settings.cycles = cyclesFromSettings(settings);                       // Grocery 10: the old plan as cycles, a copy beside the old fields
  return { products, pantry, weeks, lines, moves, settings, conflicts, counts: { products: products.length, pantry: Object.keys(pantry).length, weeks: weeks.length, lines: lines.length, moves: moves.length } };
}
// the records to write: [{kind, id, data}]
export function toRecords(imp) {
  const out = [];
  for (const p of imp.products) { const { id, ...d } = p; out.push({ kind: 'products', id, data: d }); }
  for (const [pid, inv] of Object.entries(imp.pantry)) out.push({ kind: 'pantry', id: pid, data: { ...inv, productId: pid } });
  for (const w of imp.weeks) { const { id, ...d } = w; out.push({ kind: 'shopWeeks', id, data: d }); }
  for (const l of imp.lines) { const { id, ...d } = l; out.push({ kind: 'shopLines', id, data: d }); }
  for (const mv of imp.moves) { const { id, ...d } = mv; out.push({ kind: 'pantryMoves', id, data: d }); }
  out.push({ kind: 'settings', id: 'grocery', data: imp.settings });
  return out;
}
