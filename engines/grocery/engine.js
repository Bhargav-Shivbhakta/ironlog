// The Grocery engine: ONE catalogue (`products`), ONE pantry (`pantry` + `pantryMoves`), weeks (`shopWeeks`), lines (`shopLines`) and `settings/grocery`.
// Every item is its own record, so two phones ticking at once never lose a tick; stock only changes by increment, with a move record beside it (DATA-MODEL 3.3).
// createGrocery({store, bus, today, now, rand}) -> reads, writes and the events product.saved, pantry.moved, stock.low, shop.lineAdded, shop.lineBought, shop.weekCompleted.
import { createJournal, strip } from './tx.js';
import { createTrips } from './engine-trips.js';
import { createViews } from './engine-views.js';
import { createApi } from './engine-api.js';
import { createCycles } from './g10-cycles.js';
import { cyclesFromSettings, weekFromCycles } from './cycles.js';
import { createSmart } from './smart.js';
import { createStaples } from './staples.js';
import { createStores } from './stores.js';
import { createUseUp, createLunch } from './useup.js';
import * as Ln from './lines.js';
import * as P from './pantry.js';
import * as Cat from './catalogue.js';
import * as Cy from './cycle.js';
import { statusOf, pantryFull, pantryStatus, round, num } from './units.js';
import { defaultExpiry } from './expiry.js';
import { addDays } from '../time/civil.js';

export const DEFAULT_SETTINGS = { activeWeek: 1, weeklyBudget: 150, cycle: {}, everyWeek: [], aisle: {}, country: 'US', catalogVersion: 4, loyalty: [], cycleLength: 8, currency: '$' };

export function createGrocery({ store, bus, today, now = Date.now, rand = Math.random }) {
  const emit = (type, data) => bus && bus.emit(type, data);
  const journal = createJournal(store);
  const E = { store, journal, today, emit, now, rand, hooks: { restock: () => true } };   // hooks: the automations switch parts off (AUT-035)
  const wh = (w) => [['week', '==', w]];

  // ---- reads ----
  E.settings = async () => {
    const s = await store.get({ kind: 'settings', id: 'grocery', owner: null });
    const out = { ...DEFAULT_SETTINGS, startDate: Cy.nextSaturday(today()), ...(s ? strip(s) : {}) }; Cy.setCycleLength(out.cycleLength); return out;
  };
  E.saveSettings = async (patch) => { await store.create('settings', patch, { id: 'grocery', owner: null }); return E.settings(); };
  E.products = async () => (await store.query('products', [])).map(({ id, ...d }) => ({ id, ...strip(d) }));
  E.product = async (id) => (await E.products()).find((p) => p.id === id) || null;
  E.pantryMap = async () => Object.fromEntries((await store.query('pantry', [])).map((r) => [r.id, strip(r)]));
  E.moves = async () => (await store.query('pantryMoves', [])).map((r) => ({ id: r.id, ...strip(r) }));
  E.linesOf = async (w) => (await store.query('shopLines', wh(w))).map((r) => ({ id: r.id, ...strip(r) })).sort((a, b) => (a.ord ?? 1e6) - (b.ord ?? 1e6) || a.id.localeCompare(b.id));
  E.allLines = async () => (await store.query('shopLines', [])).map((r) => ({ id: r.id, ...strip(r) }));   // every line ever: only for export and backup (hot paths use the windowed reads below)
  // windowed reads (perf report 4.7): the price book, recents and spend never read the whole history
  const rows = (q) => q.map((r) => ({ id: r.id, ...strip(r) }));
  E.linesFrom = async (week) => rows(await store.query('shopLines', [['week', '>=', week]]));
  E.boughtSince = async (date) => rows(await store.query('shopLines', [['boughtAt', '>=', date]]));
  E.linesOfProduct = async (pid) => rows(await store.query('shopLines', [['productId', '==', pid]]));
  E.weeks = async () => (await store.query('shopWeeks', [])).map((r) => ({ id: r.id, ...strip(r) }));
  E.line = async (id) => { const r = await store.get({ kind: 'shopLines', id }); return r && !r.deleted ? { id, ...strip(r) } : null; };

  // what a week gets from the cycles (the old week plan is read as cycles until the first cycle is saved)
  E.weekPlan = (w, s, products) => weekFromCycles(w, cyclesFromSettings(s), s.startDate, products);
  // A week exists once it is first opened: from the eight-week cycle, with fixed ids (so a resend or a second phone makes the same lines).
  E.ensureWeek = async (w, o = {}) => {
    w = Math.max(1, +w || 1); const have = await store.get({ kind: 'shopWeeks', id: String(w) });
    if (have && !have.deleted) return { header: { id: String(w), ...strip(have) }, lines: await E.linesOf(w) };
    const s = await E.settings(), products = await E.products(), lines = E.weekPlan(w, s, products);
    const ops = [{ op: 'create', kind: 'shopWeeks', id: String(w), data: { week: w, completed: false } }, ...lines.map(({ id, ...d }, i) => ({ op: 'create', kind: 'shopLines', id, data: { ...d, ord: i } }))];
    // view only (the household's list is not mine to change): the week is shown as it would be made, and whoever may change it makes it
    let stored = !o.preview && !(store.householdWritable && !store.householdWritable('shopWeeks', String(w)));
    if (stored) try { await store.batch(ops); } catch (e) { if (e.code !== 'permission-denied') throw e; stored = false; }
    return { header: { id: String(w), week: w, completed: false }, lines: lines, stored };
  };
  E.activeWeek = async () => { const s = await E.settings(), ws = await E.weeks(); return Cy.shoppingWeek(s.startDate, today(), (w) => ws.some((x) => x.week === w && x.completed)); };

  // ---- the catalogue (one list) ----
  E.saveProduct = async (form, id) => {
    const r = Cat.productFromForm(id || 'p-' + now().toString(36) + Math.floor(rand() * 1e4).toString(36), form); if (r.error) return { error: r.error };
    const t = journal.tx('product'); await t.put('products', r.product.id, strip(r.product)); emit('product.saved', { productId: r.product.id });
    return { ...t.done(id ? 'Product saved' : 'Product added'), product: r.product };
  };
  E.removeProduct = async (id) => {
    const t = journal.tx('delete product'), p = await E.product(id); if (!p) return { error: 'No such product' };
    for (const x of await E.linesOfProduct(id)) { const { id: lid, ...d } = Ln.detachLine(x, p); await t.put('shopLines', lid, d); }
    await t.del('pantry', id); await t.del('products', id); return t.done('Product deleted');
  };

  // ---- the pantry (one record per product) ----
  // A stock change: the increment and its move record go in together. delta is clamped so stock never goes below zero.
  E.move = async ({ productId, delta, reason = 'manual', sourceKind = 'manual', sourceId = null, t = null }) => {
    if (store.householdWritable && !store.householdWritable('pantry', productId)) return null;      // view only: my own meal does not move the household's stock
    const own = !t; t = t || journal.tx('stock'); const p = await E.product(productId), cur = await store.get({ kind: 'pantry', id: productId }), inv = cur && !cur.deleted ? strip(cur) : null;
    const d = round(P.clampMove(inv, delta), 3); if (!d) return null;
    const sid = sourceId || 'm' + now().toString(36) + Math.floor(rand() * 1e5).toString(36);
    if (!inv) await t.put('pantry', productId, { productId, location: p ? p.store : '', expiry: '', lastPurchased: null });
    const before = (inv && inv.onHand) || 0, after = round(before + d, 2);
    await t.inc('pantry', productId, 'onHand', d); await t.put('pantry', productId, { status: statusOf({ onHand: after }, p) });
    await t.put('pantryMoves', sid + '_' + productId, { productId, delta: d, reason, sourceKind, sourceId: sid, date: today() });
    emit('pantry.moved', { productId, delta: d, reason });
    const was = statusOf({ onHand: before }, p), now2 = statusOf({ onHand: after }, p);
    if ((now2 === 'low' || now2 === 'finished') && was !== now2 && was !== 'finished') emit('stock.low', { productId });
    return own ? t.done('Stock changed') : { delta: d, after };
  };
  E.assumeFull = async (pid) => { const p = await E.product(pid); if (!p) return { error: 'No such product' }; const t = journal.tx('count'); await t.put('pantry', pid, { ...P.assumeFull(p), productId: pid }); return t.done(p.name + ' counted as a full package'); };
  E.editPantry = async (pid, key, value) => {
    const p = await E.product(pid), cur = (await E.pantryMap())[pid] || null, e = P.edit(cur, p, key, value), t = journal.tx('pantry');
    if (key === 'onHand') { const d = e.inv.onHand - ((cur && cur.onHand) || 0); await E.move({ productId: pid, delta: d, reason: 'manual', t }); }
    else await t.put('pantry', pid, { productId: pid, [key]: value });
    return t.done(p ? p.name + ' updated' : 'Updated');
  };
  // Diet, Skin and the water link all come through here: one use of stock with an id that names the one event (a resend takes nothing twice)
  E.use = async ({ productId, qty, reason, sourceKind, sourceId }) => {
    if (await store.get({ kind: 'pantryMoves', id: sourceId + '_' + productId })) return null;
    return E.move({ productId, delta: -Math.abs(qty), reason, sourceKind, sourceId });
  };

  // ---- lines ----
  E.addLine = async ({ productId = null, name = '', store: shop = 'Other', category = 'food', qty = 1, price = 0, substitute = '', week = null, source = null, id = null }) => {
    const w = week || (await E.settings()).activeWeek || (await E.activeWeek()), p = productId ? await E.product(productId) : null;
    await E.ensureWeek(w); const t = journal.tx('add item'), lid = id || 'custom-' + now().toString(36) + Math.floor(rand() * 1e5).toString(36);
    const line = Ln.newLine({ week: w, productId: productId || null, ...(p ? {} : { name, store: shop, category }), plannedQty: num(qty) || 1, unitPrice: num(price) || (p ? p.price : 0), source: source || (p && substitute ? 'substitute' : 'custom'), ...(p && substitute ? { substituteName: substitute } : {}) });
    const dup = p && source && (await E.linesOf(w)).find((x) => x.productId === p.id && Ln.remaining(x) > 0);
    if (dup) return { msg: p.name + ' is already on the list', canUndo: false, line: dup };
    await t.put('shopLines', lid, line); emit('shop.lineAdded', { lineId: lid, productId: productId || null });
    return { ...t.done('Added ' + (p ? p.name : name).toLowerCase()), line: { id: lid, ...line } };
  };
  // one number on a line; buying puts the stock in (and takes it back out when the number goes down)
  // key may be a list of [key, value] pairs: one transaction, so one Undo puts everything back (A8)
  E.editLine = async (id, key, value, o = {}) => {
    const x = await E.line(id); if (!x) return { error: 'That item is gone' };
    const many = Array.isArray(key), pairs = many ? key : [[key, value]]; if (many) o = value || {};
    const t = journal.tx('edit item'); let line = x, log = false;
    for (const [k, v] of pairs) { const e = Ln.editLine(line, k, v); line = e.line; log = log || e.logPurchase; }
    await t.put('shopLines', id, strip(line));
    if (log) {
      const p = x.productId ? await E.product(x.productId) : null, mv = await store.get({ kind: 'pantryMoves', id: id + '_' + x.productId }), old = mv && !mv.deleted ? mv.qty || 0 : 0;
      const inv = (await E.pantryMap())[x.productId], fx = Ln.buyEffect({ line, product: p, inv, oldQty: old, today: today() });
      const patch = { boughtAt: fx.purchase ? today() : null, ...(line.purchasedQty > 0 && o.ts ? { boughtTs: o.ts } : {}) }; await t.put('shopLines', id, patch);
      if (x.productId && fx.inv && E.hooks.restock()) {
        const pat = { productId: x.productId, lastPurchased: fx.inv.lastPurchased ?? null, location: (inv && inv.location) || (p && p.store) || '' };
        if (p && line.purchasedQty > 0 && !(inv && inv.expiry)) { pat.expiry = defaultExpiry(p, today()); pat.expiryEstimated = true; }
        await t.put('pantry', x.productId, pat); await E.move({ productId: x.productId, delta: fx.delta, reason: 'trip', sourceKind: 'shopLine', sourceId: id, t }).catch(() => null);
        if (fx.purchase) await t.put('pantryMoves', id + '_' + x.productId, { productId: x.productId, delta: round((line.purchasedQty || 0) * (p ? p.purchaseQty || 1 : 1), 3), qty: line.purchasedQty, reason: 'trip', sourceKind: 'shopLine', sourceId: id, date: today() });
        else await t.del('pantryMoves', id + '_' + x.productId);
      }
      if (pairs.some(([k]) => k === 'purchasedQty') && Ln.isBought(line)) emit('shop.lineBought', { lineId: id, productId: x.productId || null });
    }
    return t.done('Saved', { line: { ...line, id } });
  };
  Object.assign(E, createTrips(E, { Ln, P, Cy, Cat }), createViews(E, { Ln, P, Cy, Cat }), createApi(E, { Ln }));
  Object.assign(E, { cycles: createCycles(E), smart: createSmart(E), staples: createStaples(E), stores: createStores(E), useUp: createUseUp(E), lunch: createLunch(E) });
  return E;
}
