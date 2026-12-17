// Golden: product stock (seed, use, restore, percent, status, low list, tick/untick, product label under a step, Grocery refill sync) equals the live code.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadCore, loadApp, haveLive, rng } from './live.js';
import { seed, use, restore, pct, statusLabel, low, setStep, productName, syncRefills, roundDose } from '../stock.js';

const opt = { skip: !haveLive };
let n = 0; const same = (a, b, m) => { n++; assert.deepEqual(JSON.parse(JSON.stringify(a ?? null)), JSON.parse(JSON.stringify(b ?? null)), m); };
const clone = (x) => (x === undefined ? undefined : JSON.parse(JSON.stringify(x)));

test('golden stock: seed, tick, untick, percent, status, low list over random sequences', opt, () => {
  const C = loadCore();
  for (const profile of ['Bhargav', 'Anusha']) {
    const products = C.products(profile).map((p) => ({ id: p.id, name: p.name, capacity: p.capacity })), r = rng(5);
    for (const start of [undefined, {}, { [products[0].id]: { capacity: '40', remaining: -3, refills: 'x' } }, { [products[1].id]: { capacity: 0, remaining: 12.5 } }]) {
      const a = seed(clone(start), products), b = C.seedState(clone(start), profile); same(a, b, 'seed');
      let sa = { state: clone(a), log: {}, ledger: {} }, sb = { stepLog: {}, usageLedger: {}, productState: clone(b) };
      for (let i = 0; i < 400; i++) {
        const p = products[Math.floor(r() * products.length)], key = '2026-10-' + String(1 + Math.floor(r() * 20)).padStart(2, '0') + ':am:' + Math.floor(r() * 4), w = [1, 0.5, 0.25, 2][Math.floor(r() * 4)], on = r() < 0.6, step = { product: r() < 0.9 ? p.id : '', weight: r() < 0.8 ? w : undefined };
        const ra = setStep(sa, key, step, on), rb = C.setStep(sb, key, step, on); same(ra, rb, 'setStep result');
        same(sa.state, sb.productState, 'state'); same(sa.ledger, sb.usageLedger, 'ledger');
      }
      for (const p of products) { same(pct(sa.state, p.id), C.pct(sb.productState, p.id), 'pct'); same(statusLabel(pct(sa.state, p.id)), C.statusLabel(C.pct(sb.productState, p.id)), 'status'); }
      same(low(sa.state, products), C.low(sb.productState, profile), 'low');
      for (const p of [0, 1, 14, 15, 16, 29, 30, 31, 100]) same(statusLabel(p), C.statusLabel(p));
    }
  }
  const state = { a: { capacity: 10, remaining: 10, refills: 0 } }, ledger = {}; assert.equal(use(state, ledger, 'k', 'a', 1), true); assert.equal(use(state, ledger, 'k', 'a', 1), false); assert.equal(restore(state, ledger, 'k'), true); assert.equal(state.a.remaining, 10);
  console.log('stock golden comparisons', n);
});
test('golden stock: the live page functions (recordProductUse, restoreProductUse, productPercent, productStatusLabel, roundDose) equal the engine', opt, () => {
  const productState = { x: { capacity: 30, remaining: 30, refills: 0 } }, usageLedger = {};
  const L = loadApp(['roundDose', 'productPercent', 'productStatusLabel', 'recordProductUse', 'restoreProductUse'], { productState, usageLedger });
  const mine = { state: clone(productState), ledger: {}, log: {} }, r = rng(3);
  for (let i = 0; i < 300; i++) {
    const key = 'd' + Math.floor(r() * 30), w = [1, 0.5, 2.5][Math.floor(r() * 3)];
    if (r() < 0.55) { L.recordProductUse(key, 'x', w); use(mine.state, mine.ledger, key, 'x', w); } else { L.restoreProductUse(key); restore(mine.state, mine.ledger, key); }
    same(mine.state, productState, 'page state'); same(mine.ledger, usageLedger, 'page ledger'); same(pct(mine.state, 'x'), L.productPercent('x')); same(statusLabel(pct(mine.state, 'x')), L.productStatusLabel(L.productPercent('x')));
  }
  for (const v of [0, 1.04, 1.05, 2.449, '3.3', null, undefined, 'x']) same(roundDose(v), L.roundDose(v), 'roundDose ' + v);
});
test('golden stock: product label under a step equals the live rule (core and page)', opt, () => {
  const C = loadCore();
  for (const profile of ['Bhargav', 'Anusha']) for (const p of C.products(profile)) {
    const texts = [p.name, p.name.split(' ')[0], 'Apply ' + p.name.toLowerCase(), 'Cleanser', 'Morning step', p.name.split(' ').slice(0, 2).join('  ').toUpperCase(), 'x ' + p.name.split(/[\s—-]+/).slice(0, 2).join(' — ') + ' y'];
    for (const text of texts) same(productName(p, text), C.productName(profile, { text, product: p.id }), profile + ' ' + text);
  }
  console.log('label comparisons', n);
});
test('golden stock: Grocery refill sync equals the live syncGroceryRefills', opt, async () => {
  const C = loadCore(); const products = C.products('Bhargav').map((p) => ({ id: p.id, name: p.name, capacity: p.capacity })), r = rng(9);
  for (let round = 0; round < 40; round++) {
    const sent = {}, state = seed({}, products), log = [];
    for (const p of products) { if (r() < 0.6) sent[p.name] = '2026-12-' + String(1 + Math.floor(r() * 20)).padStart(2, '0'); state[p.id].remaining = Math.floor(r() * 10); state[p.id].groceryRefills = r() < 0.3 ? ['old|1'] : []; }
    for (let i = 0; i < 12; i++) { const p = products[Math.floor(r() * products.length)]; log.push({ key: 'k' + Math.floor(r() * 6), name: r() < 0.8 ? p.name : p.name.toUpperCase() + '!', qty: [0, 1, 2][Math.floor(r() * 3)], date: '2026-12-' + String(1 + Math.floor(r() * 28)).padStart(2, '0') }); }
    const liveState = clone(state); let saved = 0;
    const L = loadApp(['normName', 'syncGroceryRefills', 'currentProducts'], {
      currentUser: { uid: 'u' }, activeProfile: 'Bhargav', shoppingLog: sent, productState: liveState, SKIN_PRODUCTS_BHARGAV: products, SKIN_PRODUCTS_ANUSHA: [],
      groceryStateDoc: () => ({ get: async () => ({ exists: true, data: () => ({ json: JSON.stringify({ purchaseLog: log }) }) }) }),
      saveProductState: async () => { saved++; }, document: { getElementById: () => null, createElement: () => ({ style: {}, remove() {} }), body: { appendChild() {} } }, setTimeout: () => 0, renderShopping: () => {}, console: { error() {} },
    });
    await L.syncGroceryRefills();
    const mine = clone(state), changed = syncRefills(mine, products, sent, log);
    same(mine, liveState, 'refill state'); assert.equal(changed.length > 0, saved > 0);
  }
  console.log('refill golden comparisons', n);
});
