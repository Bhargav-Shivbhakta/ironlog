// The Budget engine on the store: one record per item (Mine = your space, Shared = the household), events on the bus, every write returns {msg, undo}.
// Kinds: transactions, budgetCategories (income categories have kind:'income'), bills, recurring, debts, accounts, investments, incomeSources, taxReturns, settings ('budget').
// The store reserves createdAt, so a transaction's own time is stored as `madeAt` and read back as createdAt.
import { buildTxn, applyEdit } from './txn.js';
import { markPaid, unmarkPaid, unpayOne, paymentTxn, buildBill } from './bills.js';
import { materialize, newSeries } from './recurring.js';
import { settle, unsettle } from './shared.js';
import { monthFigures, coming, needs, projection, recent } from './figures.js';
import { L, catLookup, categorySpend, overviewStats, moneySnapshot } from './month.js';
import { monthKey } from './dates.js';
import { RESERVED } from '../../data/store/stamps.js';

const KINDS = { transactions: 'transactions', categories: 'budgetCategories', bills: 'bills', recurring: 'recurring', debts: 'debts', accounts: 'accounts', investments: 'investments', income: 'incomeSources', taxReturns: 'taxReturns' };
const clean = (o) => { const r = {}; for (const [k, v] of Object.entries(o)) if (v !== undefined) r[k] = v; return r; };
const toRec = (o) => { const r = clean(o); if ('createdAt' in r) { r.madeAt = r.createdAt; delete r.createdAt; } delete r.id; delete r._scope; RESERVED.forEach((k) => delete r[k]); return r; };
const fromRec = (r) => { const o = { ...r }; if (o.madeAt !== undefined) o.createdAt = o.madeAt; else if (typeof o.createdAt !== 'number') o.createdAt = 0; delete o.madeAt; return o; };
const own = (scope) => (scope === 'shared' ? { owner: null } : {});

export function createBudget({ store, bus, today, now = Date.now, me, partner = null, members = null, names = {}, ids = () => 'b' + Math.random().toString(36).slice(2, 10), currency = 'USD' }) {
  const memberList = () => { const l = typeof members === 'function' ? members() : members; return l && l.length ? l : [me, partner].filter(Boolean); };
  const emit = (t, d) => { try { bus && bus.emit(t, d); } catch { /* an event the catalogue lacks never blocks a save */ } };
  const mk = (scope, kind, data, id = ids()) => store.create(kind, toRec(data), { id, ...own(scope) }).then(() => id);
  const ref = (scope, kind, id) => ({ kind, id, ...own(scope) });
  let cache = null;
  async function book() {
    const read = async (scope, k) => (await store.query(KINDS[k], [], own(scope))).map(fromRec);
    const b = { me, personal: {}, shared: {}, prefs: { acct: {} } };
    await Promise.all(['personal', 'shared'].flatMap((sc) => Object.keys(KINDS).map(async (k) => { b[sc][k] = await read(sc, k); })));
    for (const sc of ['personal', 'shared']) { const all = b[sc].categories; b[sc].categories = all.filter((c) => c.kind !== 'income'); b[sc].incomeCats = all.filter((c) => c.kind === 'income'); }
    const s = await store.get({ kind: 'settings', id: 'budget' }); b.settings = s || {}; b.prefs = { acct: (s && s.acct) || {} };
    return (cache = b);
  }
  async function settings(patch) { if (!patch) return ((await store.get({ kind: 'settings', id: 'budget' })) || {}); const cur = await store.get({ kind: 'settings', id: 'budget' }); if (cur) await store.update({ kind: 'settings', id: 'budget' }, clean(patch)); else await store.create('settings', clean(patch), { id: 'budget' }); return settings(); }
  const find = (b, scope, k, id) => L(b, scope, k).find((x) => x.id === id);
  const del = async (scope, kind, id) => { await store.softDelete(ref(scope, kind, id)); return async () => store.restore(ref(scope, kind, id)); };

  async function addTxn(form) {
    const id = ids(), r = buildTxn(form, { today: today(), id, now: now() }); if (r.error) return { ok: false, error: r.error };
    if (r.series) {
      await mk(r.scope, 'recurring', r.series, id); const m = await runMaterialize();
      return { ok: true, msg: m.made ? `Repeat saved · ${m.made} logged` : 'Repeat saved', undo: async () => { await m.undo(); await del(r.scope, 'recurring', id); } };
    }
    await mk(r.scope, 'transactions', r.txn, id); emit('tx.added', { scope: r.scope });
    const b = await book(); const c = r.txn.categoryId && find(b, r.scope, 'categories', r.txn.categoryId);
    if (c && Number(c.budget) > 0 && r.txn.type === 'expense') { const sp = categorySpend(L(b, r.scope, 'transactions'), c.id, monthKey(today())); if (sp > c.budget && sp - r.txn.amount <= c.budget) emit('budget.exceeded', { categoryId: c.id }); }
    return { ok: true, id, msg: 'Saved', undo: async () => { await del(r.scope, 'transactions', id); } };
  }
  async function editTxn(scope, id, form) {
    const b = await book(), t = find(b, scope, 'transactions', id); if (!t) return { ok: false, error: 'Not found' };
    const r = applyEdit(t, form, { today: today() }); if (r.error) return { ok: false, error: r.error };
    if (r.scope !== scope) { await del(scope, 'transactions', id); await mk(r.scope, 'transactions', r.txn, id); return { ok: true, msg: 'Saved', undo: async () => { await del(r.scope, 'transactions', id); await store.restore(ref(scope, 'transactions', id)); } }; }
    const fields = toRec(r.txn); const before = toRec(t);
    for (const k of Object.keys(before)) if (!(k in fields)) fields[k] = null;
    await store.update(ref(scope, 'transactions', id), fields);
    return { ok: true, msg: 'Saved', undo: async () => store.update(ref(scope, 'transactions', id), before) };
  }
  const deleteTxn = async (scope, id) => { const undo = await del(scope, 'transactions', id); return { ok: true, msg: 'Deleted', undo }; };
  async function againTxn(scope, id) {
    const b = await book(), t = find(b, scope, 'transactions', id); if (!t) return { ok: false };
    const c = { ...t, id: ids(), date: today(), createdAt: now() }; delete c.settled; delete c.recurId; delete c.billId; delete c.status;
    if (scope === 'shared' && t.type === 'expense') c.settled = false;
    await mk(scope, 'transactions', c, c.id); emit('tx.added', { scope }); return { ok: true, id: c.id, msg: 'Added again for today', undo: async () => { await del(scope, 'transactions', c.id); } };
  }
  async function repeatTxn(scope, id, freq) {
    const b = await book(), t = find(b, scope, 'transactions', id); if (!t) return { ok: false };
    const s = newSeries(t, { id: ids(), freq, startDate: t.date, nextIndex: 1, now: now() }); await mk(scope, 'recurring', s, s.id); await store.update(ref(scope, 'transactions', id), { recurId: s.id });
    return { ok: true, msg: 'Now repeats', undo: async () => { await del(scope, 'recurring', s.id); await store.update(ref(scope, 'transactions', id), { recurId: null }); } };
  }
  // log everything that has come due: repeats and auto-pay bills (the live "runRecurringCheck"); undo removes what it added and puts the dates back
  const pendingRepeats = async () => materialize(await book(), { today: today(), who: me, uid: ids, now: now() }).made;
  async function runMaterialize() {
    const b = await book(), t = today(), res = materialize(b, { today: t, who: me, uid: ids, now: now() }), added = [], oldRec = {}, oldBill = {};
    for (const sc of ['personal', 'shared']) {
      const o = res[sc], have = new Set(L(b, sc, 'transactions').map((x) => x.id));
      for (const x of o.txns) if (!have.has(x.id)) { await mk(sc, 'transactions', x, x.id); added.push([sc, x.id]); }
      for (const r of o.recurring) { const prev = find(b, sc, 'recurring', r.id); if (prev && prev.nextIndex !== r.nextIndex) { oldRec[sc + ':' + r.id] = prev.nextIndex; await store.update(ref(sc, 'recurring', r.id), { nextIndex: r.nextIndex }); } }
      for (const x of o.bills) { const prev = find(b, sc, 'bills', x.id); if (prev && (prev.lastLoggedMonth !== x.lastLoggedMonth || prev.nextDue !== x.nextDue)) { oldBill[sc + ':' + x.id] = { lastLoggedMonth: prev.lastLoggedMonth ?? null, nextDue: prev.nextDue ?? null }; await store.update(ref(sc, 'bills', x.id), { lastLoggedMonth: x.lastLoggedMonth ?? null, nextDue: x.nextDue ?? null }); } }
    }
    if (res.made) emit('tx.added', { scope: 'personal' });
    return { made: res.made, undo: async () => { for (const [sc, id] of added) await del(sc, 'transactions', id); for (const k in oldRec) { const [sc, id] = k.split(':'); await store.update(ref(sc, 'recurring', id), { nextIndex: oldRec[k] }); } for (const k in oldBill) { const [sc, id] = k.split(':'); await store.update(ref(sc, 'bills', id), oldBill[k]); } } };
  }
  async function payBill(scope, id, { log = true } = {}) {
    const b = await book(), bill = find(b, scope, 'bills', id); if (!bill) return { ok: false };
    const { bill: nb, prev } = markPaid(bill, today()); let tid = null;
    if (log && Number(bill.amount) > 0) { tid = ids(); const t = { ...paymentTxn(bill, { shared: scope === 'shared', who: me, today: today(), id: tid, now: now() }), billId: id, source: 'bill' }; await mk(scope, 'transactions', t, tid); emit('tx.added', { scope }); }
    await store.update(ref(scope, 'bills', id), { lastLoggedMonth: nb.lastLoggedMonth ?? null, nextDue: nb.nextDue ?? null }); emit('bill.paid', { billId: id });
    return { ok: true, msg: `${bill.name} paid · ${Number(bill.amount)}`, name: bill.name, amount: Number(bill.amount) || 0, undo: async () => { const u = unmarkPaid(nb, prev); await store.update(ref(scope, 'bills', id), { lastLoggedMonth: u.lastLoggedMonth ?? null, nextDue: u.nextDue ?? null }); if (tid) await del(scope, 'transactions', tid); emit('bill.unpaid', { billId: id }); } };
  }
  async function unpayBill(scope, id) {
    const b = await book(), bill = find(b, scope, 'bills', id); if (!bill) return { ok: false };
    const u = unpayOne(bill), tx = L(b, scope, 'transactions').find((t) => t.billId === id && monthKey(t.date) === monthKey(today())), removed = tx ? await del(scope, 'transactions', tx.id) : null;
    await store.update(ref(scope, 'bills', id), { lastLoggedMonth: u.lastLoggedMonth ?? null, nextDue: u.nextDue ?? null }); emit('bill.unpaid', { billId: id });
    return { ok: true, msg: `${bill.name} marked unpaid`, undo: async () => { await store.update(ref(scope, 'bills', id), { lastLoggedMonth: bill.lastLoggedMonth ?? null, nextDue: bill.nextDue ?? null }); if (removed) await removed(); } };
  }
  async function settleUp(ids_) {
    const b = await book(), r = settle(L(b, 'shared', 'transactions'), ids_ || null); if (!r.changed.length) return { ok: false };
    for (const id of r.changed) await store.update(ref('shared', 'transactions', id), { settled: true });
    return { ok: true, msg: ids_ ? 'Settled' : 'Settled up', count: r.changed.length, undo: async () => { for (const id of r.changed) await store.update(ref('shared', 'transactions', id), { settled: false }); } };
  }
  // generic records: bills, categories, accounts, debts, investments, income, recurring, goals live in settings
  async function unsettleTxn(ids_) {
    const b = await book(), done = ids_.filter((i) => find(b, 'shared', 'transactions', i)); for (const i of done) await store.update(ref('shared', 'transactions', i), { settled: false });
    return { ok: done.length > 0, msg: 'Marked not settled', undo: async () => { for (const i of done) await store.update(ref('shared', 'transactions', i), { settled: true }); } };
  }
  async function put(kind, scope, data, id) {
    if (id) { const b = await book(), prev = find(b, scope, kind, id); if (!prev) { await mk(scope, KINDS[kind], data, id); return { ok: true, id, msg: 'Saved', undo: async () => { await del(scope, KINDS[kind], id); } }; } await store.update(ref(scope, KINDS[kind], id), toRec(data)); return { ok: true, id, msg: 'Saved', undo: async () => store.update(ref(scope, KINDS[kind], id), toRec(prev || {})) }; }
    const nid = await mk(scope, KINDS[kind], data); return { ok: true, id: nid, msg: 'Saved', undo: async () => { await del(scope, KINDS[kind], nid); } };
  }
  const remove = async (kind, scope, id) => ({ ok: true, msg: 'Deleted', undo: await del(scope, KINDS[kind], id) });
  async function saveBill(scope, form, id) { const r = buildBill(form, { id: id || ids() }); if (r.error) return { ok: false, error: r.error }; return id ? put('bills', scope, r.bill, id) : put('bills', scope, r.bill, null); }
  async function derived(opts = {}) {
    const b = await book(), t = today(), cl = catLookup(b);
    return { book: b, month: monthFigures(b, t, me), needs: needs(b, t, me, memberList()), snap: moneySnapshot(b, t, cl.name), members: memberList(), coming: coming(b, t, cl.name), proj: projection(b, t, me), recent: recent(b, opts.filter, opts.limit || 5, t), overview: overviewStats(b, t, me) };
  }
  return { book, settings, today, me, partner, members: memberList, names, currency, derived, addTxn, editTxn, deleteTxn, againTxn, repeatTxn, runMaterialize, payBill, unpayBill, settleUp, unsettleTxn, pendingRepeats, put, remove, saveBill, mk, ref, del, toRec, fromRec, emit, ids, now, store };
}
