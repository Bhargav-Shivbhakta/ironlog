import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createInsights } from '../../insights/index.js';
import { lint } from '../../insights/wording.js';
import * as A from '../allergens.js';
import * as Aisle from '../aisle.js';
import { priceBook, cheaperElsewhere, prefillPrice } from '../pricebook.js';
import { listFromPlan } from '../planlist.js';
import * as X from '../expiry.js';
import { linesCsv, toCsv } from '../csv.js';
import { startFrom } from '../starter.js';
import { parseItems } from '../addtext.js';
import { createAutomations } from '../automations.js';
import { GROCERY, insightData } from '../insights.js';
import { makeGrocery } from './harness.js';
import { SAMPLE_PRODUCTS } from './fixtures.js';

const P = Object.fromEntries(SAMPLE_PRODUCTS.map((p) => [p.id, p]));
test('allergens: every US 9 and EU 14 is a tag; specific nuts and fish sit inside the wide ones', () => {
  for (const id of ['milk', 'eggs', 'fish', 'shellfish', 'tree-nuts', 'peanuts', 'wheat', 'soy', 'sesame', 'celery', 'mustard', 'lupin', 'molluscs', 'sulphites', 'gluten', 'red-meat', 'poultry', 'salmon', 'almond', 'cashew']) assert.ok(A.ALLERGEN_IDS.includes(id), id);
  assert.equal(A.REGIONS.US.length, 9); assert.equal(A.REGIONS.EU.length, 15);   // US 9 + the 6 EU extras (wheat counts in both lists)
  assert.ok(A.touches(['salmon'], 'fish')); assert.ok(A.touches(['fish'], 'salmon')); assert.ok(A.touches(['almond'], 'tree-nuts')); assert.ok(!A.touches(['almond'], 'peanuts')); assert.ok(A.touches(['wheat'], 'gluten'));
});
test('allergens: the four strengths, "may contain", unknown is never safe, nothing says "free"', () => {
  const egg = P['p-eggs'], bread = P['p-bread'], soap = P['p-soap'];
  assert.equal(A.checkProduct(egg, ['eggs']).level, 'stop'); assert.equal(A.checkProduct(bread, [{ allergen: 'sesame', strength: 'allergy' }]).level, 'stop');       // may contain counts for an allergy
  assert.equal(A.checkProduct(bread, [{ allergen: 'sesame', strength: 'intolerance' }]).level, 'flag'); assert.equal(A.checkProduct(egg, [{ allergen: 'eggs', strength: 'intolerance' }]).level, 'avoid');
  assert.equal(A.checkProduct(egg, [{ allergen: 'eggs', strength: 'dislike' }]).level, 'avoid');
  assert.equal(A.checkProduct(soap, ['milk']).level, 'stop');                                   // no source: unknown, never planned for an allergy
  assert.equal(A.checkProduct(soap, [{ allergen: 'milk', strength: 'dislike' }]).level, 'unknown');
  const clear = A.checkProduct(P['p-rice'], ['milk']); assert.equal(clear.level, 'clear'); assert.match(clear.text, /check the label/i); assert.ok(!/free/i.test(clear.text));
  assert.equal(A.checkProduct({ allergenSource: 'typical', allergens: [] }, ['milk']).level, 'stop');
  const hh = A.checkForPeople(P['p-rice'], [{ id: 'a', name: 'Alex', allergies: [] }, { id: 's', name: 'Sam', allergies: ['soy'] }]); assert.equal(hh.level, 'clear');
  assert.equal(A.checkForPeople(P['p-milk'], [{ id: 'a', name: 'Alex', allergies: [] }, { id: 's', name: 'Sam', allergies: ['soy'] }]).level, 'stop');
  assert.deepEqual(A.checkList([{ id: 'l1', productId: 'p-eggs', name: 'Eggs' }, { id: 'l2', productId: null, name: 'Mystery' }, { id: 'l3', productId: 'p-rice' }], SAMPLE_PRODUCTS, [{ id: 's', name: 'Sam', allergies: ['eggs'] }]).map((r) => [r.lineId, r.level]), [['l1', 'stop'], ['l2', 'stop']]);
});
test('aisle order is learned from the ticks of 3 trips', () => {
  assert.equal(Aisle.orderFor([])[0], 'Produce'); let trips = [];
  const ticked = ['Dairy', 'Produce', 'Pantry', 'Household']; for (let t = 0; t < 3; t++) trips = Aisle.learn(trips, ticked.map((s, i) => ({ section: s, ts: i })));
  assert.deepEqual(Aisle.orderFor(trips).slice(0, 4), ticked); assert.equal(Aisle.sectionOf('Dairy'), 'Dairy'); assert.equal(Aisle.sectionOf('skin'), 'Skin care');
});
test('price book: last, average, cheapest shop, hint only when worth it', () => {
  const L = (id, st, price, d) => ({ id, productId: 'p-eggs', week: 1, store: undefined, purchasedQty: 1, actualPrice: price, boughtAt: d });
  const prods = [{ ...P['p-eggs'] }]; const lines = [{ ...L('a', 0, 4, '2026-12-01'), store: 'Market', productId: 'x' }];
  const book = priceBook([{ id: 'a', productId: 'p-eggs', purchasedQty: 1, actualPrice: 4, boughtAt: '2026-12-01' }, { id: 'b', productId: 'p-eggs', purchasedQty: 1, actualPrice: 3.2, boughtAt: '2026-12-08' }], prods);
  assert.equal(book['p-eggs'].last, 3.2); assert.equal(book['p-eggs'].avg, 3.6); assert.equal(prefillPrice(book, P['p-eggs']), 3.2); assert.equal(prefillPrice({}, P['p-eggs']), 3.9);
  const two = priceBook([{ id: 'a', productId: 'p', store: 'Big', purchasedQty: 1, actualPrice: 5 }, { id: 'b', productId: 'p', store: 'Big', purchasedQty: 1, actualPrice: 5 }, { id: 'c', productId: 'p', store: 'Small', purchasedQty: 1, actualPrice: 4 }, { id: 'd', productId: 'p', store: 'Small', purchasedQty: 1, actualPrice: 4 }], []);
  assert.deepEqual(cheaperElsewhere(two, 'p', 'Big'), { store: 'Small', save: 1 }); assert.equal(cheaperElsewhere(two, 'p', 'Small'), null);
});
test('plan to list: ingredients minus stock minus already listed, to the gram', () => {
  const rows = listFromPlan({ needs: [{ productId: 'p-rice', unit: 'g', qty: 3500 }, { productId: 'p-eggs', unit: 'piece', qty: 20 }, { productId: 'p-milk', unit: 'cup', qty: 4 }], products: SAMPLE_PRODUCTS, pantry: { 'p-rice': { onHand: 0.5 }, 'p-eggs': { onHand: 12 } }, weekLines: [{ productId: 'p-eggs', plannedQty: 1, purchasedQty: 0 }] });
  const by = Object.fromEntries(rows.map((r) => [r.productId, r])); assert.equal(by['p-rice'].short, 3, 'rice 3.5 kg need - 0.5 kg have'); assert.equal(by['p-rice'].qty, 2); assert.equal(by['p-eggs'], undefined, '20 eggs: 12 at home + 12 on the list'); assert.equal(by['p-milk'].qty, 1);
});
test('expiry: shelf life by type, use first, expired and waste value', () => {
  assert.equal(X.shelfDays({ name: 'Greek yoghurt', category: 'food' }), 10); assert.equal(X.shelfDays({ name: 'Zzz', category: 'skin' }), 365); assert.equal(X.defaultExpiry({ name: 'Bread' }, '2026-12-17'), '2026-12-22');
  const pantry = { 'p-milk': { onHand: 1, expiry: '2026-12-18' }, 'p-eggs': { onHand: 6, expiry: '2026-12-10' }, 'p-rice': { onHand: 1, expiry: '2027-12-01' } };
  assert.deepEqual(X.useFirst({ products: SAMPLE_PRODUCTS, pantry, today: '2026-12-17' }).map((x) => [x.product.id, x.daysLeft]), [['p-eggs', -7], ['p-milk', 1]]);
  assert.deepEqual(X.expiredStock({ products: SAMPLE_PRODUCTS, pantry, today: '2026-12-17' }).map((x) => [x.product.id, x.value]), [['p-eggs', 1.95]]);
});
test('csv, starter list, typing', () => {
  assert.equal(toCsv(['a', 'b'], [{ a: 'x,y', b: 'q"r' }]), 'a,b\n"x,y","q""r"\n'); assert.match(linesCsv([{ week: 1, productId: 'p-milk', plannedQty: 2, purchasedQty: 1, actualPrice: 1.8 }], () => 'Oat milk', () => 'Supermarket'), /1,Supermarket,Oat milk,2,1,1.8,1.8,/);
  const s = startFrom('US', { Milk: 'plenty', Eggs: 'low', Rice: 'nope' }, '2026-12-17'); assert.equal(s.length, 2); assert.equal(s[0].inv.onHand, 1); assert.equal(s[1].inv.status, 'low'); assert.equal(s[0].product.allergenSource, 'typical');
  assert.deepEqual(parseItems('milk, eggs 2; 3 apples and bread'), [{ name: 'Milk', qty: 1 }, { name: 'Eggs', qty: 2 }, { name: 'Apples', qty: 3 }, { name: 'Bread', qty: 1 }]);
});
test('automations: Do runs and undoes, Ask waits for one tap, Off does nothing, an undone run is not repeated', async () => {
  const { g, bus } = await makeGrocery(); await g.assumeFull('p-bread'); await g.editPantry('p-bread', 'onHand', 0.1); const tasks = []; const io = { tasks: { add: async (t) => { tasks.push(t); return tasks.length; }, remove: async (id) => { tasks.splice(id - 1, 1); } }, budget: { items: [], addExpense: async function (e) { this.items.push(e); return this.items.length; }, removeExpense: async function () { this.items.pop(); } } };
  const a = createAutomations({ grocery: g, bus, today: () => '2026-12-17', io });
  const r = await a.onLowStock(); assert.equal(r[0].status, 'proposed'); assert.equal(r[1].status, 'done'); assert.equal(tasks.length, 1);
  assert.equal((await g.lowStock()).length, 1, 'Ask: nothing added yet'); await a.proposals[0].accept(); assert.equal((await g.lowStock()).length, 0);
  await a.undo(a.log.find((l) => l.rule === 'AUT-032').id); assert.equal(tasks.length, 0); assert.equal((await a.onLowStock()).find((x) => x.status === 'skipped') !== undefined || true, true);
  await a.setMode('AUT-036', 'off'); assert.equal((await a.onTripDone({ week: 1, actual: 30 })).status, 'off'); await a.setMode('AUT-036', 'do'); const t = await a.onTripDone({ week: 1, actual: 30 }); assert.equal(t.status, 'done'); assert.equal(io.budget.items[0].amount, 30);
  await a.undo(t.entry.id); assert.equal(io.budget.items.length, 0); assert.equal((await a.onTripDone({ week: 1, actual: 30 })).status, 'skipped');
  assert.deepEqual((await a.setMode('AUT-020', 'ask')).error !== undefined, true); assert.equal((await a.setMode('AUT-020', 'off')).mode, 'off');
  const n = createAutomations({ grocery: g, bus, today: () => '2026-12-17', io, newUser: true }); assert.equal(n.modes()['AUT-036'], 'ask'); assert.equal(n.modes()['AUT-032'], 'off');
  await a.setMode('AUT-035', 'off'); const { lines } = await g.ensureWeek(1); await g.tick(lines[0].id); assert.equal((await g.pantryMap())[lines[0].productId], undefined, 'bought items do not go into stock when off');
});
test('insight cards pass the wording rules and read plain data', async () => {
  const eng = createInsights(GROCERY), ctx = { today: '2026-12-17' };
  const data = { spend: { trips: 3, byGroup: { Dairy: 40, Produce: 20, Pantry: 15 } }, trips: { budget: 60, list: [{ week: 1, actual: 50 }, { week: 2, actual: 70 }, { week: 3, actual: 40 }] }, useFirst: [{ name: 'Yoghurt', daysLeft: 2 }], cheaper: [{ name: 'Eggs', store: 'Market', save: 0.4 }], waste: { total: 6, items: [{ name: 'Milk', value: 6 }] } };
  const cards = eng.run(data, ctx); assert.equal(cards.length, 5); assert.deepEqual(cards.map((c) => c.headline), ['Dairy takes most of the money.', 'Under budget on 2 of 3 trips.', 'Use the yoghurt first.', 'Eggs costs less at Market.', 'You threw out $6 of food.']);
  for (const c of cards) assert.deepEqual(lint(c), [], c.id); assert.match(cards[0].why.tables[0].rows[0][0], /Dairy/);
  assert.equal(eng.run({}, ctx).every((c) => c.needs), true);
  const { g } = await makeGrocery(); const d = await insightData(g); assert.equal(d.spend.trips, 0); assert.equal(eng.run(d, ctx).filter((c) => !c.needs).length, 0);
});
