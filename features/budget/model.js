// The Budget widget's data and actions. Reads: one engine.derived() call. Writes: through the engine; every write returns {msg, undo}.
// People: every member of the household (core/identity household().members), never one fixed partner. Plain data, no DOM.
import { dayLabel, money } from './html.js';
import { currencyInfo, fmtMoney } from '../../engines/budget/core.js';
import { CATEGORY_COLORS } from '../../engines/budget/core.js';
import { catLookup } from '../../engines/budget/month.js';
import { sharedBalance, memberBalances, equalShares } from '../../engines/budget/shared.js';
import { splitMinor, toMinor, fromMinor } from '../../engines/budget/split.js';
import { addDays } from '../../engines/time/civil.js';

// the Repeat choices on the form (the engine has always known these four; the form now offers them all, with an end date)
export const REPEATS = { Weekly: 'weekly', 'Every 2 weeks': 'biweekly', Monthly: 'monthly', 'Every year': 'yearly' };
export const parseAmt = (v) => { v = parseFloat(String(v || '').replace(/[^0-9.]/g, '')); return isFinite(v) && v > 0 ? Math.round(v * 100) / 100 : 0; };

// members: () => [{uid, displayName}] (identity.household().members). Others are everyone but me.
export function createModel({ engine, members = null }) {
  const me = engine.me, today = () => engine.today();
  const m = { state: { panel: 'add', filter: 'All', q: { cat: '', who: 'mine', amt: '' }, v: null }, engine, me, today };
  Object.defineProperty(m, 'sym', { get: () => currencyInfo().sym, enumerable: true });          // the household currency's symbol, read when it is drawn
  const fm = (v, o) => money(v, o); m.fm = fm;
  m.people = () => { const l = (typeof members === 'function' ? members() : members) || []; const ids = engine.members(); return ids.map((id) => { const x = l.find((y) => y.uid === id); return { uid: id, name: id === me ? 'You' : ((x && x.displayName) || 'Member'), me: id === me }; }); };
  m.others = () => m.people().filter((p) => !p.me);
  m.nameOf = (uid) => (m.people().find((p) => p.uid === uid) || { name: 'Member' }).name;
  const lead = () => (m.others().length === 1 ? m.others()[0].name : 'Others');
  function rowOf(t, cl) {
    const sh = t._scope === 'shared', inc = t.type === 'income', payer = t.who === me ? 'You' : m.nameOf(t.who), cat = cl.name(t._scope, t.categoryId) || 'Other', d = dayLabel(t.date, today());
    const sub = inc ? `Income · ${d}${t.recurId ? ' · repeats' : ''}` : `${cat} · ${d} · ${sh ? (t.settled ? 'shared, settled' : t.who === me ? 'shared, you paid' : `shared, ${payer} paid`) : 'mine'}`;
    const fx = t.fx ? ` · ${fmtMoney(t.fx.amount, { currency: t.fx.currency })}` : '';
    return { id: t.id, scope: t._scope, n: t.note || cat, cat, amt: Number(t.amount) || 0, inc, shared: sh, paid: payer, payerId: t.who, settled: !!t.settled, sub: sub + fx, raw: t };
  }
  m.rowOf = rowOf;
  async function load() {
    const d = await engine.derived({ filter: m.state.filter, limit: 8 }), b = d.book, cl = catLookup(b), ids = engine.members();
    m.catName = (sc, id) => cl.name(sc, id);          // a split's parts are kept by category id; the form shows names
    const sh = b.shared.transactions, unsettled = sh.filter((t) => t.type === 'expense' && t.who && t.owedAmount > 0 && !t.settled);
    const bal = sharedBalance(sh, me), mb = memberBalances(sh, me, ids).filter((x) => Math.abs(x.amount) > 0.004), names = [];
    [...b.personal.categories, ...b.shared.categories].forEach((c) => { if (!names.includes(c.name)) names.push(c.name); });
    const txAll = b.personal.transactions.concat(b.shared.transactions);
    const line = (x) => (x.amount > 0 ? `${m.nameOf(x.member)} owes you ${fm(x.amount)}` : `You owe ${m.nameOf(x.member)} ${fm(-x.amount)}`);
    const net = mb.reduce((s, x) => s + x.amount, 0);
    // "left": the live "left to spend" (money in your accounts + pay still to come − bills and repeats still to pay); with no accounts yet, the budget left
    const useSnap = d.snap.accts.length > 0, left = useSnap ? d.snap.left : d.month.left;
    m.state.v = { ...d, cl, rows: d.recent.map((t) => rowOf(t, cl)), left, leftBudget: d.month.left, useSnap,
      owe: { bal: Math.abs(net) > 0.004 ? net : 0, members: mb, lines: mb.map(line), text: mb.length ? mb.map(line).join(' · ') : (ids.length > 1 ? 'All settled' : 'Nothing shared yet'), unsettled: unsettled.map((t) => rowOf({ ...t, _scope: 'shared' }, cl)) },
      catNames: names, reviewCount: txAll.filter((t) => t.status === 'review').length };
    if (!names.includes(m.state.q.cat)) m.state.q.cat = names[0] || '';
    return m.state.v;
  }
  async function catId(scope, name) {
    const b = await engine.book(), f = b[scope].categories.find((c) => c.name === name); if (f) return f.id;
    const r = await engine.put('categories', scope, { name, budget: 0, color: CATEGORY_COLORS[b[scope].categories.length % CATEGORY_COLORS.length] }); return r.id;
  }
  const res = (r, msg) => (r && r.ok === false ? { msg: r.error || 'Could not save', noUndo: true, error: true } : { msg: msg || r.msg, undo: r.undo });
  const dateOf = (d) => (d.date === 'Today' ? today() : d.date === 'Yesterday' ? addDays(today(), -1) : d.dateOther || today());
  // Budget settings › Shared money › Split shared costs: your usual share in percent (null: half each). A new shared expense starts with it.
  m.splitShare = null; m.readSplit = () => Promise.resolve(engine.settings ? engine.settings() : {}).then((x) => { m.splitShare = x && Number.isFinite(x.splitShare) ? x.splitShare : null; }).catch(() => {}); m.readSplit();
  try { globalThis.addEventListener('hub:settings', (e) => { if (e.detail === 'budget') m.readSplit(); }); } catch { /* no window (tests) */ }
  m.newDraft = () => { const q = m.state.q, id = q.who.startsWith('m:') ? q.who.slice(2) : me, sp = m.splitShare != null && m.splitShare !== 50 && engine.members().length === 2; return { id: '', scope: 'personal', amt: q.amt || '', n: '', cat: q.cat, cur: '', rate: '', inc: false, shared: q.who !== 'mine', payer: id, split: sp ? 'percent' : 'half', shares: {}, pct: sp ? { [me]: String(m.splitShare) } : {}, date: 'Today', dateOther: '', rep: 'Never', until: '', receipt: null }; };
  m.draftFor = (row) => { const t = row.raw, ids = engine.members(), shares = {}; ids.forEach((u) => { shares[u] = ''; });
    if (row.shared) { if (t.shares) Object.entries(t.shares).forEach(([k, v]) => { shares[k] = String(v); }); else { const other = ids.find((u) => u !== t.who), o = Number(t.owedAmount) || 0; if (other) shares[other] = String(o); shares[t.who] = String(Math.round((Number(t.amount) - o) * 100) / 100); } }
    return { id: t.id, scope: row.scope, cur: t.fx ? t.fx.currency : '', rate: t.fx ? String(t.fx.rate) : '', amt: String(t.fx ? t.fx.amount : row.amt), n: row.n === row.cat ? '' : row.n, cat: row.cat, inc: row.inc, shared: row.shared, payer: t.who || me, split: t.splitPct ? 'percent' : t.splitMethod === 'exact' || t.splitMethod === 'shares' ? 'exact' : 'half', shares, pct: Object.fromEntries(Object.entries(t.splitPct || {}).map(([k, v]) => [k, String(v)])),
      date: t.date === today() ? 'Today' : t.date === addDays(today(), -1) ? 'Yesterday' : 'Other', dateOther: t.date, rep: 'Never', receipt: t.receipt || null, comments: Array.isArray(t.comments) ? t.comments : [], reactions: t.reactions || {}, ...(Array.isArray(t.parts) && t.parts.length > 1 && m.catName ? { splitCats: true, parts: t.parts.map((p) => ({ cat: m.catName(row.scope, p.categoryId), amt: String(p.amount) })) } : {}) }; };
  // the shares for a draft: equal among every member, or the typed ones (the payer's part is whatever is left if only the others were typed)
  // by percent: each person's percent (two people: only yours is typed, the other covers the rest); the money is split in whole minor units, so the parts always add up
  function percentShares(d, v) {
    const ids = engine.members(), pct = {}, num = (x) => parseFloat(String(x == null ? '' : x).replace(/[^0-9.]/g, '')) || 0; ids.forEach((u) => { pct[u] = num(d.pct && d.pct[u]); });
    if (ids.length === 2) { if (String((d.pct || {})[me] || '') === '' || pct[me] > 100) return { error: 'Your share must be between 0% and 100%', field: 'pct' }; pct[ids.find((u) => u !== me)] = Math.round((100 - pct[me]) * 100) / 100; }
    const total = Math.round(ids.reduce((s, u) => s + pct[u], 0) * 100) / 100; if (Math.abs(total - 100) > 0.005) return { error: `The percentages add up to ${total}%; they should add up to 100%`, field: 'pct' };
    const cur = engine.currency, parts = splitMinor(toMinor(v, cur), ids.map((u) => pct[u])), shares = {}; ids.forEach((u, i) => { shares[u] = fromMinor(parts[i], cur); });
    return { shares, pct };
  }
  function sharesOf(d, v) {
    const ids = engine.members(); if (d.split === 'percent') return percentShares(d, v);
    if (d.split !== 'exact') return ids.length > 2 ? { shares: equalShares(v, ids) } : {};
    const typed = {}; let sum = 0; ids.forEach((u) => { typed[u] = parseAmt(d.shares[u]); sum += typed[u]; });
    if (ids.length === 2) { const mine = typed[me]; if (!mine || mine > v) return { error: `Your share must be between ${fm(0)} and ${fm(v)}` }; const o = ids.find((u) => u !== me); return { shares: { [me]: mine, [o]: Math.round((v - mine) * 100) / 100 } }; }
    if (Math.abs(sum - v) > 0.005) return { error: `The shares add up to ${fm(sum)}; they should add up to ${fm(v)}` };
    return { shares: typed };
  }
  m.act = {
    async quick() {
      const q = m.state.q, v = parseAmt(q.amt); if (!v) return { msg: 'Type an amount first, then Add', noUndo: true, focus: '#q-amt' };
      const shared = q.who !== 'mine', scope = shared ? 'shared' : 'personal', payer = q.who.startsWith('m:') ? q.who.slice(2) : me, ids = engine.members();
      const f = { amount: v, scope, type: 'expense', categoryId: await catId(scope, q.cat), who: shared ? payer : null, note: q.cat };
      if (shared && ids.length > 2) f.shares = equalShares(v, ids);
      const r = await engine.addTxn(f); q.amt = '';
      return res(r, `${fm(v)} added to ${q.cat}${shared ? (payer === me ? ' · shared' : ` · ${m.nameOf(payer)} paid`) : ''}`);
    },
    async saveDraft(d) {
      let v = parseAmt(d.amt), fx = null; if (!v) return { error: 'Enter an amount' };
      // paid in another currency: the book keeps the household amount, and what was paid and at what rate
      if (d.cur && d.cur !== engine.currency) { const rate = parseFloat(d.rate); if (!(rate > 0)) return { error: `Type what 1 ${d.cur} is in ${engine.currency}` }; fx = { currency: d.cur, amount: v, rate }; v = Math.round(v * rate * 100) / 100; }
      const shared = !d.inc && d.shared, scope = shared ? 'shared' : 'personal', sp = shared ? sharesOf(d, v) : {}; if (sp.error) return { error: sp.error, field: sp.field };
      const f = { amount: v, scope, type: d.inc ? 'income' : 'expense', categoryId: d.inc ? 'inc-other' : await catId(scope, d.cat), who: shared ? d.payer : null, note: d.n || (d.inc ? 'Income' : d.cat), split: 'half', date: dateOf(d), repeat: d.id ? 'none' : (REPEATS[d.rep] || 'none'), repeatEnd: d.id ? '' : (d.until || '') };
      if (sp.pct) f.splitPct = sp.pct;
      if (fx) f.fx = fx;
      // one amount across categories (rating gap 2): the engine checks the parts add up; the note names them when nothing was typed
      const parts = !d.inc && d.splitCats && Array.isArray(d.parts) ? d.parts.filter((p) => p.cat && parseAmt(p.amt) > 0) : null;
      if (parts && parts.length > 1) { if (fx) return { error: 'Split it in the household currency' }; f.parts = []; for (const p of parts) f.parts.push({ categoryId: await catId(scope, p.cat), amount: parseAmt(p.amt) }); if (!d.n) f.note = [...new Set(parts.map((p) => p.cat))].join(' + '); }
      else if (d.id && !d.splitCats) f.parts = null;
      if (sp.shares) { f.shares = sp.shares; if (engine.members().length === 2) { f.split = 'exact'; f.owed = Math.round((v - sp.shares[d.payer]) * 100) / 100; delete f.shares; } }
      const r = d.id ? await engine.editTxn(d.scope, d.id, f) : await engine.addTxn(f); if (r.ok === false) return { error: r.error };
      if (fx) await engine.settings({ rates: { ...((await engine.settings()).rates || {}), [fx.currency]: fx.rate } });
      m.state.q.amt = ''; return { ok: true, ...res(r, d.id ? `Saved ${f.note}` : `${fm(v)}${d.inc ? ' income added' : f.parts ? ` split across ${f.parts.length} categories` : ` added to ${d.cat}`}${f.repeat !== 'none' ? ` · repeats ${f.repeat === 'biweekly' ? 'every 2 weeks' : f.repeat === 'yearly' ? 'every year' : f.repeat}` : ''}`) };
    },
    async del(scope, id) { return res(await engine.deleteTxn(scope, id), 'Deleted'); },
    async again(scope, id) { return res(await engine.againTxn(scope, id), 'Added again for today'); },
    async bill(scope, id, unpay) { const r = unpay ? await engine.unpayBill(scope, id) : await engine.payBill(scope, id); return r.ok === false ? res(r) : res(r, unpay ? r.msg : `${r.name} paid · ${fm(r.amount)}`); },
    async settle() { const r = await engine.settleUp(); return r.ok ? res(r, `Settled up · ${fm(m.state.v.owe.members.reduce((s, x) => s + Math.abs(x.amount), 0))}`) : { msg: 'Nothing to settle', noUndo: true }; },
    async settle1(id) { const r = await engine.settleUp([id]); return r.ok ? res(r, 'Settled') : { msg: 'Nothing to settle', noUndo: true }; },
  };
  // the kept split of a category ("use this split from now on") becomes the default for a new shared entry in it, unless the person already chose a split
  m.applyUsual = (d, set) => {
    if (!d || d.id || d.inc || !d.shared || d.splitPicked) return; const u = ((set || {}).splitUsual || {})[d.cat];
    if (!u) { if (d.autoUsual) { d.split = 'half'; d.pct = {}; d.autoUsual = false; } return; }
    d.autoUsual = true; d.split = 'percent'; d.pct = Object.fromEntries(Object.entries(u).map(([x, y]) => [x, String(y)]));
  };
  m.catId = catId; m.load = load; m.lead = lead;
  return m;
}
