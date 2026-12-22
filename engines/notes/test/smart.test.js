// Prices, places, drawings, shared text and the engine calls behind them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { parsePrice, totals, placeHits, cleanDrawing, cleanPlace, shared, pathOf, metres } from '../smart.js';
import { createDevNotes } from '../../../features/notes/dev.js';

test('prices: plain, currency and grouped numbers; words are refused; the total counts what is left', () => {
  assert.equal(parsePrice('4.50'), 4.5); assert.equal(parsePrice('₹ 60'), 60); assert.equal(parsePrice('1,250'), 1250); assert.equal(parsePrice('two'), null); assert.equal(parsePrice('-3'), null); assert.equal(parsePrice(''), null);
  assert.deepEqual(totals([{ price: 2.5 }, { price: 1.1, done: true }, { t: 'x' }]), { n: 2, total: 3.6, left: 2.5 }); assert.equal(totals([{ t: 'x' }]), null);
});
test('places: opening at home says nothing; arriving and leaving fire once; a vague reading changes nothing', () => {
  const p = cleanPlace({ name: 'Market', lat: 10, lng: 20, radius: 250 }), list = [{ id: 'a', place: p }], st = new Map(), at = (lat, acc = 10) => placeHits(list, { lat, lng: 20, accuracy: acc }, st).length;
  assert.ok(Math.abs(metres({ lat: 10, lng: 20 }, { lat: 10.001, lng: 20 }) - 111) < 1);
  assert.equal(at(10.02), 0); assert.equal(at(10.0001, 900), 0); assert.equal(at(10.0001), 1); assert.equal(at(10.0001), 0); assert.equal(at(10.0026), 0 /* inside the slack */); assert.equal(at(10.02), 0 /* an arrive reminder says nothing on leaving */);
  const leave = [{ id: 'b', place: { ...p, on: 'leave' } }], s2 = new Map(); assert.equal(placeHits(leave, { lat: 10, lng: 20 }, s2).length, 0); assert.equal(placeHits(leave, { lat: 10.02, lng: 20 }, s2).length, 1);
  assert.equal(cleanPlace({ lat: 100, lng: 0 }), null);
});
test('drawings are rounded, capped and drawn as paths', () => {
  const d = cleanDrawing({ s: [{ c: 'pink', w: 9, p: [1.4, 2.6, 3, 4] }, { p: [] }] }); assert.deepEqual(d.s, [{ c: 'ink', w: 3, p: [1, 3, 3, 4] }]); assert.equal(pathOf(d.s[0].p), 'M1 3L3 4'); assert.equal(cleanDrawing({ s: [] }), null);
  const big = cleanDrawing({ s: [{ p: Array(40000).fill(5) }] }); assert.equal(big.s[0].p.length, 12000); assert.ok(JSON.stringify(big).length < 120000);
});
test('shared text: a recipe gives its ingredient lines and its link; only http links are kept', () => {
  const r = shared({ title: 'Lemon rice', text: 'Ingredients\n- 2 cups rice\n- 1 lemon\nMethod\nBoil it.\nhttps://example.org/r' });
  assert.deepEqual(r.items, ['2 cups rice', '1 lemon']); assert.equal(r.url, 'https://example.org/r'); assert.equal(shared({ url: 'javascript:alert(1)' }).url, '');
});
const dev = () => createDevNotes({ today: () => '2026-12-22', nowMin: () => 600, keys: { circles: 1 } });
const byTitle = (E, t) => E.ordered('edit').find((h) => h.title === t);
test('engine: price, photo, drawing, place and voice are saved, searchable where they are words, and each undoes', async () => {
  const { engine: E } = await dev(), r = await E.newList({ title: 'Shop', items: ['Oil', 'Rice'] }), id = r.ids.find((x) => E.headOf(x)), it = E.itemsOf(id)[0].id;
  const a = await E.setPrice(id, it, '6.50'); assert.deepEqual(E.totals(id), { n: 1, total: 6.5, left: 6.5 }); await a.undo(); assert.equal(E.totals(id), null);
  assert.equal(await E.setPrice(id, it, 'lots'), null); assert.match(E.lastWhy(), /not a price/);
  const p = await E.setPic(id, it, 'data:image/jpeg;base64,AAAA'); assert.ok(E.itemsOf(id)[0].pic); await p.undo(); assert.ok(!E.itemsOf(id)[0].pic); assert.equal(await E.setPic(id, it, 'https://x/y.png'), null);
  const d = await E.setDrawing(id, { s: [{ p: [1, 1, 5, 5] }] }); assert.equal(E.headOf(id).drawing.s.length, 1); await d.undo(); assert.ok(!E.headOf(id).drawing);
  await E.setPlace(id, { name: 'Market', lat: 1, lng: 2 }); assert.equal(E.placeReminders().length, 1); assert.ok(E.search('market').some((x) => x.id === id)); await E.setPlace(id, null); assert.equal(E.placeReminders().length, 0);
  const v = await E.addVoice(id, { key: 'k1', secs: 3, text: 'eggs and milk' }); assert.equal(E.itemsOf(id).length, 4); await v.undo(); assert.equal(E.itemsOf(id).length, 2); assert.ok(!(E.headOf(id).voice || []).length);
});
test('engine: a trip makes one packing list, a recipe adds only what is missing, shared text becomes a note or a list', async () => {
  const { engine: E } = await dev(), trips = await E.comingTrips(); assert.equal(trips.length, 1); await E.packFor(trips[0].ref); assert.ok(byTitle(E, 'Pack for Trip to the coast')); assert.equal((await E.comingTrips()).length, 0);
  const r = await E.newList({ title: 'Week', items: ['rice'] }), id = r.ids.find((x) => E.headOf(x)); assert.deepEqual(await E.recipePreview(id, 'r1'), ['Chicken thighs', 'Spinach']);
  await E.saveShared({ title: 'A page', text: 'Read <b>this</b>', url: 'https://example.org' }, 'note'); const n = byTitle(E, 'A page'); assert.ok(n.html.includes('&lt;b') && !n.html.includes('<b>this'));
  await E.saveShared({ text: '1 lemon\n2 cups rice' }, 'into', id); assert.equal(E.itemsOf(id).length, 3);
});
test('suggestions come from your own past items, never what is already on the list', async () => {
  const { engine: E } = await dev(); await E.newList({ title: 'Old', items: ['Zucchini', 'Zest'] }); const b = await E.newList({ title: 'New', items: ['Zest'] }), id = b.ids.find((x) => E.headOf(x));
  assert.deepEqual(E.typeAhead('z', id), ['Zucchini']); assert.deepEqual(E.typeAhead('', id), []);
});
