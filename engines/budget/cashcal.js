// Cash-flow calendar (rating 2026-12-25, like Monarch's): a month grid of bills, pay, repeats and debt payments, with the balance projected to the
// end of each day: today's balance in the accounts, then each event in and out (computeForecast's numbers, day by day). Months ahead too.
import { upcomingEvents, scoped } from './month.js';
import { addDays, weekStartOf } from '../time/civil.js';

const r2 = (v) => Math.round(v * 100) / 100;
// key 'YYYY-MM' -> {key, pad, cells: [{date, n, events, in, out, balance, low, past}], start, end, lowest}
export function cashMonth(book, key, today, { weekStart = 'mon', catName } = {}) {
  const first = key + '-01', last = addDays(addDays(first.slice(0, 8) + '28', 4).slice(0, 8) + '01', -1);
  const from = today > first ? today : first, ev = from <= last ? upcomingEvents(book, today, last, today, catName) : [];
  const by = new Map(); for (const e of ev) (by.get(e.date) || by.set(e.date, []).get(e.date)).push(e);
  let bal = scoped(book, 'accounts').reduce((s, a) => s + (Number(a.balance) || 0), 0), lowest = null; const cells = [];
  // days between today and this month (when it is a later month) move the balance too
  for (const e of ev) if (e.date < first) bal += e.kind === 'in' ? e.amount : -e.amount;
  for (let d = first; d <= last; d = addDays(d, 1)) {
    const es = (by.get(d) || []).filter((e) => d >= today), inn = es.filter((e) => e.kind === 'in').reduce((s, e) => s + e.amount, 0), out = es.filter((e) => e.kind === 'out').reduce((s, e) => s + e.amount, 0), past = d < today;
    if (!past) { bal += inn - out; if (!lowest || bal < lowest.balance) lowest = { date: d, balance: r2(bal) }; }
    cells.push({ date: d, n: +d.slice(8), events: es, in: r2(inn), out: r2(out), balance: past ? null : r2(bal), low: !past && bal < 0, past });
  }
  return { key, pad: Math.round((Date.parse(first) - Date.parse(weekStartOf(first, weekStart))) / 864e5), cells, end: cells[cells.length - 1].balance, lowest };
}
export const monthKeys = (today, n = 4) => Array.from({ length: n }, (_, i) => { const t = +today.slice(0, 4) * 12 + (+today.slice(5, 7) - 1) + i; return Math.floor(t / 12) + '-' + String((t % 12) + 1).padStart(2, '0'); });
