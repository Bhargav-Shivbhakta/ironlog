// The Budget widget's data and actions. Reads: one engine.derived() call. Writes: through the engine; every write returns {msg, undo}.
// Plain data, no DOM. The widget shows a write's msg in a toast with Undo.
import { dayLabel, money } from './html.js';
import { CATEGORY_COLORS } from '../../engines/budget/core.js';
import { catLookup } from '../../engines/budget/month.js';
import { sharedBalance } from '../../engines/budget/shared.js';
import { addDays } from '../../engines/time/civil.js';

export const parseAmt = (v) => { v = parseFloat(String(v || '').replace(/[^0-9.]/g, '')); return isFinite(v) && v > 0 ? Math.round(v * 100) / 100 : 0; };

export function createModel({ engine, partnerName = 'Sam', sym = '$' }) {
  const me = engine.me, today = () => engine.today();
  const m = { state: { panel: 'add', filter: 'All', q: { cat: '', who: 'mine', amt: '' }, v: null }, engine, partnerName, sym, me, today };
  const fm = (v, o) => money(v, o, sym);
  m.fm = fm;
  function rowOf(t, cl) {
    const sh = t._scope === 'shared', inc = t.type === 'income', paid = t.who === me ? 'You' : partnerName, cat = cl.name(t._scope, t.categoryId) || 'Other', d = dayLabel(t.date, today());
    const sub = inc ? `Income · ${d}${t.recurId ? ' · repeats' : ''}` : `${cat} · ${d} · ${sh ? (t.settled ? 'shared, settled' : paid === 'You' ? 'shared, you paid' : `shared, ${partnerName} paid`) : 'mine'}`;
    return { id: t.id, scope: t._scope, n: t.note || cat, cat, amt: Number(t.amount) || 0, inc, shared: sh, paid, settled: !!t.settled, sub, raw: t };
  }
  async function load() {
    const d = await engine.derived({ filter: m.state.filter, limit: 8 }), b = d.book, cl = catLookup(b);
    const sh = b.shared.transactions, unsettled = sh.filter((t) => t.type === 'expense' && t.who && t.owedAmount > 0 && !t.settled);
    const bal = sharedBalance(sh, me), names = [];
    [...b.personal.categories, ...b.shared.categories].forEach((c) => { if (!names.includes(c.name)) names.push(c.name); });
    const txAll = b.personal.transactions.concat(b.shared.transactions);
    m.state.v = { ...d, cl, rows: d.recent.map((t) => rowOf(t, cl)),
      owe: { bal, unsettled: unsettled.map((t) => rowOf({ ...t, _scope: 'shared' }, cl)), text: bal > 0 ? `${partnerName} owes you ${fm(bal)}` : bal < 0 ? `You owe ${partnerName} ${fm(-bal)}` : `All settled with ${partnerName}` },
      catNames: names, reviewCount: txAll.filter((t) => t.status === 'review').length };
    if (!names.includes(m.state.q.cat)) m.state.q.cat = names[0] || '';
    return m.state.v;
  }
  // a category by name for a scope: the one that exists, else a new one
  async function catId(scope, name) {
    const b = await engine.book(), f = b[scope].categories.find((c) => c.name === name); if (f) return f.id;
    const r = await engine.put('categories', scope, { name, budget: 0, color: CATEGORY_COLORS[b[scope].categories.length % CATEGORY_COLORS.length] }); return r.id;
  }
  const res = (r, msg) => (r && r.ok === false ? { msg: r.error || 'Could not save', noUndo: true, error: true } : { msg: msg || r.msg, undo: r.undo });
  const dateOf = (d) => (d.date === 'Today' ? today() : d.date === 'Yesterday' ? addDays(today(), -1) : d.dateOther || today());
  m.newDraft = () => { const q = m.state.q; return { id: '', scope: 'personal', amt: q.amt || '', n: '', cat: q.cat, inc: false, shared: q.who !== 'mine', paid: q.who === 'sam' ? partnerName : 'You', split: 'half', share: '', date: 'Today', dateOther: '', rep: 'Never' }; };
  m.draftFor = (row) => { const t = row.raw, my = Number(t.amount) - (t.owedAmount != null ? Number(t.owedAmount) : Number(t.amount) / 2);
    return { id: t.id, scope: row.scope, amt: String(row.amt), n: row.n === row.cat ? '' : row.n, cat: row.cat, inc: row.inc, shared: row.shared, paid: row.paid, split: t.splitMethod === 'exact' ? 'exact' : 'half',
      share: row.shared ? String(Math.round((t.who === me ? my : Number(t.owedAmount)) * 100) / 100) : '', date: t.date === today() ? 'Today' : t.date === addDays(today(), -1) ? 'Yesterday' : 'Other', dateOther: t.date, rep: 'Never' }; };
  m.act = {
    async quick() {
      const q = m.state.q, v = parseAmt(q.amt); if (!v) return { msg: 'Type an amount first, then Add', noUndo: true, focus: '#q-amt' };
      const scope = q.who === 'mine' ? 'personal' : 'shared', who = q.who === 'sam' ? 'partner' : me;
      const r = await engine.addTxn({ amount: v, scope, type: 'expense', categoryId: await catId(scope, q.cat), who: scope === 'shared' ? (who === 'partner' ? engine.partner : me) : null, note: q.cat });
      q.amt = ''; return res(r, `${fm(v)} added to ${q.cat}${scope === 'shared' ? (q.who === 'sam' ? ` · ${partnerName} paid` : ' · shared') : ''}`);
    },
    async saveDraft(d) {
      const v = parseAmt(d.amt); if (!v) return { error: 'Enter an amount' };
      const shared = !d.inc && d.shared, scope = shared ? 'shared' : 'personal', payer = d.paid === 'You' ? me : engine.partner; let owed = '';
      if (shared && d.split === 'exact') { const sh = parseAmt(d.share); if (!sh || sh > v) return { error: `Your share must be between ${sym}0 and ${fm(v)}` }; owed = Math.round((payer === me ? v - sh : sh) * 100) / 100; }
      const f = { amount: v, scope, type: d.inc ? 'income' : 'expense', categoryId: d.inc ? 'inc-other' : await catId(scope, d.cat), who: shared ? payer : null, note: d.n || (d.inc ? 'Income' : d.cat), split: d.split, owed, date: dateOf(d), repeat: d.id ? 'none' : ({ Weekly: 'weekly', Monthly: 'monthly' }[d.rep] || 'none') };
      const r = d.id ? await engine.editTxn(d.scope, d.id, f) : await engine.addTxn(f); if (r.ok === false) return { error: r.error };
      m.state.q.amt = ''; return { ok: true, ...res(r, d.id ? `Saved ${f.note}` : `${fm(v)}${d.inc ? ' income added' : ` added to ${d.cat}`}${f.repeat !== 'none' ? ` · repeats ${f.repeat}` : ''}`) };
    },
    async del(scope, id) { return res(await engine.deleteTxn(scope, id), 'Deleted'); },
    async again(scope, id) { return res(await engine.againTxn(scope, id), 'Added again for today'); },
    async bill(scope, id, unpay) { const r = unpay ? await engine.unpayBill(scope, id) : await engine.payBill(scope, id); return r.ok === false ? res(r) : res(r, unpay ? r.msg : `${r.name} paid · ${fm(r.amount)}`); },
    async settle() { const r = await engine.settleUp(); return r.ok ? res(r, `Settled up with ${partnerName} · ${fm(Math.abs(m.state.v.owe.bal))}`) : { msg: 'Nothing to settle', noUndo: true }; },
    async settle1(id) { const r = await engine.settleUp([id]); return r.ok ? res(r, 'Settled') : { msg: 'Nothing to settle', noUndo: true }; },
  };
  m.catId = catId; m.load = load;
  return m;
}
