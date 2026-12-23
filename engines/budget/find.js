// Filters and search over every transaction (BUD-076, BUD-078): one pass to filter, sort only what is left, page 40 at a time, month headers.
// f = {q, scope:'all'|'personal'|'shared', cats:[categoryId], who:memberId, type:'expense'|'income', from, to, min, max, settled:'yes'|'no', review:bool}
import { catLookup, myShareOf } from './month.js';
const n = (v) => Number(v) || 0;
const keys = new WeakMap(), scopeOf = new WeakMap();
// the text a search looks in: note, category name, amount, date; made once per record
const keyOf = (t, name) => { let k = keys.get(t); if (!k) { k = ((t.note || '') + ' ' + name + ' ' + n(t.amount) + ' ' + (t.date || '')).toLowerCase(); keys.set(t, k); } return k; };
export const emptyFilter = () => ({ q: '', scope: 'all', cats: [], who: '', type: '', from: '', to: '', min: '', max: '', settled: '', review: false });
export const activeCount = (f) => ['q', 'who', 'type', 'from', 'to', 'min', 'max', 'settled'].filter((k) => String(f[k] || '').trim() !== '').length + (f.scope && f.scope !== 'all' ? 1 : 0) + (f.cats && f.cats.length ? 1 : 0) + (f.review ? 1 : 0);
export function search(book, f = {}, { limit = 40, offset = 0 } = {}) {
  const cl = catLookup(book), q = String(f.q || '').trim().toLowerCase(), words = q ? q.split(/\s+/) : [], cats = f.cats && f.cats.length ? new Set(f.cats) : null;
  const min = f.min === '' || f.min == null ? null : n(f.min), max = f.max === '' || f.max == null ? null : n(f.max), out = [];
  for (const sc of ['personal', 'shared']) {
    if (f.scope && f.scope !== 'all' && f.scope !== sc) continue;
    const list = (book[sc] && book[sc].transactions) || [], names = new Map();
    for (let i = 0; i < list.length; i++) {
      const t = list[i];
      if (cats && !cats.has(t.categoryId) && !(Array.isArray(t.parts) && t.parts.some((p) => cats.has(p.categoryId)))) continue;
      if (f.type && t.type !== f.type) continue;
      if (f.from && (t.date || '') < f.from) continue;
      if (f.to && (t.date || '') > f.to) continue;
      const a = n(t.amount); if ((min != null && a < min) || (max != null && a > max)) continue;
      if (f.who && t.who !== f.who) continue;
      if (f.settled === 'yes' && !(t.owedAmount > 0 && t.settled)) continue;
      if (f.settled === 'no' && !(t.owedAmount > 0 && !t.settled)) continue;
      if (f.review ? t.status !== 'review' : false) continue;
      if (words.length) { let nm = names.get(t.categoryId); if (nm === undefined) names.set(t.categoryId, (nm = cl.name(sc, t.categoryId))); const k = keyOf(t, nm); if (!words.every((w) => k.includes(w))) continue; }
      out.push(t); scopeOf.set(t, sc);
    }
  }
  out.sort((a, b) => { const x = a.date || '', y = b.date || ''; return x < y ? 1 : x > y ? -1 : n(b.createdAt) - n(a.createdAt); });
  const sum = out.reduce((s, t) => s + (t.type === 'income' ? n(t.amount) : -n(t.amount)), 0);
  return { rows: out.slice(offset, offset + limit).map((t) => Object.assign({ _scope: scopeOf.get(t) }, t)), total: out.length, more: offset + limit < out.length, net: Math.round(sum * 100) / 100 };
}
// month headers over a newest-first list: [{key, label, spent, income, rows}]
// `me`: a shared expense counts as your part only, the same "Spent" as the month sheet and the widget (without `me`, the whole amount)
export function groupByMonth(rows, locale = 'en-US', me = null) {
  const out = []; let cur = null;
  for (const t of rows) { const k = (t.date || '').slice(0, 7); if (!cur || cur.key !== k) { cur = { key: k, label: k ? new Date(Date.UTC(+k.slice(0, 4), +k.slice(5, 7) - 1, 1)).toLocaleDateString(locale, { month: 'long', year: 'numeric', timeZone: 'UTC' }) : 'No date', spent: 0, income: 0, rows: [] }; out.push(cur); } cur.rows.push(t); if (t.type === 'income') cur.income += n(t.amount); else cur.spent += me && t._scope === 'shared' ? myShareOf(t, me) : n(t.amount); }
  out.forEach((g) => { g.spent = Math.round(g.spent * 100) / 100; g.income = Math.round(g.income * 100) / 100; });
  return out;
}
