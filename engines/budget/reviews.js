// Monthly and yearly reviews (analytics-ten Home recap; U-10): plain advice first (a sentence a friend would say), the numbers behind "Why?",
// and comparison tables (.cmpt) that put this period beside the last one. Shared spending counts only your own part, as everywhere in Budget.
import { catLookup, myShareOf } from './month.js';
import { catParts } from './core.js';
import { spendKey as monthKey, ymAdd, pad2 } from './dates.js';          // the budget month (Month starts on)
const n = (v) => Number(v) || 0, r2 = (v) => Math.round(v * 100) / 100;
// one pass over everything: {'2026-11': {income, spent, cats: {'personal:id': amount}}}
export function aggregate(book, me) {
  const out = {};
  for (const sc of ['personal', 'shared']) for (const t of (book[sc] && book[sc].transactions) || []) {
    if (t.status === 'review') continue; const k = monthKey(t.date); if (!k) continue; const m = out[k] || (out[k] = { income: 0, spent: 0, cats: {} });
    if (t.type === 'income') m.income += n(t.amount); else { const a = sc === 'shared' ? myShareOf(t, me) : n(t.amount), tot = n(t.amount); m.spent += a; for (const p of catParts(t)) { const c = sc + ':' + p.categoryId; m.cats[c] = (m.cats[c] || 0) + (tot ? a * n(p.amount) / tot : 0); } }
  }
  return out;
}
const monthName = (key, locale = 'en-US', year = false) => new Date(Date.UTC(+key.slice(0, 4), +key.slice(5, 7) - 1, 1)).toLocaleDateString(locale, year ? { month: 'long', year: 'numeric', timeZone: 'UTC' } : { month: 'long', timeZone: 'UTC' });
const prevKey = (key, k = -1) => { const [y, m] = ymAdd(+key.slice(0, 4), +key.slice(5, 7) - 1, k); return y + '-' + pad2(m + 1); };
function catRows(book, A, keys, prior, limit = 8) {
  const cl = catLookup(book), names = new Map(), pick = (o) => o || {}, agg = {}, add = (src, f) => { Object.entries(pick(src)).forEach(([c, v]) => { (agg[c] = agg[c] || { a: 0, b: 0 })[f] += v; }); };
  keys.forEach((k) => add(A[k] && A[k].cats, 'a')); prior.forEach((k) => add(A[k] && A[k].cats, 'b'));
  return Object.entries(agg).map(([c, v]) => { const i = c.indexOf(':'), id = c.slice(i + 1), sc = c.slice(0, i), nm = cl.name(sc, id); names.set(c, nm); return { id: c, name: nm, now: r2(v.a), before: r2(v.b), diff: r2(v.a - v.b) }; }).sort((x, y) => y.now - x.now).slice(0, limit);
}
// key = 'YYYY-MM' (default: last month). Returns {key, label, hasData, advice:[{id, text, why:[[label, value]]}], totals, cmpt:{head, rows}}
export function monthReview(book, today, me, key = prevKey(monthKey(today)), locale = 'en-US') {
  const A = aggregate(book, me), cur = A[key], prv = A[prevKey(key)];
  const out = { key, label: monthName(key, locale, true), hasData: !!(cur && (cur.spent || cur.income)), advice: [], totals: null, cmpt: null };
  if (!out.hasData) return out;
  const spent = r2(cur.spent), income = r2(cur.income), saved = r2(income - spent), before = prv ? r2(prv.spent) : null, rows = catRows(book, A, [key], prv ? [prevKey(key)] : []);
  out.totals = { income, spent, saved, before, diff: before == null ? null : r2(spent - before) };
  const adv = out.advice;
  if (before != null && before > 0) adv.push(spent <= before ? { id: 'less', text: 'You spent less than the month before. Keep it up.', why: [['This month', spent], ['Month before', before], ['Less by', r2(before - spent)]] } : { id: 'more', text: 'You spent more than the month before. See what grew.', why: [['This month', spent], ['Month before', before], ['More by', r2(spent - before)]] });
  const grew = rows.filter((r) => r.diff > 0 && r.before > 0).sort((a, b) => b.diff - a.diff)[0];
  if (grew && before != null && spent > before) adv.push({ id: 'grew', text: `${grew.name} grew the most. Try a small limit for it.`, why: [[grew.name + ' now', grew.now], [grew.name + ' before', grew.before], ['Up by', grew.diff]] });
  const over = [], cats = ['personal', 'shared'].flatMap((sc) => ((book[sc] && book[sc].categories) || []).filter((c) => n(c.budget) > 0).map((c) => ({ sc, c })));
  cats.forEach(({ sc, c }) => { const v = n(cur.cats[sc + ':' + c.id]); if (v > n(c.budget)) over.push([c.name, v, n(c.budget)]); });
  if (over.length) adv.push({ id: 'over', text: over.length === 1 ? `${over[0][0]} went over its budget. Raise it or trim it.` : `${over.length} categories went over budget. Check the biggest first.`, why: over.flatMap(([nm, v, b]) => [[nm + ' spent', v], [nm + ' budget', b]]) });
  if (income > 0) adv.push(saved > 0 ? { id: 'saved', text: 'You kept some money this month. Move it to a goal before it is spent.', why: [['Income', income], ['Spent', spent], ['Kept', saved]] } : { id: 'short', text: 'You spent all you earned. Pick one thing to trim next month.', why: [['Income', income], ['Spent', spent], ['Short by', r2(-saved)]] });
  if (!adv.length) adv.push({ id: 'ok', text: 'A quiet month. Nothing needs changing.', why: [['Spent', spent]] });
  out.advice = adv.slice(0, 3);
  out.cmpt = { head: ['', monthName(key, locale), prv ? monthName(prevKey(key), locale) : 'Before', 'Change'], rows: [{ name: 'Income', cells: [income, prv ? r2(prv.income) : null] }, { name: 'Spent', cells: [spent, before] }, { name: 'Kept', cells: [saved, prv ? r2(prv.income - prv.spent) : null] }, ...rows.map((r) => ({ name: r.name, cells: [r.now, prv ? r.before : null] }))].map((r) => ({ ...r, diff: r.cells[1] == null ? null : r2(r.cells[0] - r.cells[1]) })) };
  return out;
}
export function yearReview(book, today, me, year = +today.slice(0, 4) - (today.slice(5, 7) === '01' ? 1 : 0), locale = 'en-US') {
  const A = aggregate(book, me), keys = Array.from({ length: 12 }, (_, i) => year + '-' + pad2(i + 1)), pk = keys.map((k) => prevKey(k, -12));
  const rowsM = keys.map((k) => { const a = A[k]; return { key: k, name: monthName(k, locale), income: a ? r2(a.income) : 0, spent: a ? r2(a.spent) : 0, has: !!a }; }), have = rowsM.filter((r) => r.has);
  const out = { year, label: String(year), hasData: have.length > 0, advice: [], months: rowsM, totals: null, cmpt: null };
  if (!have.length) return out;
  const income = r2(have.reduce((s, r) => s + r.income, 0)), spent = r2(have.reduce((s, r) => s + r.spent, 0)), pYear = pk.filter((k) => A[k]), pSpent = r2(pYear.reduce((s, k) => s + A[k].spent, 0)), pIncome = r2(pYear.reduce((s, k) => s + A[k].income, 0));
  out.totals = { income, spent, saved: r2(income - spent), before: pYear.length ? pSpent : null };
  const hi = have.reduce((a, b) => (b.spent > a.spent ? b : a)), lo = have.reduce((a, b) => (b.spent < a.spent ? b : a)), cats = catRows(book, A, keys.filter((k) => A[k]), pYear.length ? pk.filter((k) => A[k]) : [], 6);
  const adv = out.advice;
  if (pYear.length) adv.push(spent <= pSpent ? { id: 'less', text: 'You spent less than the year before.', why: [['This year', spent], ['Year before', pSpent], ['Less by', r2(pSpent - spent)]] } : { id: 'more', text: 'You spent more than the year before.', why: [['This year', spent], ['Year before', pSpent], ['More by', r2(spent - pSpent)]] });
  if (have.length > 1) adv.push({ id: 'peak', text: `${hi.name} was your costliest month. Plan ahead for it next year.`, why: [[hi.name, hi.spent], [lo.name + ' (cheapest)', lo.spent]] });
  const top = cats[0]; if (top) adv.push({ id: 'top', text: `${top.name} took the biggest share. Is it worth it?`, why: [[top.name, top.now], ['Of everything spent', spent]] });
  out.advice = adv.slice(0, 3);
  out.cmpt = { head: ['', String(year), String(year - 1), 'Change'], rows: [{ name: 'Income', cells: [income, pYear.length ? pIncome : null] }, { name: 'Spent', cells: [spent, pYear.length ? pSpent : null] }, { name: 'Kept', cells: [r2(income - spent), pYear.length ? r2(pIncome - pSpent) : null] }, ...cats.map((r) => ({ name: r.name, cells: [r.now, pYear.length ? r.before : null] }))].map((r) => ({ ...r, diff: r.cells[1] == null ? null : r2(r.cells[0] - r.cells[1]) })) };
  return out;
}
