// The Budget engine on the store: one record per item (Mine = your space, Shared = the household), events on the bus, every write returns {msg, undo}.
// Kinds: transactions, budgetCategories (income categories have kind:'income'), bills, recurring, debts, accounts, investments, incomeSources, taxReturns, settings ('budget').
// The store reserves createdAt, so a transaction's own time is stored as `madeAt` and read back as createdAt.
import { buildTxn, applyEdit } from './txn.js';
import { markPaid, unmarkPaid, unpayOne, paymentTxn, buildBill } from './bills.js';
import { materialize, newSeries } from './recurring.js';
import { settle, unsettle } from './shared.js';
import { monthFigures, coming, needs, projection, recent } from './figures.js';
import { L, catLookup, categorySpend, overviewStats, moneySnapshot } from './month.js';
import { monthKey, spendKey, setMonthStart } from './dates.js';
import { RESERVED } from '../../data/store/stamps.js';
import { createCache } from './cache.js';
import { record as recordNW } from './networth.js';
import { recurNext } from './dates.js';
import { setCurrency, currencyCode, CURRENCIES } from './core.js';
import * as CL from './changelog.js';

const KINDS = { transactions: 'transactions', categories: 'budgetCategories', bills: 'bills', recurring: 'recurring', debts: 'debts', accounts: 'accounts', investments: 'investments', income: 'incomeSources', taxReturns: 'taxReturns' };
const clean = (o) => { const r = {}; for (const [k, v] of Object.entries(o)) if (v !== undefined) r[k] = v; return r; };
const toRec = (o) => { const r = clean(o); if ('createdAt' in r) { r.madeAt = r.createdAt; delete r.createdAt; } delete r.id; delete r._scope; RESERVED.forEach((k) => delete r[k]); return r; };
const fromRec = (r) => { const o = { ...r }; if (o.madeAt !== undefined) o.createdAt = o.madeAt; else if (typeof o.createdAt !== 'number') o.createdAt = 0; delete o.madeAt; return o; };
const own = (scope) => (scope === 'shared' ? { owner: null } : {});

export function createBudget({ store, bus, today, now = Date.now, me, partner = null, members = null, names = {}, ids = () => 'b' + Math.random().toString(36).slice(2, 10), currency = null }) {
  setCurrency(currency || 'USD');          // a household's own currency is read by loadCurrency()
  const memberList = () => { const l = typeof members === 'function' ? members() : members; return l && l.length ? l : [me, partner].filter(Boolean); };
  const emit = (t, d) => { try { bus && bus.emit(t, d); } catch { /* an event the catalogue lacks never blocks a save */ } };
  const mk = (scope, kind, data, id = ids()) => st.create(kind, toRec(data), { id, ...own(scope) }).then(() => id);
  const ref = (scope, kind, id) => ({ kind, id, ...own(scope) });
  const cache = createCache({ store, kinds: KINDS, own, fromRec, me, bus });
  // book() = every record (loaded once, then patched); bookWin() = this and last month plus what still needs you (what the widget reads)
  let msRead = null; const ms = () => (msRead = msRead || settings().catch(() => null));          // the budget month's first day, read once before any figure
  const book = async () => { await ms(); return cache.full(); }, bookWin = async () => { await ms(); return cache.win(today()); };
  const st = { ...store, create: async (k, r, o) => { const x = await store.create(k, r, o); await (k === 'settings' ? cache.touchSettings() : cache.touch(k, o && o.id, o && o.owner)); return x; }, update: async (r, f) => { const x = await store.update(r, f); await (r.kind === 'settings' ? cache.touchSettings() : cache.touch(r.kind, r.id, r.owner)); return x; },
    softDelete: async (r) => { const x = await store.softDelete(r); await cache.touch(r.kind, r.id, r.owner); return x; }, restore: async (r) => { const x = await store.restore(r); await cache.touch(r.kind, r.id, r.owner); return x; } };
  const one = async (scope, kind, id) => { const w = cache.loaded().full ? await book() : await bookWin(); const f = find(w, scope, kind, id); if (f || kind !== 'transactions') return f; const r = await store.get(ref(scope, KINDS[kind], id)); return r && !r.deleted ? fromRec(r) : null; };
  // every read sets the budget month's first day (dates.js setMonthStart), so the figures count from it
  async function settings(patch) { if (!patch) { const v = ((await store.get({ kind: 'settings', id: 'budget' })) || {}); setMonthStart(v.monthStart || 1); return v; } const cur = await store.get({ kind: 'settings', id: 'budget' }); if (cur) await st.update({ kind: 'settings', id: 'budget' }, clean(patch)); else await st.create('settings', clean(patch), { id: 'budget' }); return settings(); }
  const find = (b, scope, k, id) => L(b, scope, k).find((x) => x.id === id);
  const del = async (scope, kind, id) => { await st.softDelete(ref(scope, kind, id)); return async () => st.restore(ref(scope, kind, id)); };

  // ---- edit history (changelog.js): every add, change and delete of a transaction, with Undo back to any point ----
  const LOGREF = { kind: 'settings', id: 'budgetLog' };
  let logList = null;
  const logRead = async () => { if (!logList) { try { logList = ((await store.get(LOGREF)) || {}).entries || []; } catch { logList = []; } } return logList; };
  const logWrite = async (list) => { logList = list; try { await store.create('settings', { entries: list }, { id: 'budgetLog' }); } catch { /* offline: kept in memory, saved with the next change */ } };
  const logIt = async (e) => logWrite(CL.push(await logRead(), { id: ids(), at: now(), ...e }));
  const logOps = { remove: (sc, id) => st.softDelete(ref(sc, 'transactions', id)), restore: (sc, id) => st.restore(ref(sc, 'transactions', id)), update: (sc, id, rec) => st.update(ref(sc, 'transactions', id), rec) };
  async function history() { return (await logRead()).slice(); }
  async function undoTo(entryId) {
    const was = (await logRead()).slice(), r = await CL.undoTo(was, entryId, logOps); if (!r.done.length) return { ok: false, error: 'Nothing to undo' };
    await logWrite(r.list); return { ok: true, n: r.done.length, msg: r.done.length === 1 ? 'Undid 1 change' : `Undid ${r.done.length} changes`, undo: async () => { await r.redo(); await logWrite(was); } };
  }
  const nameOf = (t) => (t && (t.note || '')) || 'Transaction';
  async function addTxn(form) {
    const id = ids(), r = buildTxn(form, { today: today(), id, now: now() }); if (r.error) return { ok: false, error: r.error };
    if (r.series) {
      await mk(r.scope, 'recurring', r.series, id); const m = await runMaterialize();
      return { ok: true, msg: m.made ? `Repeat saved · ${m.made} logged` : 'Repeat saved', undo: async () => { await m.undo(); await del(r.scope, 'recurring', id); } };
    }
    await mk(r.scope, 'transactions', r.txn, id); emit('tx.added', { scope: r.scope });
    const b = await bookWin(); const c = r.txn.categoryId && find(b, r.scope, 'categories', r.txn.categoryId);
    if (c && Number(c.budget) > 0 && r.txn.type === 'expense') { const sp = categorySpend(L(b, r.scope, 'transactions'), c.id, spendKey(today())); if (sp > c.budget && sp - r.txn.amount <= c.budget) emit('budget.exceeded', { categoryId: c.id }); }
    await logIt({ kind: 'add', scope: r.scope, tx: id, label: nameOf(r.txn) + ' added' });
    return { ok: true, id, msg: 'Saved', undo: async () => { await del(r.scope, 'transactions', id); } };
  }
  async function editTxn(scope, id, form) {
    const t = await one(scope, 'transactions', id); if (!t) return { ok: false, error: 'Not found' };
    const r = applyEdit(t, form, { today: today() }); if (r.error) return { ok: false, error: r.error };
    // moving between personal and shared: the comments and reactions stay behind (a new record starts with none but its writer's; review L4)
    if (r.scope !== scope) { const moved = { ...r.txn }; delete moved.comments; delete moved.reactions; await del(scope, 'transactions', id); await mk(r.scope, 'transactions', moved, id); return { ok: true, msg: 'Saved', undo: async () => { await del(r.scope, 'transactions', id); await st.restore(ref(scope, 'transactions', id)); } }; }
    // comments and reactions are never part of an edit: each person writes only their own (commentTxn, reactTxn). Writing back the copy this
    // device read could undo someone's newer comment, and the rules refuse that (review L4); the edit would then fail for no visible reason.
    const notes = ['comments', 'reactions'], fields = toRec(r.txn); const before = toRec(t); for (const k of notes) { delete fields[k]; delete before[k]; }
    for (const k of Object.keys(before)) if (!(k in fields)) fields[k] = null;
    await st.update(ref(scope, 'transactions', id), fields); await logIt({ kind: 'edit', scope, tx: id, label: nameOf(r.txn) + ' changed', before, after: fields });
    return { ok: true, msg: 'Saved', undo: async () => st.update(ref(scope, 'transactions', id), before) };
  }
  // rating gap 8: a short comment on a shared transaction (who, when, what; at most 40 kept); Undo takes it back
  // reactions: one per person on a shared transaction (ok, thanks, ask); the same again takes it away
  async function reactTxn(scope, id, kind) {
    if (!['ok', 'thanks', 'ask'].includes(kind)) return { ok: false, error: 'Unknown reaction' };
    const t = await one(scope, 'transactions', id); if (!t) return { ok: false, error: 'Not found' }; const before = { ...(t.reactions || {}) }, next = { ...before };
    if (next[me] === kind) delete next[me]; else next[me] = kind;
    // only my own key is written (`reactions.<me>`), so the other person's reaction is never rewritten (firestore.rules reactionsChangeOk, review L4)
    const mine = (v) => st.update(ref(scope, 'transactions', id), { ['reactions.' + me]: v == null ? st.fv.del() : v });
    await mine(next[me]); return { ok: true, on: next[me] === kind, msg: next[me] === kind ? 'Reaction added' : 'Reaction removed', undo: async () => mine(before[me]) };
  }
  async function commentTxn(scope, id, text) {
    const t = await one(scope, 'transactions', id); if (!t) return { ok: false, error: 'Not found' }; const x = String(text || '').trim().slice(0, 280); if (!x) return { ok: false, error: 'Write a comment' };
    // added with arrayUnion, taken back with arrayRemove of exactly this one: nobody else's comment is rewritten, and two people commenting at once
    // both keep theirs (firestore.rules commentsChangeOk lets each person add, change or remove only their own; review L4). 40 at most.
    const before = Array.isArray(t.comments) ? t.comments : []; if (before.length >= 40) return { ok: false, error: 'This one has 40 comments already' };
    const c = { by: me, at: now(), text: x };
    await st.update(ref(scope, 'transactions', id), { comments: st.fv.arrayUnion(c) }); return { ok: true, msg: 'Comment added', undo: async () => st.update(ref(scope, 'transactions', id), { comments: st.fv.arrayRemove(c) }) };
  }
  // a person removes or changes only their own comment (`at` names it); Undo puts it back
  async function uncommentTxn(scope, id, at, text = null) {
    const t = await one(scope, 'transactions', id); if (!t) return { ok: false, error: 'Not found' }; const c = (Array.isArray(t.comments) ? t.comments : []).find((x) => x.by === me && x.at === at); if (!c) return { ok: false, error: 'Not your comment' };
    const x = text == null ? null : String(text).trim().slice(0, 280), r = ref(scope, 'transactions', id);
    if (x) { await st.update(r, { comments: st.fv.arrayRemove(c) }); await st.update(r, { comments: st.fv.arrayUnion({ ...c, text: x }) }); return { ok: true, msg: 'Comment changed', undo: async () => { await st.update(r, { comments: st.fv.arrayRemove({ ...c, text: x }) }); await st.update(r, { comments: st.fv.arrayUnion(c) }); } }; }
    await st.update(r, { comments: st.fv.arrayRemove(c) }); return { ok: true, msg: 'Comment removed', undo: async () => st.update(r, { comments: st.fv.arrayUnion(c) }) };
  }
  // C-3: a write the server refuses (most often an edit made on an old copy, after the other person changed the same record) is said in plain
  // words. The refusal comes after the write was accepted on the device, so the screen registers one callback (features/budget/widget.js).
  const REFUSED = 'Someone changed this. Reload and try again.', BUDGET_KINDS = new Set(Object.values(KINDS));
  let refusedCb = null; const onRefused = (cb) => { refusedCb = typeof cb === 'function' ? cb : null; };
  if (store.onFailure) store.onFailure((w) => { if (!BUDGET_KINDS.has(w.kind) || !['permission-denied', 'failed-precondition', 'aborted'].includes(w.code)) return; if (refusedCb) { try { refusedCb(REFUSED, w); } catch { /* the screen went away */ } } });
  const deleteTxn = async (scope, id) => { const t = await one(scope, 'transactions', id), undo = await del(scope, 'transactions', id); await logIt({ kind: 'delete', scope, tx: id, label: nameOf(t) + ' deleted' }); return { ok: true, msg: 'Deleted', undo }; };
  async function againTxn(scope, id) {
    const t = await one(scope, 'transactions', id); if (!t) return { ok: false };
    const c = { ...t, id: ids(), date: today(), createdAt: now() }; delete c.settled; delete c.recurId; delete c.billId; delete c.status; delete c.comments; delete c.reactions;   // a new one starts without the old one's notes
    if (scope === 'shared' && t.type === 'expense') c.settled = false;
    await mk(scope, 'transactions', c, c.id); emit('tx.added', { scope }); return { ok: true, id: c.id, msg: 'Added again for today', undo: async () => { await del(scope, 'transactions', c.id); } };
  }
  async function repeatTxn(scope, id, freq) {
    const t = await one(scope, 'transactions', id); if (!t) return { ok: false };
    const s = newSeries(t, { id: ids(), freq, startDate: t.date, nextIndex: 1, now: now() }); await mk(scope, 'recurring', s, s.id); await st.update(ref(scope, 'transactions', id), { recurId: s.id });
    return { ok: true, msg: 'Now repeats', undo: async () => { await del(scope, 'recurring', s.id); await st.update(ref(scope, 'transactions', id), { recurId: null }); } };
  }
  // log everything that has come due: repeats and auto-pay bills (the live "runRecurringCheck"); undo removes what it added and puts the dates back
  const behind = async () => { const w = await bookWin(), s = cache.from(); return ['personal', 'shared'].some((sc) => L(w, sc, 'recurring').some((r) => { if (r.paused) return false; const d = recurNext(r); return d && d < s; })); };
  const mbook = async () => ((await behind()) ? book() : bookWin());
  const pendingRepeats = async () => materialize(await mbook(), { today: today(), who: me, uid: ids, now: now() }).made;
  async function runMaterialize() {
    const b = await mbook(), t = today(), res = materialize(b, { today: t, who: me, uid: ids, now: now() }), added = [], oldRec = {}, oldBill = {};
    for (const sc of ['personal', 'shared']) {
      const o = res[sc], have = new Set(L(b, sc, 'transactions').map((x) => x.id));
      for (const x of o.txns) if (!have.has(x.id)) { await mk(sc, 'transactions', x, x.id); added.push([sc, x.id]); }
      for (const r of o.recurring) { const prev = find(b, sc, 'recurring', r.id); if (prev && prev.nextIndex !== r.nextIndex) { oldRec[sc + ':' + r.id] = prev.nextIndex; await st.update(ref(sc, 'recurring', r.id), { nextIndex: r.nextIndex }); } }
      for (const x of o.bills) { const prev = find(b, sc, 'bills', x.id); if (prev && (prev.lastLoggedMonth !== x.lastLoggedMonth || prev.nextDue !== x.nextDue)) { oldBill[sc + ':' + x.id] = { lastLoggedMonth: prev.lastLoggedMonth ?? null, nextDue: prev.nextDue ?? null }; await st.update(ref(sc, 'bills', x.id), { lastLoggedMonth: x.lastLoggedMonth ?? null, nextDue: x.nextDue ?? null }); } }
    }
    if (res.made) emit('tx.added', { scope: 'personal' });
    return { made: res.made, undo: async () => { for (const [sc, id] of added) await del(sc, 'transactions', id); for (const k in oldRec) { const [sc, id] = k.split(':'); await st.update(ref(sc, 'recurring', id), { nextIndex: oldRec[k] }); } for (const k in oldBill) { const [sc, id] = k.split(':'); await st.update(ref(sc, 'bills', id), oldBill[k]); } } };
  }
  async function payBill(scope, id, { log = true } = {}) {
    const bill = await one(scope, 'bills', id); if (!bill) return { ok: false };
    const { bill: nb, prev } = markPaid(bill, today()); let tid = null;
    if (log && Number(bill.amount) > 0) { tid = ids(); const t = { ...paymentTxn(bill, { shared: scope === 'shared', who: me, today: today(), id: tid, now: now() }), billId: id, source: 'bill' }; await mk(scope, 'transactions', t, tid); emit('tx.added', { scope }); }
    await st.update(ref(scope, 'bills', id), { lastLoggedMonth: nb.lastLoggedMonth ?? null, nextDue: nb.nextDue ?? null }); emit('bill.paid', { billId: id });
    return { ok: true, msg: `${bill.name} paid · ${Number(bill.amount)}`, name: bill.name, amount: Number(bill.amount) || 0, undo: async () => { const u = unmarkPaid(nb, prev); await st.update(ref(scope, 'bills', id), { lastLoggedMonth: u.lastLoggedMonth ?? null, nextDue: u.nextDue ?? null }); if (tid) await del(scope, 'transactions', tid); emit('bill.unpaid', { billId: id }); } };
  }
  async function unpayBill(scope, id) {
    const b = await bookWin(), bill = find(b, scope, 'bills', id); if (!bill) return { ok: false };
    const u = unpayOne(bill), tx = L(b, scope, 'transactions').find((t) => t.billId === id && monthKey(t.date) === monthKey(today())), removed = tx ? await del(scope, 'transactions', tx.id) : null;
    await st.update(ref(scope, 'bills', id), { lastLoggedMonth: u.lastLoggedMonth ?? null, nextDue: u.nextDue ?? null }); emit('bill.unpaid', { billId: id });
    return { ok: true, msg: `${bill.name} marked unpaid`, undo: async () => { await st.update(ref(scope, 'bills', id), { lastLoggedMonth: bill.lastLoggedMonth ?? null, nextDue: bill.nextDue ?? null }); if (removed) await removed(); } };
  }
  async function settleUp(ids_) {
    const b = await bookWin(), r = settle(L(b, 'shared', 'transactions'), ids_ || null); if (!r.changed.length) return { ok: false };
    for (const id of r.changed) await st.update(ref('shared', 'transactions', id), { settled: true });
    return { ok: true, msg: ids_ ? 'Settled' : 'Settled up', count: r.changed.length, undo: async () => { for (const id of r.changed) await st.update(ref('shared', 'transactions', id), { settled: false }); } };
  }
  // generic records: bills, categories, accounts, debts, investments, income, recurring, goals live in settings
  async function unsettleTxn(ids_) {
    const done = []; for (const i of ids_) if (await one('shared', 'transactions', i)) done.push(i); void 0; for (const i of done) await st.update(ref('shared', 'transactions', i), { settled: false });
    return { ok: done.length > 0, msg: 'Marked not settled', undo: async () => { for (const i of done) await st.update(ref('shared', 'transactions', i), { settled: true }); } };
  }
  async function put(kind, scope, data, id) {
    if (id) { const prev = await one(scope, kind, id); if (!prev) { await mk(scope, KINDS[kind], data, id); return { ok: true, id, msg: 'Saved', undo: async () => { await del(scope, KINDS[kind], id); } }; } await st.update(ref(scope, KINDS[kind], id), toRec(data)); return { ok: true, id, msg: 'Saved', undo: async () => st.update(ref(scope, KINDS[kind], id), toRec(prev || {})) }; }
    const nid = await mk(scope, KINDS[kind], data); return { ok: true, id: nid, msg: 'Saved', undo: async () => { await del(scope, KINDS[kind], nid); } };
  }
  const remove = async (kind, scope, id) => ({ ok: true, msg: 'Deleted', undo: await del(scope, KINDS[kind], id) });
  async function saveBill(scope, form, id) { const r = buildBill(form, { id: id || ids() }); if (r.error) return { ok: false, error: r.error }; return id ? put('bills', scope, r.bill, id) : put('bills', scope, r.bill, null); }
  // the window is enough unless it holds fewer rows than the list asks for (a young book): then the whole book is read once
  // an envelope category (rollover) needs every month since it was switched on, so the whole book is read then
  async function winOrFull(opts) { const w = await bookWin(), n = w.personal.transactions.length + w.shared.transactions.length; return n >= 30 && !['personal', 'shared'].some((sc) => L(w, sc, 'categories').some((c) => c.rollover)) ? w : book(); }
  async function derived(opts = {}) {
    const b = (await winOrFull(opts)), t = today(), cl = catLookup(b);
    return { book: b, month: monthFigures(b, t, me), needs: needs(b, t, me, memberList()), snap: moneySnapshot(b, t, cl.name), members: memberList(), coming: coming(b, t, cl.name), proj: projection(b, t, me), recent: recent(b, opts.filter, opts.limit || 5, t), overview: overviewStats(b, t, me) };
  }
  // a receipt kept on a transaction: only where the file is lives on the record (the picture is in the file store); returns {ok, msg, undo}
  async function setReceipt(scope, id, receipt) {
    const t = await one(scope, 'transactions', id); if (!t) return { ok: false, error: 'Not found' }; const before = t.receipt || null;
    await st.update(ref(scope, 'transactions', id), { receipt: receipt || null });
    return { ok: true, msg: receipt ? 'Receipt attached' : 'Receipt removed', undo: async () => st.update(ref(scope, 'transactions', id), { receipt: before }) };
  }
  // currency: one per household, in the household's own settings record (owner: null); every member sees the same symbol. Nothing is converted when it changes.
  const hhRef = { kind: 'settings', id: 'budget', owner: null };
  async function loadCurrency() { try { const r = await store.get(hhRef); if (r && r.currency) setCurrency(r.currency); } catch { /* offline or no household yet: keep the current one */ } return currencyCode(); }
  async function setHouseholdCurrency(code) {
    const next = String(code || '').toUpperCase(), before = currencyCode(); if (!CURRENCIES.some((c) => c[0] === next)) return { ok: false, error: 'Pick a currency from the list' }; if (next === before) return { ok: true, msg: 'Currency is ' + next, noUndo: true };
    const write = async (c) => { const cur = await store.get(hhRef).catch(() => null); if (cur) await store.update(hhRef, { currency: c }); else await store.create('settings', { currency: c }, { id: 'budget', owner: null }); setCurrency(c); emit('budget.currencyChanged', { currency: c }); };
    await write(next); return { ok: true, msg: `Currency is ${next}`, undo: async () => { await write(before); } };
  }
  // net worth: one snapshot a month inside the settings record; returns {changed, undo} (nothing is written when the number has not moved)
  async function recordNetWorth() {
    const b = await bookWin(), cur = (await settings()).netWorth || {}, next = recordNW(cur, b, today()), k = monthKey(today());
    if (next === cur || (cur[k] && cur[k].net === next[k].net && cur[k].accounts === next[k].accounts && cur[k].debt === next[k].debt && cur[k].invest === next[k].invest)) return { changed: false };
    await settings({ netWorth: next }); return { changed: true, msg: 'Net worth saved', undo: async () => { await settings({ netWorth: cur }); } };
  }
  // Delete Budget data (Settings › Budget, LAUNCH must-have): everything of yours (the personal side) goes to Recently deleted, with one Undo.
  // The shared side is the household's: it stays, and so do the settings.
  async function deleteMine() {
    const b = await book(), mine = Object.fromEntries(Object.entries(b.personal || {}).map(([k, l]) => [k, Array.isArray(l) ? l.slice() : l])), undos = [];          // a copy: the cache changes the lists as they go
    for (const [kind, list] of Object.entries(mine)) if (KINDS[kind] && Array.isArray(list)) for (const x of list) if (x && x.id) undos.push(await del('personal', KINDS[kind], x.id));
    return { ok: true, count: undos.length, msg: undos.length ? 'Your Budget data is deleted' : 'Nothing of yours to delete', undo: async () => { for (const u of undos.reverse()) await u(); } };
  }
  return { deleteMine, book, bookWin, recordNetWorth, cache, settings, today, me, partner, members: memberList, names, get currency() { return currencyCode(); }, loadCurrency, setCurrency: setHouseholdCurrency, setReceipt, derived, addTxn, editTxn, commentTxn, uncommentTxn, reactTxn, onRefused, REFUSED, history, undoTo, deleteTxn, againTxn, repeatTxn, runMaterialize, payBill, unpayBill, settleUp, unsettleTxn, pendingRepeats, put, remove, saveBill, mk, ref, del, toRec, fromRec, emit, ids, now, store };
}
