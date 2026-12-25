// Read models and hand-offs of the Grocery engine: overview, pantry rows, price book, use-first, aisle order, lists from the plan, export, allergen checks, the Diet inventory adapter, the old-data import.
import { priceBook, cheaperElsewhere } from './pricebook.js';
import { useFirst, expiredStock } from './expiry.js';
import { listFromPlan } from './planlist.js';
import { linesCsv, pantryCsv } from './csv.js';
import { checkList, checkForPeople } from './allergens.js';
import { fromLegacy, toRecords } from './legacy.js';
import { startFrom } from './starter.js';
import * as Aisle from './aisle.js';
import { parseItems, matchItem } from './addtext.js';
import { toPurchase, round, pantryStatus, pantryFull } from './units.js';
import * as T from './trips.js';
import { addDays } from '../time/civil.js';
import { receiptSteps } from './receipts.js';
import { substitutes } from './substitutes.js';
import { matchOffers, newCard, validCard } from './offers.js';
import { planPantryPhoto, photoSteps } from './pantryphoto.js';

export function createViews(E, { Ln, P, Cy, Cat }) {
  const V = {}, { journal, today, store } = E;
  V.overview = async () => {
    const s = await E.settings(), w = await E.activeWeek(), products = await E.products(), { lines } = await E.ensureWeek(w, { preview: true });
    const nextWeeks = []; for (const n of [w + 1, w + 2, w + 3]) nextWeeks.push({ week: n, lines: (await E.ensureWeek(n, { preview: true })).lines });
    const hist = (await E.weeks()).some((x) => x.week === w && x.record);
    return { week: w, range: Cy.weekRange(s.startDate, w), label: Cy.weekLabel(w), ...T.overview({ lines, products, today: today(), nextWeeks }), hasRecord: hist, budget: s.weeklyBudget, lines, products };
  };
  V.pantryRows = async (filter) => { const s = await E.settings(); return P.rows({ products: await E.products(), pantry: await E.pantryMap(), moves: await E.moves(), boundary: Cy.cycleBoundaryDate(s.startDate, s.activeWeek), today: today(), filter }); };
  const BOOK_DAYS = 400;   // the price book looks back about a year
  V.priceBook = async () => priceBook(await E.boughtSince(addDays(today(), -BOOK_DAYS)), await E.products());
  V.cheaper = async (productId, store) => cheaperElsewhere(priceBook(await E.linesOfProduct(productId), await E.products()), productId, store);
  V.useFirst = async (days = 3) => useFirst({ products: await E.products(), pantry: await E.pantryMap(), today: today(), days });
  V.wasteCandidates = async () => expiredStock({ products: await E.products(), pantry: await E.pantryMap(), today: today(), wasteLogged: new Set((await E.moves()).filter((m) => m.reason === 'waste').map((m) => m.productId + '@' + m.expiry)) });
  // throw out expired stock: a waste move (in money in the weekly card) and the stock goes to zero
  V.logWaste = async (productId) => {
    const c = (await V.wasteCandidates()).find((x) => x.product.id === productId); if (!c) return { error: 'Nothing expired' };
    const t = journal.tx('waste'); await E.move({ productId, delta: -c.onHand, reason: 'waste', sourceKind: 'waste', sourceId: 'waste-' + today() + '-' + productId, t });
    await t.put('pantryMoves', 'waste-' + today() + '-' + productId + '_' + productId, { productId, delta: -c.onHand, reason: 'waste', sourceKind: 'waste', sourceId: 'waste-' + today() + '-' + productId, date: today(), expiry: c.expiry, value: c.value });
    return t.done(c.product.name + ' thrown out · ' + '$' + c.value.toFixed(2));
  };
  V.wasteTotal = async (days = 28) => { const from = Cy.addDays(today(), -days); return round((await E.moves()).filter((m) => m.reason === 'waste' && m.date >= from).reduce((s, m) => s + (m.value || 0), 0), 2); };
  V.aisleOrder = async (storeName) => E.stores.order(storeName);
  // lines of a week in the order of that store's shelves
  V.sortedLines = async (lines, products, storeName) => Aisle.sortBySection(lines, await V.aisleOrder(storeName), (x) => Aisle.sectionOf(Ln.itemCategory(x, products)));
  // the meal plan builds the list (AUT-033): needs from Diet; returns the proposal, `addPlan` writes it
  V.fromPlan = async (needs) => { const w = (await E.settings()).activeWeek; return listFromPlan({ needs, products: await E.products(), pantry: await E.pantryMap(), weekLines: (await E.ensureWeek(w, { preview: true })).lines }); };
  V.addPlan = async (rows) => { const w = (await E.settings()).activeWeek; await E.ensureWeek(w); const t = journal.tx('plan'); let n = 0; const products = await E.products();
    for (const r of rows) { const p = products.find((q) => q.id === r.productId); const line = { ...P.autoLine(p, w, 'plan'), plannedQty: r.qty }; delete line.id; await t.put('shopLines', 'plan-' + w + '-' + p.id, line); n++; E.emit('shop.lineAdded', { lineId: 'plan-' + w + '-' + p.id, productId: p.id }); }
    return t.done(n + ' items added from your plan'); };
  // typing: "milk, eggs 2" -> items matched to the catalogue
  V.addText = async (text) => { const products = await E.products(), t = journal.tx('add text'); const items = parseItems(text).map((i) => matchItem(i, products)); const out = [];
    for (const it of items) out.push(await E.addLine(it.product ? { productId: it.product.id, qty: it.qty } : { name: it.name, qty: it.qty }));
    return { msg: 'Added ' + out.length + (out.length === 1 ? ' item' : ' items'), canUndo: false, lines: out.map((o) => o.line).filter(Boolean) }; };
  V.recents = async (limit = 6) => { const products = await E.products(), all = await E.boughtSince(addDays(today(), -91)), n = {};      // the last 13 weeks of what was bought (an indexed read; the week window read every line when no cycle start was set: hotpaths 2026-12-25)
    for (const x of all) if (x.productId) n[x.productId] = (n[x.productId] || 0) + 1; return products.filter((p) => n[p.id]).sort((a, b) => n[b.id] - n[a.id]).slice(0, limit); };
  V.exportLines = async () => { const products = await E.products(); return linesCsv(await E.allLines(), (x) => Ln.itemName(x, products), (x) => Ln.itemStore(x, products)); };
  V.exportPantry = async () => { const products = await E.products(), pantry = await E.pantryMap(); return pantryCsv(products.filter((p) => pantry[p.id]).map((p) => ({ product: p.name, on_hand: pantry[p.id].onHand, unit: p.purchaseUnit, location: pantry[p.id].location, use_by: pantry[p.id].expiry || '' }))); };
  V.exportJson = async () => ({ products: await E.products(), pantry: await E.pantryMap(), weeks: await E.weeks(), lines: await E.allLines(), settings: await E.settings() });
  // allergens: the list and one product checked for the household (every member counts)
  V.allergyCheck = async (people, week) => { const w = week || (await E.settings()).activeWeek, products = await E.products(); return checkList((await E.ensureWeek(w, { preview: true })).lines, products, people, (x) => Ln.itemName(x, products)); };
  V.productCheck = async (productId, people) => checkForPeople(await E.product(productId), people);
  V.starter = async (country, choices) => { const t = journal.tx('starter'), rows = startFrom(country, choices, today()); for (const r of rows) { const { id, ...p } = r.product; await t.put('products', id, p); await t.put('pantry', id, { ...r.inv, productId: id }); } await t.put('settings', 'grocery', { country }); return t.done(rows.length + ' items counted'); };
  // The one-time import of the old two-copy data (DUP-7, DUP-8). Returns what it wrote and where the copies disagreed.
  V.importLegacy = async (modern, inventoryDoc, cfg) => { const imp = fromLegacy(modern, inventoryDoc, cfg), recs = toRecords(imp);
    await store.batch(recs.map((r) => ({ op: 'create', kind: r.kind, id: r.id, data: r.data, ...(r.kind === 'settings' ? { owner: null } : {}) }))); return { counts: imp.counts, conflicts: imp.conflicts }; };
  // What Diet sees: the same {products, inventory, stockLog, weeks, activeWeek} it always read, built from the one model; what Diet writes back becomes stock moves.
  V.dietInventory = (sourceOf = () => 'diet-' + E.now().toString(36)) => ({
    async read() { const s = await E.settings(), products = await E.products(), pantry = await E.pantryMap(), w = s.activeWeek, lines = (await E.ensureWeek(w, { preview: true })).lines;
      const inventory = Object.fromEntries(Object.entries(pantry).map(([k, v]) => [k, { ...v, status: pantryStatus(v.onHand || 0, pantryFull(v.onHand || 0, (products.find((p) => p.id === k) || {}).purchaseQty || 1)) }]));
      return { products, inventory, stockLog: [], weeks: { [w]: { items: lines } }, activeWeek: w }; },
    async write(g) { const cur = await E.pantryMap(), src = sourceOf();
      for (const [pid, inv] of Object.entries(g.inventory || {})) { const d = round((inv.onHand || 0) - ((cur[pid] || {}).onHand || 0), 3); if (d) await E.move({ productId: pid, delta: d, reason: 'meal', sourceKind: 'diet', sourceId: src }); } },
  });
  // a receipt, after Confirm (receipts.js planReceipt/receiptSteps): prices and stock go in as one action with one Undo
  V.applyReceipt = (plan) => journal.group('Receipt added', async () => {
    let n = 0;
    for (const st of receiptSteps(plan)) {
      if (st.op === 'buy') { await E.editLine(st.lineId, 'purchasedQty', st.qty, { ts: E.now() }); await E.editLine(st.lineId, 'actualPrice', st.price); }
      else { const r = await E.addLine({ productId: st.productId || null, name: st.name, store: st.store, qty: st.qty, price: st.price }); if (r.line) { await E.editLine(r.line.id, 'purchasedQty', st.qty, { ts: E.now() }); await E.editLine(r.line.id, 'actualPrice', st.price); } }
      n++;
    }
    return { msg: n + ' items from the receipt' + (plan.total != null ? ' · $' + plan.total.toFixed(2) : ''), canUndo: true, count: n };
  });
  // ---- substitutions: allergen-safe and budget-aware; swapping is one Undo ----
  V.substitutesFor = async (lineId, people = []) => {
    const x = await E.line(lineId); if (!x || !x.productId) return []; const products = await E.products(), s = await E.settings(), lines = (await E.ensureWeek(x.week, { preview: true })).lines;
    const left = s.weeklyBudget - Ln.plannedCost(lines, products), recent = new Set((await E.boughtSince(addDays(today(), -BOOK_DAYS))).filter((l) => l.productId && l.purchasedQty > 0).map((l) => l.productId));
    return substitutes({ product: products.find((p) => p.id === x.productId), qty: Ln.openQty(x), products, people, budgetLeft: left, recent, onList: new Set(lines.map((l) => l.productId)) });
  };
  V.swapLine = (lineId, productId) => journal.group('Swapped', async () => {
    const x = await E.line(lineId), p = await E.product(productId); if (!x || !p) return { error: 'That item is gone' }; if ((x.purchasedQty || 0) > 0) return { error: 'Already bought: untick it first' };
    const was = await E.product(x.productId), qty = Ln.openQty(x); await E.removeLine(lineId); await E.addLine({ productId, qty, week: x.week });
    return { msg: (was ? was.name : 'Item') + ' swapped for ' + p.name, canUndo: true };
  });
  // ---- loyalty cards (typed in by the person, kept in the household settings) and offers matched to the list ----
  V.cards = async () => (await E.settings()).loyalty || [];
  V.saveCard = async (card) => { const c = newCard({ id: card.id || 'card-' + E.now().toString(36), ...card }), bad = validCard(c); if (bad) return { error: bad }; const cur = await V.cards(), next = [...cur.filter((x) => x.id !== c.id), c];
    const t = journal.tx('card'); await t.put('settings', 'grocery', { loyalty: next }); return t.done('Card saved'); };
  V.removeCard = async (id) => { const t = journal.tx('card'); await t.put('settings', 'grocery', { loyalty: (await V.cards()).filter((x) => x.id !== id) }); return t.done('Card removed'); };
  V.offersFor = async (offers) => { const s = await E.settings(); return matchOffers(offers, await E.products(), s.loyalty || [], today(), (await E.ensureWeek(s.activeWeek, { preview: true })).lines); };
  // ---- fridge / pantry photo: proposal in, counted on Confirm (one Undo) ----
  V.planPantryPhoto = async (items) => planPantryPhoto(items, await E.products());
  V.applyPantryPhoto = (rows) => journal.group('Pantry counted', async () => { let n = 0; for (const st of photoSteps(rows)) { await E.editPantry(st.productId, 'onHand', st.onHand); n++; } return { msg: n + ' item' + (n === 1 ? '' : 's') + ' counted from the photo', canUndo: true, count: n }; });
  V.undo = () => journal.undo();
  V.canUndo = () => journal.canUndo();
  return V;
}
