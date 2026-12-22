'use strict';
// Grocery: apps/grocery-v4/data/modernState (the whole app in one document) + apps/grocery-v4/data/inventory (its pantry copy) ->
// household products, pantry, shopWeeks, shopLines, pantryMoves and settings/grocery, all owner null. Uses the NEW Grocery engine's
// own one-time import (engines/grocery/legacy.js fromLegacy + toRecords), so a record is exactly what the app's importLegacy writes.
// The cycle and product defaults that the old app kept in code come from apps/grocery.html (grocery-code.js). E = the legacy module.
const path = require('path');
const { pathToFileURL } = require('url');
const { payload, derivedId } = require('./util');
const { groceryCode } = require('./grocery-code');

const loadGrocery = () => import(pathToFileURL(path.join(__dirname, '..', '..', 'engines', 'grocery', 'legacy.js')).href);
const MODERN = 'apps/grocery-v4/data/modernState', INVENTORY = 'apps/grocery-v4/data/inventory';
const okId = (id) => typeof id === 'string' && /^[^/]{1,300}$/.test(id) && id !== '.' && id !== '..' && !/^__.*__$/.test(id);

function convertGrocery(docs, ctx, s, E, code = groceryCode()) {
  const modern = payload(docs[MODERN]); if (!modern || typeof modern !== 'object') return;
  const inv = payload(docs[INVENTORY]);
  const imp = E.fromLegacy(modern, inv && typeof inv === 'object' ? inv : null, { schedule: code.schedule, everyWeek: code.everyWeek, defaults: code.defaults, macros: code.macros });
  if (imp.conflicts.length) s.report('pantryCopyDiffers', imp.conflicts.length);
  const lineKeys = new Set(Object.entries(modern.weeks || {}).flatMap(([w, wk]) => (wk.items || []).map((x) => w + ':' + x.id)));
  const orphan = (modern.purchaseLog || []).filter((l) => !lineKeys.has(l.key)).length; if (orphan) s.report('groceryPurchaseLogWithoutLine', orphan);   // its qty and price already sit on the lines
  if (modern.budget === 0) s.report('groceryBudgetZeroBecomes150');                // modernState wins (the engine's rule)
  const H = 'households/' + ctx.hid, seen = {};
  E.toRecords(imp).forEach((r, i) => {
    let id = String(r.id);
    const key = r.kind + '/' + id;
    if (!okId(id) || seen[key]) { s.report(okId(id) ? 'groceryIdTwice' : 'groceryBadId'); id = derivedId(MODERN + '#' + r.kind, i); }
    seen[r.kind + '/' + id] = true;
    s.put(H + '/' + r.kind + '/' + id, null, ctx.pivot, r.data, MODERN + '#' + r.kind + '/' + r.id + (r.kind === 'shopLines' ? '@' + r.data.week : ''));      // a line id can repeat across weeks
  });
}

// Old-side numbers for the verify step, from the old documents themselves (not from the engine): counts and quantity totals, and the
// money totals (cents; compared, never printed).
function groceryOld(docs) {
  const m = payload(docs[MODERN]) || {}, inv = payload(docs[INVENTORY]) || {}, pantry = Object.assign({}, inv, m.inventory || {});
  const lines = Object.values(m.weeks || {}).flatMap((w) => w.items || []);
  const cents = (x) => Math.round((Number(x) || 0) * 100), sum = (a, f) => a.reduce((n, x) => n + f(x), 0);
  return {
    counts: { products: (m.products || []).length, pantry: Object.keys(pantry).length, shopWeeks: Object.keys(m.weeks || {}).length, shopLines: lines.length, pantryMoves: (m.stockLog || []).length, settings: 1 },
    qty: { onHand: sum(Object.values(pantry), (p) => Number((p || {}).onHand) || 0), planned: sum(lines, (l) => Number(l.plannedQty) || 0), bought: sum(lines, (l) => Number(l.purchasedQty) || 0), moved: sum(m.stockLog || [], (e) => Math.abs(Number(e.delta) || 0)) },
    money: { prices: sum(m.products || [], (p) => cents(p.price)), actual: sum(lines, (l) => cents(l.actualPrice)), unit: sum(lines, (l) => cents(l.unitPrice)), budget: cents(m.budget || 150) },
  };
}
function groceryNew(out) {
  const by = (k) => Object.keys(out).filter((p) => new RegExp('^households/[^/]+/' + k + '/').test(p)).map((p) => out[p]);
  const cents = (x) => Math.round((Number(x) || 0) * 100), sum = (a, f) => a.reduce((n, x) => n + f(x), 0), lines = by('shopLines'), st = by('settings')[0] || {};
  return {
    counts: { products: by('products').length, pantry: by('pantry').length, shopWeeks: by('shopWeeks').length, shopLines: lines.length, pantryMoves: by('pantryMoves').length, settings: by('settings').length },
    qty: { onHand: sum(by('pantry'), (p) => Number(p.onHand) || 0), planned: sum(lines, (l) => Number(l.plannedQty) || 0), bought: sum(lines, (l) => Number(l.purchasedQty) || 0), moved: sum(by('pantryMoves'), (e) => Math.abs(Number(e.delta) || 0)) },
    money: { prices: sum(by('products'), (p) => cents(p.price)), actual: sum(lines, (l) => cents(l.actualPrice)), unit: sum(lines, (l) => cents(l.unitPrice)), budget: cents(st.weeklyBudget) },
  };
}
// Grocery 10: the old plan setting (cycle, everyWeek, cycleLength) as free cycles. Copy-only: the old fields stay, so the old app still reads them,
// and a settings record that already has cycles is returned as it is. C = engines/grocery/cycles.js.
const loadCycles = () => import(pathToFileURL(path.join(__dirname, '..', '..', 'engines', 'grocery', 'cycles.js')).href);
const convertCycles = (settings, C) => ({ ...settings, cycles: JSON.parse(JSON.stringify(C.cyclesFromSettings(settings))) });
module.exports = { convertGrocery, groceryOld, groceryNew, loadGrocery, loadCycles, convertCycles, MODERN, INVENTORY };
