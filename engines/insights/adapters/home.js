// Budget, Chores, Grocery, Pledge adapters (docs/DATA-MODEL.md §3.3 shapes) -> inputs of B1-B4, C1-C3, K3, P1-P3, X6-X8, X10.
// Assumed field names where the model is loose are listed in the README ("Assumptions").
import { share } from '../../chores/fair.js';
import { sectionOf } from '../../grocery/aisle.js';
import { by, within, sum, num, addDays, weekStartOf, daysBetween } from './util.js';

const mkey = (d) => d.slice(0, 7);
const first = (k) => k + '-01', nextFirst = (k) => addDays(first(k), 31).slice(0, 7) + '-01';
const dim = (y, m) => { const k = y + '-' + String(m).padStart(2, '0'); return daysBetween(first(k), nextFirst(k)); };
const monthsBack = (k, n) => { let d = first(k); for (let i = 0; i < n; i++) d = first(addDays(d, -1).slice(0, 7)); return d.slice(0, 7); };
const spendIn = (txns, pred) => sum(txns.filter((t) => t.type !== 'income' && pred(t)).map((t) => num(t.amount) || 0));
// Budget's own field names: a category's monthly plan is `budget` (older shapes: `limit`, `monthlyLimit`); an income category is `kind: 'income'`;
// a bill has `dueDay` (monthly) or `nextDue`, and `lastLoggedMonth` once this month's is paid; goals are {name, target, saved, due, startDate}.
const limitOf = (c) => num(c.limit != null ? c.limit : c.monthlyLimit != null ? c.monthlyLimit : c.budget) || 0;
const isIncomeCat = (c) => c.type === 'income' || c.kind === 'income';

export function budgetInput(txns, cats, today) {
  const key = mkey(today), expenseCats = (cats || []).filter((c) => !c.deleted && !isIncomeCat(c) && limitOf(c) > 0);
  const mine = (txns || []).filter((t) => !t.deleted && mkey(t.date) === key && t.date <= today);
  return { limit: sum(expenseCats.map(limitOf)), spent: spendIn(mine, () => true), categories: expenseCats.map((c) => ({ name: c.name, limit: limitOf(c), spent: spendIn(mine, (t) => t.categoryId === c.id) })) };
}
const clampDay = (y, m, d) => Math.min(d, dim(y, m));
const ymd = (y, m, d) => y + '-' + String(m).padStart(2, '0') + '-' + String(clampDay(y, m, d)).padStart(2, '0');
// the next date of a repeating income {nextDate, frequency}: the saved date, or stepped forward from it until it is after today
function nextPay(i, today) {
  const f = String(i.frequency || '').toLowerCase(), start = i.nextDate || i.nextPay; if (!start) return null; if (start > today) return start;
  if (f === 'one-time') return null;
  let d = start; for (let g = 0; g < 400 && d <= today; g++) { if (f === 'weekly') d = addDays(d, 7); else if (f === 'biweekly') d = addDays(d, 14); else { const y = +d.slice(0, 4), m = +d.slice(5, 7), nm = m === 12 ? 1 : m + 1; d = ymd(m === 12 ? y + 1 : y, nm, +start.slice(8)); } }
  return d > today ? d : null;
}
// the date a bill is next due (unpaid): a monthly one on its `dueDay` this month unless this month is paid, then next month; others on `nextDue`
function billDue(b, today) {
  if (b.nextDue && (b.freq && b.freq !== 'monthly')) return b.nextDue;
  const day = num(b.dueDay), y = +today.slice(0, 4), m = +today.slice(5, 7);
  if (!day) return b.nextDue || null;
  const paid = b.lastLoggedMonth === mkey(today);
  if (!paid) return ymd(y, m, day);
  return m === 12 ? ymd(y + 1, 1, day) : ymd(y, m + 1, day);
}
// bills due between today and the next payday (income sources: nextDate, else the end of the month; overdue ones count as due now); free = money in the counted accounts minus those bills
// accounts: `include` (true/false) says whether an account counts; without it every account but a 'savings' one counts
export function billsInput(bills, incomes, accounts, today) {
  const pay = (incomes || []).filter((i) => !i.deleted).map((i) => nextPay(i, today)).filter((d) => d && d > today).sort()[0] || today.slice(0, 8) + String(dim(+today.slice(0, 4), +today.slice(5, 7))).padStart(2, '0');
  const live = (bills || []).filter((b) => !b.deleted), items = live.map((b) => ({ b, d: billDue(b, today) })).filter((x) => x.d && x.d <= pay).map((x) => ({ name: x.b.name, amount: num(x.b.amount) || 0, due: x.d < today ? today : x.d }));
  const have = sum((accounts || []).filter((a) => !a.deleted && (a.include != null ? a.include !== false : String(a.type).toLowerCase() !== 'savings')).map((a) => num(a.balance) || 0));
  return { items: live.length ? items : [], free: Math.round(have - sum(items.map((i) => i.amount))) };
}
// names: {categoryId: name}, so the card can name the category that grew (a record id is never shown); without it no category is named
export function monthInput(txns, today, names = {}) {
  const key = mkey(today), y = +today.slice(0, 4), m = +today.slice(5, 7), months = [];
  for (let i = 1; i <= 3; i++) months.push(monthsBack(key, i));
  const per = months.map((k) => ({ k, total: spendIn((txns || []).filter((t) => !t.deleted && mkey(t.date) === k), () => true) })).filter((x) => x.total > 0);
  const day = +today.slice(8), proj = (spendIn((txns || []).filter((t) => !t.deleted && mkey(t.date) === key && t.date <= today), () => true) / day) * dim(y, m);
  const usual = per.length ? sum(per.map((x) => x.total)) / per.length : 0;
  const catTotals = (k) => { const o = {}; for (const t of (txns || []).filter((t) => !t.deleted && mkey(t.date) === k && t.type !== 'income')) o[t.categoryId] = (o[t.categoryId] || 0) + (num(t.amount) || 0); return o; };
  const now = catTotals(key), past = months.map(catTotals), top = Object.keys(now).filter((id) => names[id]).map((id) => ({ id, change: now[id] / (day / dim(y, m)) - sum(past.map((p) => p[id] || 0)) / (past.length || 1) })).sort((a, b) => b.change - a.change)[0];
  return { months: per.length, thisMonth: Math.round(proj), usual: Math.round(usual), top: top && top.change > 0 ? { id: top.id, name: names[top.id], change: Math.round(top.change) } : null, names };
}
// saving: a goal {name, target, saved, startDate, due} (Budget's Goals), else an account of type 'savings' with {goal, monthly, startDate, balance}
export function savingInput(accounts, today, goals = []) {
  const g = (goals || []).find((x) => !x.deleted && num(x.target) > 0 && (num(x.saved) || 0) < num(x.target));
  if (g) {
    const start = g.startDate || today, total = Math.max(1, Math.round(daysBetween(start, g.due || addDays(start, 365)) / 30)), months = Math.max(0, Math.floor(daysBetween(start, today) / 30)), per = +g.target / total;
    return { saved: num(g.saved) || 0, goal: +g.target, perMonth: Math.round(per * 100) / 100, months, plannedByNow: Math.min(+g.target, Math.round(per * months * 100) / 100) };
  }
  const a = (accounts || []).find((x) => !x.deleted && x.type === 'savings' && num(x.goal) > 0); if (!a) return null;
  const months = Math.max(0, Math.floor(daysBetween(a.startDate || today, today) / 30));
  return { saved: num(a.balance) || 0, goal: +a.goal, perMonth: num(a.monthly) || 0, months, plannedByNow: (num(a.monthly) || 0) * months };
}
export const eatingOutInput = (txns, cats) => { const ids = new Set((cats || []).filter((c) => /eat|dining|restaurant|takeaway/i.test(c.name || '')).map((c) => c.id)); return (txns || []).filter((t) => !t.deleted && t.type !== 'income' && ids.has(t.categoryId)).map((t) => ({ date: t.date, value: num(t.amount) || 1 })); };
export const eatingOutSeries = (txns, cats) => eatingOutInput(txns, cats).map((x) => ({ key: x.date, value: x.value }));

// ---- Chores ---------------------------------------------------------------------------------------------------------------
const isDone = (h) => !h.kind || h.kind === 'done';
const doers = (h) => (Array.isArray(h.by) ? h.by : [h.by || h.createdBy]).filter(Boolean);
export function choresInput(chores, log, me, partner, today) {
  const hist = (log || []).filter((h) => !h.deleted && isDone(h)).map((h) => ({ choreId: h.choreId, date: h.date, by: doers(h), points: h.points })), cs = (chores || []).filter((c) => !c.deleted);
  if (!hist.length) return null;
  const s = share(hist, cs, [me, partner], today, 4), first = hist.reduce((m, h) => (h.date < m ? h.date : m), hist[0].date), weeks = Math.min(4, Math.floor(daysBetween(first, today) / 7));
  const row = (id) => s.rows.find((r) => r.id === id);
  return { weeks, split: { me: row(me).points, partner: row(partner).points } };
}
const expected = (c) => c.freq && c.freq.type && c.freq.type !== 'asNeeded';
export function slippingInput(chores, log, today, maxWeeks = 6) {
  const done = new Map(); for (const h of (log || []).filter((h) => !h.deleted && isDone(h))) (done.get(h.choreId) || done.set(h.choreId, new Set()).get(h.choreId)).add(weekStartOf(h.date, 'mon'));
  const all = (log || []).filter((h) => !h.deleted).map((h) => h.date).sort(), weeks = all.length ? Math.min(maxWeeks, Math.floor(daysBetween(all[0], today) / 7)) : 0;
  const items = (chores || []).filter((c) => !c.deleted && expected(c)).map((c) => { let n = 0; for (let i = 1; i <= maxWeeks; i++) { if ((done.get(c.id) || new Set()).has(addDays(weekStartOf(today, 'mon'), -7 * i))) break; n++; } return { name: c.name, lateWeeksInRow: Math.min(n, weeks) }; });
  return { weeks, items };
}
export function choreWeekInput(chores, log, today) {
  const wk = weekStartOf(today, 'mon'), cs = (chores || []).filter((c) => !c.deleted && expected(c)), doneIds = new Set((log || []).filter((h) => !h.deleted && isDone(h) && h.date >= wk && h.date <= today).map((h) => h.choreId));
  const all = (log || []).map((h) => h.date).sort(), weeks = all.length ? Math.floor(daysBetween(all[0], today) / 7) : 0;
  return { weeks, total: cs.length, done: cs.filter((c) => doneIds.has(c.id)).length, open: cs.filter((c) => !doneIds.has(c.id)).map((c) => c.name) };
}
export const choreEffortSeries = (chores, log) => { const by = Object.fromEntries((chores || []).map((c) => [c.id, c])), o = {}; for (const h of (log || []).filter((h) => !h.deleted && isDone(h))) o[h.date] = (o[h.date] || 0) + (typeof h.points === 'number' ? h.points : (by[h.choreId] && by[h.choreId].estimatedMinutes) || 15); return Object.keys(o).sort().map((d) => ({ key: d, value: o[d] })); };

// ---- Grocery --------------------------------------------------------------------------------------------------------------
const SNACK = /snack|chips|crisps|biscuit|cookie|candy|sweet|chocolate/i;
export function groceryInput(lines, products, today, weeks = 8) {
  const p = Object.fromEntries((products || []).map((x) => [x.id, x])), from = addDays(today, -weeks * 7), cats = {}, dates = [];
  for (const l of (lines || []).filter((l) => !l.deleted && l.purchasedQty > 0)) {
    const d = (l.boughtAt || '').slice(0, 10); if (d && (d < from || d > today)) continue;
    const pr = p[l.productId], sec = pr ? pr.section || sectionOf(pr.category) : 'Pantry'; cats[sec] = (cats[sec] || 0) + (num(l.actualPrice != null ? l.actualPrice : l.unitPrice) || 0) * l.purchasedQty; if (d) dates.push(d);
  }
  dates.sort(); return { weeks: dates.length ? Math.min(weeks, Math.floor(daysBetween(dates[0], today) / 7)) : 0, cats: Object.keys(cats).map((name) => ({ name, spent: Math.round(cats[name]) })) };
}
export const snackSeries = (lines, products) => { const p = Object.fromEntries((products || []).map((x) => [x.id, x])); return (lines || []).filter((l) => !l.deleted && l.purchasedQty > 0 && l.boughtAt && SNACK.test((p[l.productId] && (p[l.productId].category + ' ' + p[l.productId].name)) || l.name || '')).map((l) => ({ key: l.boughtAt.slice(0, 10), value: 1 })); };

// ---- Pledge ---------------------------------------------------------------------------------------------------------------
// pledges[].log = {date: 1|0}; the first active pledge is used (several pledges: the one with most check-ins)
export function pledgeInput(pledges, today) {
  const p = (pledges || []).filter((x) => !x.deleted && x.log).sort((a, b) => Object.keys(b.log).length - Object.keys(a.log).length)[0]; if (!p) return null;
  const dates = Object.keys(p.log).filter((d) => d <= today).sort(), days = dates.filter((d) => d >= addDays(today, -27)).map((d) => ({ date: d, kept: !!p.log[d] }));
  const byWeekday = Array.from({ length: 7 }, (_, wd) => ({ wd, kept: 0, total: 0 }));
  for (const d of dates.filter((d) => d >= addDays(today, -55))) { const wd = ((daysBetween('1970-01-04', d) % 7) + 7) % 7; byWeekday[wd].total++; if (p.log[d]) byWeekday[wd].kept++; }
  const rate = (from, to) => { const r = dates.filter((d) => d >= from && d <= to); return r.length ? r.filter((d) => p.log[d]).length / r.length : null; };
  const weeks = dates.length ? Math.floor(daysBetween(dates[0], today) / 7) : 0;
  return { days, byWeekday, now: rate(addDays(today, -27), today), before: rate(addDays(today, -83), addDays(today, -56)), weeks };
}
export const pledgeSeries = (pledges) => { const o = {}; for (const p of (pledges || []).filter((x) => !x.deleted && x.log)) for (const [d, v] of Object.entries(p.log)) o[d] = (o[d] || 0) + (v ? 1 : 0); return Object.keys(o).sort().map((d) => ({ key: d, value: o[d] })); };
export { by, within };
