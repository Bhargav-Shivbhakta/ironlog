// Golden: rollover, finishing a trip, reset, the pantry's own edits, predictions and the catalogue form equal the live apps/grocery.html.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { groceryBox, liveCatalogue, haveLive } from './live.js';
import { rng } from './fixtures.js';
import * as Ln from '../lines.js';
import * as P from '../pantry.js';
import * as Cat from '../catalogue.js';
import * as C from '../cycle.js';
import * as T from '../trips.js';
import * as U from '../units.js';

const opt = { skip: !haveLive };
let checks = 0;
const same = (a, b, m) => { checks++; assert.deepEqual(JSON.parse(JSON.stringify(a ?? null)), JSON.parse(JSON.stringify(b ?? null)), m); };
const clone = (x) => JSON.parse(JSON.stringify(x));
const asCycle = (s) => Object.fromEntries(Object.entries(s).map(([k, v]) => [k, v.map(([p, q]) => ({ p, q }))]));
function rline(r, products, id, w) {
  const p = r() < 0.85 ? products[Math.floor(r() * products.length)] : null, planned = 1 + Math.floor(r() * 5);
  const x = { id, productId: p ? p.id : null, plannedQty: planned, purchasedQty: Math.floor(r() * (planned + 1)), unitPrice: Math.round(r() * 2500) / 100, actualPrice: r() < 0.5 ? Math.round(r() * 2500) / 100 : null, carriedQty: 0, dismissedQty: 0, source: 'schedule' };
  if (!p) { x.name = 'Odd thing ' + id; x.store = 'Corner shop'; }
  if (r() < 0.2) x.substituteName = 'Other brand';
  return x;
}
const stripWeek = (l) => { const { week, ...r } = l; return r; };
const noRollId = (l) => (String(l.id).startsWith('roll-') ? { ...l, id: 'roll' } : l);

test('golden trip: rollover choices, drop leftovers, trip record, week complete, next shopping week', opt, () => {
  const L = groceryBox(), { products } = liveCatalogue(L), r = rng(21);
  for (let run = 0; run < 120; run++) {
    const w = 1 + Math.floor(r() * 5), n = 1 + Math.floor(r() * 8), items = Array.from({ length: n }, (_, i) => rline(r, products, 'l' + i, w)), existing = { completed: false, items: clone(items) };
    const st = { version: 2, startDate: '2026-12-12', activeWeek: w, budget: 150, products: clone(products), weeks: { [w]: existing }, inventory: {}, history: [], purchaseLog: [], stockLog: [] };
    L.setState(st);
    const lines = clone(items), rem = lines.filter((x) => Ln.remaining(x) > 0), completing = r() < 0.7;
    const decisions = rem.map((x) => ({ id: x.id, move: r() < 0.6, qty: [Ln.remaining(x), 0, 1, 99, -2, '2'][Math.floor(r() * 6)], to: w + 1 + Math.floor(r() * 3) }));
    if (!rem.length) continue;
    const els = {}; decisions.forEach((d) => { els['rq-' + d.id] = { value: String(d.qty) }; els['rw-' + d.id] = { value: String(d.to) }; });
    L.__els = els; L.run('globalThis.__els=' + 'null'); L.__els = els; L.run('globalThis.__els=undefined');
    Object.defineProperty(L, '__els', { value: els, configurable: true, writable: true }); L.run('0');
    L.document.querySelectorAll = (s) => (s === '.roll-check' ? decisions.map((d) => ({ checked: d.move, dataset: { id: d.id } })) : []);
    L.run('globalThis.__els=' + JSON.stringify(els));
    L.applyRollover(completing);
    const s = L.getState(), mine = Ln.planRollover(lines, decisions, completing, products);
    for (const u of mine.updates) Object.assign(lines.find((x) => x.id === u.id), u);
    const targets = {}; for (const mv of mine.moves) { const t = (targets[mv.to] = targets[mv.to] || (s.weeks[mv.to] ? [] : [])); }
    // the lines of every week that got something moved into it
    const mineWeeks = {}; for (const mv of mine.moves) { const list = (mineWeeks[mv.to] = mineWeeks[mv.to] || []); const o = Ln.rolledLine(mv.line, mv.qty, mv.to, w, products, list); if (o.merge) Object.assign(list.find((x) => x.id === o.merge.id), o.merge); else list.push(o.add); }
    same(lines, s.weeks[w].items, 'source lines run ' + run);
    for (const [tw, list] of Object.entries(mineWeeks)) { const liveItems = s.weeks[tw].items.filter((x) => x.source === 'rollover'); same(list.map((l) => stripWeek(noRollId(l))), liveItems.map(noRollId), 'moved into week ' + tw + ' run ' + run); }
    if (completing) {
      same(mine.moved, s.history[0].moved, 'moved list');
      const rec = T.history([{ week: w, record: (({ week, completed, ...x }) => x)(Ln.tripRecord({ week: w, lines, products, date: L.todayISO(), moved: mine.moved })) }])[0], liveRec = s.history[0];
      same({ planned: rec.planned, actual: rec.actual, lines: rec.lines, date: rec.date }, { planned: liveRec.planned, actual: liveRec.actual, lines: liveRec.lines, date: liveRec.date }, 'trip record');
      same(s.weeks[w].completed, true);
      same(C.shoppingWeek('2026-12-12', L.todayISO(), (k) => !!(s.weeks[k] && s.weeks[k].completed)), s.activeWeek, 'active week after the trip');
    }
  }
  console.log('trip checks', checks);
});

test('golden reset and history: lines back to unstarted, stock taken back, filter and totals', opt, () => {
  const L = groceryBox(), { products } = liveCatalogue(L), r = rng(33);
  for (let run = 0; run < 80; run++) {
    const w = 1 + Math.floor(r() * 3), items = Array.from({ length: 6 }, (_, i) => rline(r, products, 'l' + i, w));
    items.forEach((x) => { x.carriedQty = r() < 0.3 ? 1 : 0; x.dismissedQty = r() < 0.2 ? 1 : 0; });
    const inv = {}, log = []; items.forEach((x) => { if (x.productId && x.purchasedQty > 0) { const p = products.find((q) => q.id === x.productId); inv[x.productId] = { onHand: (p.purchaseQty || 1) * x.purchasedQty + 1, status: 'full' }; log.push({ key: w + ':' + x.id, week: w, name: 'n', qty: x.purchasedQty, unitPrice: 1, date: '2026-12-10' }); } });
    const st = { version: 2, startDate: '2026-12-12', activeWeek: w, budget: 150, products: clone(products), weeks: { [w]: { completed: true, items: clone(items) } }, inventory: clone(inv), history: [{ week: w, completed: true, date: '2026-12-10', planned: 1, actual: 1, lines: [], moved: [] }], purchaseLog: log, stockLog: [] };
    L.setState(st); L.run('resetWeekLines(' + w + ',state.weeks[' + w + '])');
    const s = L.getState(), mine = items.map((x) => { const p = products.find((q) => q.id === x.productId), fx = Ln.unbuyEffect({ line: x, product: p, inv: inv[x.productId] }); if (fx.inv) inv[x.productId] = fx.inv; return Ln.resetLine(x); });
    same(mine, s.weeks[w].items, 'reset lines'); for (const [pid, v] of Object.entries(inv)) same({ onHand: v.onHand, status: v.status }, { onHand: s.inventory[pid].onHand, status: s.inventory[pid].status }, 'stock taken back ' + pid);
    same(s.purchaseLog.length, 0);
  }
  // history search and metrics
  const hs = [{ week: 3, date: '2026-12-05', actual: 40.5, planned: 50, lines: [{ name: 'Oat milk' }] }, { week: 9, date: '2027-01-30', actual: 10, planned: 12, lines: [{ name: 'Rice' }, { name: 'Lime' }] }, { week: 17, date: '2027-03-06', actual: 0, planned: 1, lines: [] }];
  for (const f of ['', 'cycle 2', 'week 1', 'rice', 'LIME', '2027', 'zzz', '  oat ']) {
    const f2 = f.trim().toLowerCase(), live = hs.filter((h) => !f2 || C.weekLabel(h.week).toLowerCase().includes(f2) || h.date.includes(f2) || h.lines.some((x) => (x.name || '').toLowerCase().includes(f2)));
    same(T.historyFilter(hs.slice().sort((a, b) => b.week - a.week), f).map((h) => h.week), live.sort((a, b) => b.week - a.week).map((h) => h.week));
  }
  same(T.historyMetrics(hs), { trips: 3, total: 50.5, average: 50.5 / 3 });
  console.log('history checks', checks);
});

test('golden pantry: edit amount, count as full, use rate, predicted needs, low stock; 3 zones', opt, () => {
  const before = process.env.TZ;
  try {
    for (const tz of ['UTC', 'America/Los_Angeles', 'Pacific/Auckland']) {
      process.env.TZ = tz; const r = rng(5);
      for (let run = 0; run < 40; run++) {
        const inst = new Date(Date.UTC(2026, 11, 1) + Math.floor(r() * 40 * 86400000)).toISOString(), L = groceryBox([], { now: inst }), { products, schedule, tj } = liveCatalogue(L), today = L.todayISO();
        const inventory = {}, stockLog = [], mineLog = [];
        for (const p of products) { if (r() < 0.6) inventory[p.id] = { onHand: Math.round(r() * 60 * (p.purchaseQty || 1)) / 20, status: 'x', location: p.store, expiry: '' }; }
        for (let i = 0; i < 25; i++) { const p = products[Math.floor(r() * products.length)], d = C.addDays(today, -Math.floor(r() * 9)), delta = Math.round(r() * 5000) / 1000 + 0.001; stockLog.push({ pid: p.id, date: d, delta }); mineLog.push({ productId: p.id, delta: -delta, date: d }); }
        const w = 1 + Math.floor(r() * 4), items = Array.from({ length: 5 }, (_, i) => rline(r, products, 'l' + i, w)); items.forEach((x) => { if (r() < 0.5) x.purchasedQty = x.plannedQty; });
        const st = { version: 2, startDate: '2026-12-05', activeWeek: w, budget: 150, products: clone(products), weeks: { [w]: { completed: false, items: clone(items) } }, inventory: clone(inventory), history: [], purchaseLog: [], stockLog: clone(stockLog) };
        L.setState(st);
        for (const p of products) { const pr = L.predictUsage(p.id), mine = P.predictUsage(mineLog, p.id, (inventory[p.id] || {}).onHand || 0, today); same(mine && { ...mine }, pr && { ...pr }, 'predict ' + p.id); }
        const boundary = C.cycleBoundaryDate('2026-12-05', w), liveNeeds = L.predictedNeeds().map((n) => [n.product.id, n.pred.daysLeft]);
        same(P.predictedNeeds({ products, pantry: inventory, moves: mineLog, weekLines: items, boundary, today }).map((n) => [n.product.id, n.pred.daysLeft]), liveNeeds, 'predicted needs');
        // low stock list (the live app adds the lines; same products, same order)
        const before0 = L.getState().weeks[w].items.length; L.addLowStockToWeek(); const added = L.getState().weeks[w].items.slice(before0).map((x) => x.productId);
        same(P.lowStock({ products, pantry: inventory, weekLines: items }).map((p) => p.id), added, 'low stock');
        // edit an amount / location / expiry; count as full
        const p = products[Math.floor(r() * products.length)], v = [0, 1.5, '3', -4, 'abc'][Math.floor(r() * 5)];
        L.setState(st); L.pantryChange(p.id, 'onHand', v); const after = L.getState(), e = P.edit(inventory[p.id], p, 'onHand', v);
        same({ ...e.inv }, after.inventory[p.id], 'edit amount'); const used = after.stockLog.length - stockLog.length; same(e.used > 0 ? 1 : 0, used > 0 ? 1 : 0, 'use logged');
        if (used > 0) same(e.used, after.stockLog[after.stockLog.length - 1].delta, 'use amount');
        L.pantryAssumeFull(p.id); same(P.assumeFull(p), L.getState().inventory[p.id], 'assume full');
      }
    }
  } finally { process.env.TZ = before; }
  console.log('pantry checks', checks);
});

test('golden catalogue: details of an old record, the product form, deleting a product', opt, () => {
  const L = groceryBox(), { products, defaults, macros } = liveCatalogue(L), r = rng(9);
  const old = products.map((p) => { const q = clone(p); for (const k of ['purchaseUnit', 'purchaseQty', 'servingUnit', 'servingSize', 'category']) if (r() < 0.4) delete q[k]; if (r() < 0.3) delete q.macros; else if (r() < 0.3) q.macros = { calories: 5 }; return q; });
  const st = { version: 2, startDate: '2026-12-12', activeWeek: 1, products: clone(old), weeks: {}, inventory: {}, history: [], purchaseLog: [], stockLog: [] }; L.setState(st); L.ensureProductDetail();
  same(old.map((p) => Cat.withDetail(p, defaults, macros)), L.getState().products, 'ensureProductDetail');
  // the product form
  for (let i = 0; i < 60; i++) {
    const f = { name: ['  Tea ', '', 'Soap'][Math.floor(r() * 3)], store: ['Shop', ' ', 'Pharmacy'][Math.floor(r() * 3)], price: ['2.5', '', '-4', 'x'][Math.floor(r() * 4)], note: ' n ', link: ' http://x ', category: ['food', 'skin'][Math.floor(r() * 2)], purchaseUnit: ['g', 'lb', 'gallon'][Math.floor(r() * 3)], purchaseQty: ['', '0', '2.5'][Math.floor(r() * 3)], servingUnit: ['', ' scoop '][Math.floor(r() * 2)], servingSize: ['', '30'][Math.floor(r() * 2)], macros: { calories: '120', protein: 'abc' } };
    const els = { pn: { value: f.name }, ps: { value: f.store }, pp: { value: f.price }, pnote: { value: f.note }, plink: { value: f.link }, pcat: { value: f.category }, ppunit: { value: f.purchaseUnit }, ppqty: { value: f.purchaseQty }, psunit: { value: f.servingUnit }, pssize: { value: f.servingSize } };
    L.setState({ ...st, products: [] }); L.run('globalThis.__els=' + JSON.stringify(els)); L.document.querySelectorAll = () => Cat.MACRO_KEYS.map((k) => ({ dataset: { macro: k[0] }, value: (f.macros[k[0]] || '0') }));
    L.run('saveProduct("new-1",false)'); const live = L.getState().products[0], mine = Cat.productFromForm('new-1', f);
    if (mine.error) same(live, undefined, 'rejected'); else { const { allergens, mayContain, allergenSource, ...rest } = mine.product; same(rest, live, 'form ' + i); }
  }
  // deleting a product: its lines stay as plain items, stock and use log go
  const p = products[0], items = [{ id: 'a', productId: p.id, plannedQty: 1, purchasedQty: 0, unitPrice: 1 }, { id: 'b', productId: 'zzz', plannedQty: 1 }];
  L.setState({ ...st, products: clone(products), weeks: { 1: { completed: false, items: clone(items) } }, inventory: { [p.id]: { onHand: 2 } }, stockLog: [{ pid: p.id, date: '2026-12-01', delta: 1 }] }); L.deleteProduct(p.id);
  const s = L.getState(); same(s.weeks[1].items, [Ln.detachLine(items[0], p), items[1]], 'detached lines'); same(s.inventory, {}); same(s.stockLog, []);
  console.log('catalogue checks', checks);
});

test('golden cycle changes: backfill, renamed and removed ids', opt, () => {
  const L = groceryBox(), { products, schedule } = liveCatalogue(L), cyc = asCycle(schedule);
  const st = { version: 2, startDate: '2026-12-12', activeWeek: 1, budget: 150, catalogVersion: 3, products: clone(products).filter((p) => p.id !== 'costco-apple'), weeks: {}, inventory: {}, history: [], purchaseLog: [], stockLog: [] };
  for (let w = 1; w <= 9; w++) st.weeks[w] = { completed: w === 3, items: [{ id: 'k' + w, productId: 'costco-eggs', plannedQty: 1, purchasedQty: 0, unitPrice: 1, actualPrice: null, carriedQty: 0, dismissedQty: 0, source: 'schedule' }] };
  L.setState(st); L.migrateCatalog(); const s = L.getState();
  for (let w = 1; w <= 9; w++) {
    const prodsAfter = s.products, mine = Ln.backfillLines(w, st.weeks[w], cyc, st.weeks[w].items, prodsAfter), liveNew = s.weeks[w].items.slice(1);
    same(mine.map((x) => [x.productId, x.plannedQty, x.unitPrice, x.source]), liveNew.map((x) => [x.productId, x.plannedQty, x.unitPrice, x.source]), 'backfill week ' + w);
  }
  const res = Cat.applyIdMoves([{ id: 'costco-lemon' }, { id: 'tj-dinnersalad' }, { id: 'a' }], [['costco-lemon', 'costco-lime']], ['tj-dinnersalad']);
  same(res.products.map((p) => p.id), ['costco-lime', 'a']); same(res.moves, [['costco-lemon', 'costco-lime']]);
  console.log('cycle checks', checks);
});
