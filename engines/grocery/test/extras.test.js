import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeGrocery } from './harness.js';
import { substitutes } from '../substitutes.js';
import { matchOffers, validCard } from '../offers.js';
import { planPantryPhoto } from '../pantryphoto.js';
import { createServices } from '../services.js';

const P = (id, name, price, extra = {}) => ({ id, name, store: 'Shop', price, category: 'food', purchaseUnit: 'l', purchaseQty: 1, allergens: [], mayContain: [], allergenSource: 'label', ...extra });
const kv = () => { const m = {}; return { get: async (k) => m[k], set: async (k, v) => { m[k] = v; } }; };

test('substitutes: never offers what a person is allergic to, or unknown data for an allergic person; cheaper first', () => {
  const milk = P('a', 'Oat milk', 2), list = [milk, P('b', 'Almond milk', 3, { allergens: ['tree-nuts'] }), P('c', 'Soy milk', 1.5, { allergens: ['soy'] }), P('d', 'Rice milk', 1.2), P('e', 'Coconut milk', 2.5, { allergenSource: null })];
  const people = [{ id: 'x', name: 'Rae', allergies: [{ allergen: 'tree-nuts', strength: 'allergy' }] }];
  const r = substitutes({ product: milk, qty: 1, products: list, people, budgetLeft: 10 });
  assert.deepEqual(r.map((x) => x.product.id), ['d', 'c'], 'almond has nuts, coconut has no data; cheapest first'); assert.ok(r.every((x) => x.safe && x.cheaper));
  assert.equal(substitutes({ product: milk, products: list, people: [], budgetLeft: 10 }).length, 4);
  const tight = substitutes({ product: milk, qty: 1, products: [milk, P('z', 'Hemp milk', 9)], people: [], budgetLeft: 1 }); assert.equal(tight[0].reason, 'Over budget'); assert.equal(tight[0].fits, false);
});
test('offers: only running offers on your products, a card needed and not held is left out, biggest saving on your list first', () => {
  const products = [P('m', 'Oat milk', 2), P('e', 'Eggs', 4)], o = (n, price, extra = {}) => ({ store: 'Shop', productName: n, price, was: null, from: null, to: '2026-12-31', cardRequired: false, ...extra });
  const r = matchOffers([o('OAT MILK 1L', 1.5), o('Eggs 12', 3, { cardRequired: true }), o('Dragon fruit', 1), o('Eggs 12', 3.5, { to: '2026-12-01' })], products, [], '2026-12-17');
  assert.deepEqual(r.map((x) => [x.productId, x.save]), [['m', 0.5]]);
  const held = matchOffers([o('Eggs 12', 3, { cardRequired: true })], products, [{ id: 'c', store: 'Shop', number: '1234' }], '2026-12-17'); assert.equal(held[0].card, 'held');
  assert.ok(validCard({ store: '', number: '12345' })); assert.ok(validCard({ store: 'S', number: '12' })); assert.equal(validCard({ store: 'S', number: 'AB-1234' }), null);
});
test('pantry photo: matched items counted by level, unknown names shown but not counted; one Undo', async () => {
  const { g } = await makeGrocery(); const rows = await g.planPantryPhoto([{ name: 'Eggs', level: 'plenty' }, { name: 'Basmati rice', level: 'low' }, { name: 'Mystery jar', level: 'some' }]);
  assert.deepEqual(rows.map((r) => [r.name, r.include]), [['Eggs', true], ['Basmati rice', true], ['Mystery jar', false]]);
  const r = await g.applyPantryPhoto(rows); assert.match(r.msg, /2 items/); const pm = await g.pantryMap(); assert.equal(pm['p-eggs'].onHand, 12); assert.ok(pm['p-rice'].onHand < 1);
  await g.undo(); assert.equal(((await g.pantryMap())['p-eggs'] || {}).onHand || 0, 0);
});
test('swap a line: the old one goes, the new one comes, one Undo; a bought line is refused', async () => {
  const { g } = await makeGrocery(); const { lines } = await g.ensureWeek(1), milk = lines.find((l) => l.productId === 'p-milk');
  const subs = await g.substitutesFor(milk.id, []); assert.ok(Array.isArray(subs));
  const r = await g.swapLine(milk.id, 'p-bread'); assert.match(r.msg, /swapped for Bread/); const after = await g.linesOf(1); assert.ok(!after.some((l) => l.id === milk.id)); assert.ok(after.some((l) => l.productId === 'p-bread'));
  await g.undo(); assert.ok((await g.linesOf(1)).some((l) => l.id === milk.id));
  await g.tick(milk.id); assert.match((await g.swapLine(milk.id, 'p-bread')).error, /Already bought/);
});
test('loyalty cards: saved, listed, removed; a bad number is refused', async () => {
  const { g } = await makeGrocery(); assert.ok((await g.saveCard({ store: 'Shop', number: '12' })).error); await g.saveCard({ store: 'Shop', number: '1234 5678' });
  const c = await g.cards(); assert.equal(c.length, 1); assert.equal(c[0].number, '12345678'); await g.removeCard(c[0].id); assert.equal((await g.cards()).length, 0);
});
test('services: offers and photo are off until the toggle AND the key; every error is plain; the photo is queued offline', async () => {
  let key = false, online = true, mode = 'ok'; const k = kv();
  const s = createServices({ kv: k, online: () => online, call: async (n) => { if (n === 'grocery.status') return { offers: key, vision: key }; if (mode === 'limit') throw Object.assign(new Error(), { code: 'functions/resource-exhausted' });
    if (n === 'offers.list') return { offers: [{ store: 'Shop', productName: 'Milk', price: 1 }, { nope: 1 }] }; return { proposal: { items: [{ name: 'Milk', level: 'plenty' }, { name: 'Jam', level: 'weird' }] } }; } });
  assert.equal((await s.offers({})).code, 'off'); await s.setToggle('offers', true); await s.setToggle('photo', true); assert.equal((await s.offers({})).code, 'nokey'); key = true; await s.refresh();
  const o = await s.offers({ stores: ['Shop'] }); assert.equal(o.offers.length, 1); const img = { image: { mime: 'image/jpeg', base64: 'AAAA', w: 1, h: 1 }, known: [] };
  const ph = await s.pantryPhoto(img); assert.deepEqual(ph.items.map((i) => i.level), ['plenty', 'some']);
  mode = 'limit'; assert.equal((await s.pantryPhoto(img)).code, 'limit'); mode = 'ok'; online = false; const q = await s.pantryPhoto(img); assert.equal(q.queued, true); assert.equal((await s.queued()).length, 1);
  assert.equal((await s.pantryPhoto({})).code, 'unreadable'); assert.equal((await s.pantryPhoto({ image: { base64: 'A'.repeat(2.2 * 1024 * 1024) } })).code, 'toobig');
});
