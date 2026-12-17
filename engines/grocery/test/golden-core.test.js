// Golden: the pure Grocery modules give the same answers as the live apps/grocery.html on the same inputs. Made-up data; the live catalogue is read at test time.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { groceryBox, liveCatalogue, haveLive } from './live.js';
import { rng, ZONES } from './fixtures.js';
import * as U from '../units.js';
import * as C from '../cycle.js';
import * as Ln from '../lines.js';
import * as P from '../pantry.js';
import * as Cat from '../catalogue.js';

const opt = { skip: !haveLive };
export let checks = 0;
const same = (a, b, m) => { checks++; assert.deepEqual(JSON.parse(JSON.stringify(a ?? null)), JSON.parse(JSON.stringify(b ?? null)), m); };
const clone = (x) => JSON.parse(JSON.stringify(x));
const catalog = () => { const L = groceryBox(); return { L, ...liveCatalogue(L) }; };
// the live schedule [[pid,qty]] as the data form [{p,q}]
const asCycle = (s) => Object.fromEntries(Object.entries(s).map(([k, v]) => [k, v.map(([p, q]) => ({ p, q }))]));
const asEvery = (tj) => tj.map(([p, q]) => ({ p, q }));

function randomLine(r, products, i, w = 1) {
  const planned = Math.floor(r() * 6), carried = r() < 0.2 ? Math.floor(r() * 3) : 0, dismissed = r() < 0.15 ? Math.floor(r() * 2) : 0, p = r() < 0.85 ? products[Math.floor(r() * products.length)] : null;
  const ln = { id: 'line-' + w + '-' + i, productId: p ? p.id : null, plannedQty: planned, purchasedQty: r() < 0.5 ? 0 : Math.floor(r() * (planned + 2)), unitPrice: r() < 0.1 ? 0 : Math.round(r() * 3000) / 100, actualPrice: r() < 0.4 ? Math.round(r() * 3000) / 100 : null, carriedQty: carried, dismissedQty: dismissed, source: 'custom' };
  if (!p) { ln.name = 'Thing ' + i; ln.store = r() < 0.5 ? 'Corner shop' : undefined; ln.category = r() < 0.5 ? 'household' : undefined; }
  return ln;
}
const baseState = (c, extra = {}) => ({ version: 2, startDate: '2026-12-12', activeWeek: 1, budget: 150, products: clone(c.products), weeks: {}, inventory: {}, history: [], purchaseLog: [], stockLog: [], ...extra });

test('golden units: status and full package, many amounts', opt, () => {
  const { L } = catalog(), r = rng(1);
  for (let i = 0; i < 3000; i++) {
    const on = [0, null, undefined, -3, r() * 40, Math.round(r() * 40)][Math.floor(r() * 6)], pkg = [0, undefined, 0.5, 1, 2, 3.5, 12, 60][Math.floor(r() * 8)];
    same(U.pantryFull(on, pkg), L.pantryFull(on, pkg)); const full = U.pantryFull(on, pkg); same(U.pantryStatus(on, full), L.pantryStatus(on, full), on + '/' + full);
  }
  for (const [on, full] of [[0, 1], [0.15, 1], [0.151, 1], [0.4, 1], [0.65, 1], [0.9, 1], [0.91, 1], [1, 1], [5, 0]]) same(U.pantryStatus(on, full), L.pantryStatus(on, full));
  console.log('units checks', checks);
});

test('golden calendar: week numbers, labels, ranges, Saturday, shopping week; 3 device zones', opt, () => {
  const before = process.env.TZ;
  try {
    for (const tz of ZONES) {
      process.env.TZ = tz;
      const r = rng(7);
      for (let i = 0; i < 160; i++) {
        const inst = new Date(Date.UTC(2026, 0, 1) + Math.floor(r() * 400 * 86400000) + Math.floor(r() * 86400000)).toISOString();
        const L = groceryBox([], { now: inst }), c = liveCatalogue(L), today = L.todayISO();
        const start = ['2026-12-12', '2026-10-31', '2027-01-02', '2026-12-17'][Math.floor(r() * 4)], done = {}; const nW = Math.floor(r() * 5), cur0 = Math.max(1, Math.floor((Date.UTC(...today.split('-').map((x, k) => (k === 1 ? +x - 1 : +x))) - Date.UTC(...start.split('-').map((x, k) => (k === 1 ? +x - 1 : +x)))) / 86400000 / 7) + 1);
        for (let k = 0; k < nW; k++) done[cur0 + k] = r() < 0.8;
        L.setState(baseState(c, { startDate: start, weeks: Object.fromEntries(Object.entries(done).map(([w, d]) => [w, { completed: d, items: [] }])) }));
        same(C.nextSaturday(today), L.nextSaturday(), tz + ' ' + inst);
        same(C.currentWeek(start, today), L.currentWeek(), tz);
        same(C.shoppingWeek(start, today, (w) => !!(done[w])), L.shoppingWeek(), tz);
        same(C.cycleBoundaryDate(start, 1), L.cycleBoundaryDate());
        for (const w of [1, 2, 7, 8, 9, 16, 17, 40]) { same(C.weekRange(start, w), L.weekRange(w)); same(C.weekLabel(w), L.weekLabel(w)); same(C.cycleOf(w), L.cycle(w)); same(C.cycleWeek(w), L.cycleWeek(w)); }
        same(C.addDays(start, -9), L.addDays(start, -9));
      }
    }
  } finally { process.env.TZ = before; }
  console.log('calendar checks', checks);
});

test('golden lines: quantities, status, cost, names; weeks from the cycle for weeks 1..60', opt, () => {
  const { L, products, schedule, tj } = catalog(), r = rng(3), cyc = asCycle(schedule), every = asEvery(tj);
  L.setState(baseState({ products }));
  for (let i = 0; i < 1500; i++) {
    const x = randomLine(r, products, i);
    same(Ln.openQty(x), L.openQty(x)); same(Ln.remaining(x), L.remaining(x)); same(Ln.lineStatus(x), L.lineStatus(x));
    same(Ln.itemName(x, products), L.itemName(x)); same(Ln.itemStore(x, products), L.itemStore(x)); same(Ln.itemCategory(x, products), L.itemCategory(x));
  }
  for (let i = 0; i < 200; i++) {
    const lines = Array.from({ length: Math.floor(r() * 12) }, (_, k) => randomLine(r, products, k)), st = baseState({ products }); st.weeks[1] = { completed: false, items: lines }; L.setState(st);
    same(Ln.plannedCost(lines, products), L.plannedCost(1)); same(Ln.actualCost(lines), L.actualCost(1));
  }
  for (let w = 1; w <= 60; w++) {
    L.setState(baseState({ products })); const live = L.ensureWeek(w).items, mine = Ln.weekFromCycle(w, cyc, every, products);
    same(mine.map(({ week, ...x }) => x), live, 'week ' + w);
  }
  console.log('lines checks', checks);
});

test('golden buying: edit a number, tick, remove: line, pantry and purchase log equal the live app', opt, () => {
  const { L, products, schedule, tj } = catalog(), r = rng(11); const cyc = asCycle(schedule), every = asEvery(tj);
  for (let run = 0; run < 150; run++) {
    const st = baseState({ products }); L.setState(st); const w = 1 + Math.floor(r() * 10); st.activeWeek = w; L.setState(st);
    L.ensureWeek(w); const live0 = L.getState();
    const mine = { lines: Ln.weekFromCycle(w, cyc, every, products), pantry: {}, logged: {} };      // logged: line id -> qty already put in stock (the purchase log)
    if (r() < 0.5) for (const p of products) if (r() < 0.5) { const inv = { onHand: Math.round(r() * 100) / 10, status: 'x', location: p.store, expiry: '' }; live0.inventory[p.id] = inv; mine.pantry[p.id] = clone(inv); }
    L.setState(live0);
    for (let step = 0; step < 14; step++) {
      const x = mine.lines[Math.floor(r() * mine.lines.length)], kind = Math.floor(r() * 6), today = L.todayISO();
      const apply = (k, v) => { const e = Ln.editLine(x, k, v); Object.assign(x, e.line); if (e.logPurchase) buy(x); };
      const buy = (ln) => {
        const p = products.find((q) => q.id === ln.productId), old = mine.logged[ln.id] || 0, fx = Ln.buyEffect({ line: ln, product: p, inv: mine.pantry[ln.productId], oldQty: old, today });
        if (fx.purchase) mine.logged[ln.id] = ln.purchasedQty; else delete mine.logged[ln.id];
        if (fx.inv) mine.pantry[ln.productId] = fx.inv;
      };
      if (kind === 0) { const v = Math.floor(r() * 5); L.updateLine(x.id, 'purchasedQty', v); apply('purchasedQty', v); }
      else if (kind === 1) { const v = Math.round(r() * 2000) / 100; L.updateLine(x.id, 'actualPrice', v); apply('actualPrice', v); }
      else if (kind === 2) { const v = Math.floor(r() * 5); L.updateLine(x.id, 'plannedQty', v); apply('plannedQty', v); }
      else if (kind === 3) { L.shopToggle(x.id); const v = Ln.toggleBought(x); apply('purchasedQty', v); }
      else if (kind === 4) { L.stepLine(x.id, 'purchasedQty', 1); apply('purchasedQty', (x.purchasedQty || 0) + 1); }
      else { // remove the line (the live app asks first: the stub says yes)
        const p = products.find((q) => q.id === x.productId), fx = Ln.unbuyEffect({ line: x, product: p, inv: mine.pantry[x.productId] }); L.removeLine(x.id);
        if (fx.inv) mine.pantry[x.productId] = fx.inv; delete mine.logged[x.id]; mine.lines.splice(mine.lines.indexOf(x), 1); if (!mine.lines.length) break;
      }
      const s = L.getState(), wk = s.weeks[w].items;
      same(mine.lines.map((l) => { const { week, ...rest } = l; return rest; }), wk, 'lines run ' + run + ' step ' + step);
      for (const [pid, inv] of Object.entries(s.inventory)) { const m = mine.pantry[pid]; assert.ok(m, 'pantry ' + pid); same({ onHand: m.onHand, status: m.status, lastPurchased: m.lastPurchased }, { onHand: inv.onHand, status: inv.status, lastPurchased: inv.lastPurchased }, 'inv ' + pid); }
      same(Object.keys(mine.pantry).sort(), Object.keys(s.inventory).sort());
      same(Object.entries(mine.logged).map(([id, q]) => id + ':' + q).sort(), s.purchaseLog.map((l) => l.key.slice(String(w).length + 1) + ':' + l.qty).sort(), 'purchase log');
      s.purchaseLog.forEach((l) => same(l.unitPrice, (() => { const m = mine.lines.find((q) => q.id === l.key.slice(String(w).length + 1)); return m.actualPrice ?? m.unitPrice; })()));
    }
  }
  console.log('buying checks', checks);
});
