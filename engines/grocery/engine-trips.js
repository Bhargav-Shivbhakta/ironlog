// Ticking, the trip (rollover, finish, reset), predicted and low-stock adds, history and budget: the actions of the Grocery engine.
import { strip } from './tx.js';
import * as Aisle from './aisle.js';
import { priceBook, prefillPrice } from './pricebook.js';
import * as T from './trips.js';
import { num } from './units.js';
import { daysBetween, addDays } from '../time/civil.js';

export function createTrips(E, { Ln, P, Cy, Cat }) {
  const { store, journal, today, emit } = E;
  const X = {};
  // the tick: everything open is bought (at the last price paid), or back to none
  // a double tap, or two calls in the same millisecond, is one change: the second gets the first one's answer (never a doubled restock or Budget entry)
  const flight = new Map(), once = (key, fn) => flight.get(key) || flight.set(key, fn().finally(() => flight.delete(key))).get(key);
  X.tick = (id) => once('tick ' + id, () => tickLine(id));
  const tickLine = async (id) => {
    const x = await E.line(id); if (!x) return { error: 'That item is gone' };
    const v = Ln.toggleBought(x), r = await E.editLine(id, 'purchasedQty', v, { ts: E.now() });
    if (v > 0 && x.productId && x.actualPrice == null) {                       // fill in the last price paid (price book), unless the person already set one
      const p = await E.product(x.productId), book = priceBook(await E.linesOfProduct(x.productId), await E.products()), last = prefillPrice(book, p);
      if (last && last !== (r.line.actualPrice ?? r.line.unitPrice)) await E.editLine(id, 'actualPrice', last);
    }
    const name = Ln.itemName(x, await E.products()).toLowerCase();
    return { ...r, msg: v > 0 ? 'Bought ' + name : name.charAt(0).toUpperCase() + name.slice(1) + ' is back on the list' };
  };
  X.step = (id, key, d) => E.line(id).then((x) => E.editLine(id, key, (x[key] || 0) + d));
  X.removeLine = async (id) => {
    const x = await E.line(id); if (!x) return { error: 'That item is gone' };
    const t = journal.tx('remove item'), p = x.productId ? await E.product(x.productId) : null, inv = (await E.pantryMap())[x.productId], fx = Ln.unbuyEffect({ line: x, product: p, inv });
    if (fx.delta) await E.move({ productId: x.productId, delta: fx.delta, reason: 'trip', sourceKind: 'shopLine-removed', sourceId: id, t });
    await t.del('pantryMoves', id + '_' + x.productId); await t.del('shopLines', id);
    return t.done('Removed ' + Ln.itemName(x, await E.products()).toLowerCase());
  };
  // ---- predicted needs and low stock ----
  X.predicted = async () => {
    const s = await E.settings(), w = s.activeWeek, products = await E.products(), lines = (await E.ensureWeek(w, { preview: true })).lines;
    return P.predictedNeeds({ products, pantry: await E.pantryMap(), moves: await E.moves(), weekLines: lines, boundary: Cy.cycleBoundaryDate(s.startDate, w), today: today() });
  };
  X.lowStock = async (filter) => { const w = (await E.settings()).activeWeek; return P.lowStock({ products: await E.products(), pantry: await E.pantryMap(), weekLines: (await E.ensureWeek(w, { preview: true })).lines, filter }); };
  async function addProducts(list, source, msg0) {
    const w = (await E.settings()).activeWeek; await E.ensureWeek(w); const t = journal.tx(source); let n = 0;
    for (const p of list) { const id = source + '-' + w + '-' + p.id, ex = await E.line(id); if (ex && Ln.remaining(ex) > 0) continue; const line = P.autoLine(p, w, source); delete line.id; await t.put('shopLines', ex ? id + '-' + E.now().toString(36) : id, line); emit('shop.lineAdded', { lineId: id, productId: p.id }); n++; }
    return t.done(n ? msg0(n) : 'Nothing to add', { count: n });
  }
  X.addPredicted = async (ids) => { const need = (await X.predicted()).map((n) => n.product).filter((p) => !ids || ids.includes(p.id)); return addProducts(need, 'predicted', (n) => (ids && ids.length === 1 ? need[0].name + ' added to this week’s list' : n + ' predicted items added')); };
  X.addLow = async (filter) => addProducts(await X.lowStock(filter), 'low', (n) => n + ' low-stock items added');
  // ---- the trip ----
  X.remainder = async (w) => (await E.linesOf(w)).filter((x) => Ln.remaining(x) > 0);
  const weekHeader = async (w) => ({ week: w, ...strip((await store.get({ kind: 'shopWeeks', id: String(w) })) || {}) });
  // decisions: [{id, move, qty, to}]. completing: finish the trip too (unticked leftovers are dropped).
  X.rollover = async (w, decisions, completing = false) => {
    const lines = await E.linesOf(w), products = await E.products(), plan = Ln.planRollover(lines, decisions, completing, products), t = journal.tx(completing ? 'finish trip' : 'move remainder');
    for (const u of plan.updates) { const { id, ...d } = u; await t.put('shopLines', id, d); }
    const byWeek = {};
    for (const mv of plan.moves) {
      byWeek[mv.to] = byWeek[mv.to] || await (async () => { await E.ensureWeek(mv.to); return E.linesOf(mv.to); })();
      const o = Ln.rolledLine(mv.line, mv.qty, mv.to, w, products, byWeek[mv.to]);
      if (o.merge) { const { id, ...d } = o.merge; await t.put('shopLines', id, d); Object.assign(byWeek[mv.to].find((l) => l.id === id), d); } else { const { id, ...d } = o.add; await t.put('shopLines', id, d); byWeek[mv.to].push(o.add); }
    }
    if (!completing) return t.done('Remainder moved to the selected week');
    return finish(t, w, plan.moved);
  };
  async function finish(t, w, moved) {
    const products = await E.products(), s = await E.settings();
    const fresh = await E.linesOf(w);                                         // after the carried / dropped numbers were written
    const rec = Ln.tripRecord({ week: w, lines: fresh, products, date: today(), moved }), { week, completed, ...record } = rec;
    await t.put('shopWeeks', String(w), { week: w, completed: true, completedAt: today(), planned: rec.planned, actual: rec.actual, record });
    // learn the aisle order of each store from the order of the ticks
    const ticks = fresh.filter((x) => x.boughtTs).map((x) => ({ store: Ln.itemStore(x, products), section: Aisle.sectionOf(Ln.itemCategory(x, products)), ts: x.boughtTs })), aisle = { ...(s.aisle || {}) };
    for (const st of [...new Set(ticks.map((k) => k.store))]) aisle[st] = Aisle.learn(aisle[st] || [], ticks.filter((k) => k.store === st));
    const next = await E.activeWeekAfter(w); await t.put('settings', 'grocery', { aisle, activeWeek: next }); await E.ensureWeek(next);
    emit('shop.weekCompleted', { week: w, actual: rec.actual });
    return t.done(Cy.weekLabel(w) + ' completed — saved to History', { week: w, actual: rec.actual, record });
  }
  X.activeWeekAfter = async (w) => { const s = await E.settings(), ws = await E.weeks(); return Cy.shoppingWeek(s.startDate, today(), (k) => k === w || ws.some((x) => x.week === k && x.completed)); };
  X.finishTrip = (w) => once('finish ' + w, async () => { if ((await X.remainder(w)).length) return { needsReview: true, remainder: await X.remainder(w) }; return finish(journal.tx('finish trip'), w, []); });
  X.resetWeek = async (w, { keepRecord = false } = {}) => {
    const t = journal.tx('reset week'), products = await E.products(), pantry = await E.pantryMap();
    for (const x of await E.linesOf(w)) {
      const p = x.productId ? products.find((q) => q.id === x.productId) : null, fx = Ln.unbuyEffect({ line: x, product: p, inv: pantry[x.productId] });
      if (fx.delta) await E.move({ productId: x.productId, delta: fx.delta, reason: 'trip', sourceKind: 'shopLine-reset', sourceId: x.id, t });
      await t.del('pantryMoves', x.id + '_' + x.productId); const { id, ...d } = Ln.resetLine(x); await t.put('shopLines', id, { ...d, boughtAt: null, boughtTs: null });
    }
    await t.put('shopWeeks', String(w), { completed: false, ...(keepRecord ? {} : { record: null }) });
    await t.put('settings', 'grocery', { activeWeek: await X.activeWeekAfter(0) });
    return t.done(Cy.weekLabel(w) + ' reset');
  };
  X.deleteRecord = (w) => X.resetWeek(w);
  X.clearHistory = async () => { const t = journal.tx('clear history'); for (const h of await X.history()) await t.put('shopWeeks', String(h.week), { record: null }); return t.done('History cleared'); };
  X.refreshRecord = async (w) => {
    const hdr = await weekHeader(w); if (!hdr.record) return { error: 'No record for this week yet — complete the trip first' };
    const rec = Ln.tripRecord({ week: w, lines: await E.linesOf(w), products: await E.products(), date: hdr.record.date, moved: hdr.record.moved || [] }), { week, completed, ...record } = rec, t = journal.tx('refresh');
    await t.put('shopWeeks', String(w), { record: { ...hdr.record, planned: record.planned, actual: record.actual, lines: record.lines } }); return t.done('Record refreshed');
  };
  X.history = async (filter = '') => T.historyFilter(T.history(await E.weeks()), filter);
  X.historyMetrics = async () => T.historyMetrics(T.history(await E.weeks()));
  X.setStart = async (v) => { if (!v) return { error: 'Pick a date' }; const s = await E.settings(), t = journal.tx('start'), d = daysBetween(s.startDate, v);   // saved cycles move with the first week, as the old plan did
    await t.put('settings', 'grocery', { startDate: v, activeWeek: Cy.shoppingWeek(v, today(), () => false), ...(Array.isArray(s.cycles) && d ? { cycles: s.cycles.map((c) => ({ ...c, start: c.start ? addDays(c.start, d) : c.start })) } : {}) }); return t.done('Cycle start changed'); };
  X.setBudget = async (v) => { const t = journal.tx('budget'); await t.put('settings', 'grocery', { weeklyBudget: T.setBudget(v) }); return t.done('Budget saved'); };
  X.budget = async () => {
    const s = await E.settings(), products = await E.products(), cur = Cy.currentWeek(s.startDate, today()), all = await E.linesFrom(Math.max(1, cur - 8));
    const linesOf = (w) => { const have = all.filter((x) => x.week === w); return have.length ? have : E.weekPlan(w, s, products); };
    return { ...T.budgetSummary({ today: today(), startDate: s.startDate, weeklyBudget: s.weeklyBudget, currentWeek: cur, linesOf, products }), recent: T.recentPurchases(all, products) };
  };
  return X;
}
