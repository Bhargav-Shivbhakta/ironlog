// Grocery 10 cycles: anyone makes their own ("Every 2 weeks at Bulk Club"), replacing the fixed 1 to 12 week plan.
// cycle = {id, name, every, unit: 'week'|'month', start: first due day, store: ''|name, items: [{p, q}], on}
// The old settings (cycle: {1:[{p,q}]}, everyWeek: [{p,q}], cycleLength) are read as cycles by cyclesFromSettings: a copy, the old fields stay.
import { addDays, daysBetween, parseKey } from '../time/civil.js';
import { weekStart } from './cycle.js';

export function cyclesFromSettings(s = {}) {
  if (Array.isArray(s.cycles)) return s.cycles;
  const start = s.startDate, n = Math.round(+s.cycleLength), len = n >= 1 && n <= 12 ? n : 8, out = [];
  const items = (list) => (list || []).map((x) => ({ p: x.p, q: x.q }));
  for (let k = 1; k <= len; k++) { const it = items((s.cycle || {})[k]); if (it.length) out.push({ id: 'week-' + k, name: len === 1 ? 'Weekly plan' : 'Week ' + k + ' of ' + len, every: len, unit: 'week', start: start ? weekStart(start, k) : null, store: '', items: it, on: true }); }
  const every = items(s.everyWeek);                                             // after the week cycles: the line order of the old plan
  if (every.length) out.push({ id: 'every-week', name: 'Every week', every: 1, unit: 'week', start: start || null, store: '', items: every, on: true });
  return out;
}

const pad = (n) => String(n).padStart(2, '0');
function addMonths(key, n) { const { y, m, d } = parseKey(key), t = m - 1 + n, yy = y + Math.floor(t / 12), mm = ((t % 12) + 12) % 12, last = new Date(Date.UTC(yy, mm + 1, 0)).getUTCDate(); return yy + '-' + pad(mm + 1) + '-' + pad(Math.min(d, last)); }
// the days this cycle is due, from..to inclusive
export function dueDates(c, from, to) {
  const out = []; if (!c || c.on === false || !c.start || to < c.start) return out; const every = Math.max(1, Math.round(+c.every) || 1);
  if (c.unit === 'month') { for (let k = 0; k < 600; k++) { const d = addMonths(c.start, k * every); if (d > to) break; if (d >= from) out.push(d); } return out; }
  const step = 7 * every; let k = Math.max(0, Math.ceil(daysBetween(c.start, from) / step));
  for (let d = addDays(c.start, k * step); d <= to; d = addDays(d, step)) out.push(d);
  return out;
}
export const nextDue = (c, today) => dueDates({ ...c, on: true }, today, addDays(today, 800))[0] || null;

// the lines a week gets from the cycles. Same ids and order as the old week plan for converted data.
export function weekFromCycles(w, cycles, startDate, products) {
  const from = weekStart(startDate, w), to = addDays(from, 6), byId = new Map(products.map((p) => [p.id, p])), out = [];
  let i = 0;
  for (const c of cycles) { if (!dueDates(c, from, to).length) continue;
    for (const x of c.items || []) { const p = byId.get(x.p); if (!p) continue; out.push({ id: 'line-' + w + '-' + x.p + '-' + i++, week: w, productId: x.p, plannedQty: x.q, purchasedQty: 0, unitPrice: p.price || 0, actualPrice: null, carriedQty: 0, dismissedQty: 0, source: 'schedule', cycle: c.id, ...(c.store ? { atStore: c.store } : {}) }); } }
  return out;
}
