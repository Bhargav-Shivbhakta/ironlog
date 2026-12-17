// The app pages: recipes, ingredients, slots, history, goals, export / import, the programme menu, and Cook together.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStore } from '../../../data/store/store.js';
import { createMemoryServer, createMemoryBackend } from '../../../data/store/memory-backend.js';
import { createBus } from '../../../core/bus/bus.js';
import { memoryKv } from '../../../data/sync/kv.js';
import { createDiet } from '../engine.js';
import { cookTogether, checkRecipe, portionsFor, shoppingFor } from '../cook.js';
import * as P from '../programme.js';
import { FOODS } from './fixtures.js';

const T = '2026-12-17';
async function make(uid = 'ann') {
  const bus = createBus({ now: () => 1 }), server = createMemoryServer({ clock: () => 1000 }), backend = createMemoryBackend({ server, clock: () => 900 }); let n = 0;
  const store = createStore({ backend, bus, ids: () => 'i' + ++n }); store.plug({ session: () => ({ uid, hid: 'h' }), permit: () => false });
  const diet = createDiet({ store, bus, today: () => T, now: (() => { let t = 5000; return () => ++t; })(), rand: () => 0.5, kv: memoryKv(), appVersion: 't', textVersion: 'd' });
  for (const f of FOODS) { const { id, ...d } = f; await store.create('foods', d, { id }); }
  return { diet, store, L: diet.library };
}
const rec = (name, ids) => ({ name, servings: 2, items: ids.map((foodId) => ({ foodId, qty: 100, unit: 'g' })) });

test('recipes: save validates, remove is soft and undo brings it back', async () => {
  const { L, diet } = await make();
  assert.equal((await L.recipes.save({ name: '', items: [{ foodId: 'oats', qty: 1, unit: 'g' }] })).why, 'name');
  assert.equal((await L.recipes.save({ name: 'X', items: [{ foodId: 'nope', qty: 1, unit: 'g' }] })).why, 'items', 'unknown foods are dropped');
  const r = await L.recipes.save({ ...rec('Big pot', ['oats']), batch: { on: true, days: 3, perDay: 2, cookedG: 900 } }); assert.ok(r.ok);
  const got = (await diet.recipes.list()).find((x) => x.id === r.id); assert.deepEqual(got.batch, { on: true, days: 3, perDay: 2, cookedG: 900 });
  const del = await L.recipes.remove(r.id); assert.equal((await diet.recipes.list()).some((x) => x.id === r.id), false);
  await del.undo(); assert.equal((await diet.recipes.list()).some((x) => x.id === r.id), true);
});
test('ingredients: one used by a recipe cannot be removed, and the recipes are named', async () => {
  const { L } = await make(); await L.recipes.save(rec('Porridge', ['oats']));
  const x = await L.foods.remove('oats'); assert.equal(x.ok, false); assert.deepEqual(x.usedBy, ['Porridge']);
  assert.equal((await L.foods.remove('milk')).ok, true);
  const f = await L.foods.save({ name: 'Mystery', calories: 'abc', protein: 5 }); assert.ok(f.ok);
});
test('slots: a person can add, change and remove meals', async () => {
  const { L } = await make(); const a = await L.slots.save({ slot: 'Supper', time: '9:00 PM' }); assert.ok(a.ok);
  assert.equal((await L.slots.list()).find((m) => m.id === a.id).time, '9:00 PM'); await L.slots.remove(a.id); assert.equal((await L.slots.list()).length, 0);
});
test('history lists days with food; removing a day is one undo', async () => {
  const { diet, L } = await make(); await diet.diary.quickAdd(T, { name: 'Cake', kcal: 300 }); await diet.diary.quickAdd('2026-12-10', { name: 'Pie', kcal: 500 });
  const h = await L.history(30); assert.deepEqual(h.map((d) => d.date), [T, '2026-12-10']);
  const r = await L.removeDay('2026-12-10'); assert.equal(r.count, 1); assert.equal((await L.history(30)).length, 1);
  await r.undo(); assert.equal((await L.history(30)).length, 2);
  assert.equal((await L.progress(7)).length, 7);
});
test('goals: bounded, never under the floor, undo restores', async () => {
  const { diet, L } = await make(); await diet.setup.put('targets', { kcal: 2000, protein: 120, carbs: 220, fat: 65, floor: 1500 });
  assert.equal((await L.goals.set({ kcal: 1200, protein: 100, carbs: 100, fat: 50 })).why, 'floor');
  assert.equal((await L.goals.set({ kcal: 2000, protein: 'x', carbs: 1, fat: 1 })).why, 'protein');
  const r = await L.goals.set({ kcal: 2200, protein: 140, carbs: 250, fat: 70 }); assert.ok(r.ok); assert.equal((await diet.setup.rec('targets')).kcal, 2200);
  await r.undo(); assert.equal((await diet.setup.rec('targets')).kcal, 2000);
});
test('export then import into another account restores recipes, foods and meals; a bad file is refused with words', async () => {
  const a = await make(); await a.L.recipes.save(rec('Porridge', ['oats'])); await a.diet.diary.quickAdd(T, { name: 'Cake', kcal: 300 });
  const file = await a.L.exportAll(); assert.equal(file.app, 'diet'); assert.ok(file.recipes.length === 1 && file.diary.length === 1);
  const b = await make('bob'); assert.deepEqual(b.L.inspect('{').why, 'This is not a Diet file.'); assert.equal(b.L.inspect('{"app":"x"}').ok, false);
  assert.equal(b.L.inspect(JSON.stringify({ app: 'diet', version: 9 })).why, 'This file is from a newer version of the app.');
  assert.equal(b.L.inspect(JSON.stringify({ app: 'diet', version: 1, recipes: 'no' })).ok, false);
  const r = await b.L.importAll(file); assert.ok(r.ok && r.count > 0); assert.equal((await b.diet.recipes.list()).length, 1);
  assert.equal((await b.diet.recipes.list())[0].name, 'Porridge'); const again = await b.L.importAll(file); assert.ok(again.ok); assert.equal((await b.diet.recipes.list()).length, 1, 'importing twice does not double');
});
test('programme menu: phases swap the targets, remember the old ones, and put them back', async () => {
  const { diet, L } = await make(); await diet.setup.put('targets', { kcal: 2000, protein: 120, carbs: 220, fat: 65 });
  await L.menus.attach({ id: 'pg', name: 'Spring block', link: { app: 'training', id: 'p1' }, phases: [{ name: 'Build', from: '2026-12-01', to: '2026-12-31', kcal: 2600, protein: 160 }, { name: 'bad', from: '2026-13-01', to: 'x', kcal: 1, protein: 1 }] });
  assert.equal((await L.menus.get()).programmes[0].phases.length, 1, 'a bad phase is dropped');
  const u = await L.menus.use('pg'); assert.equal(u.targets.kcal, 2600); assert.equal((await diet.setup.rec('targets')).kcal, 2600);
  await L.menus.use('pg'); await L.menus.putBack(); assert.equal((await diet.setup.rec('targets')).kcal, 2000, 'the first backup survives a second use');
  assert.equal(await L.menus.putBack(), null); assert.equal(P.phaseFor((await L.menus.get()).programmes[0], '2027-02-01'), null);
  assert.equal(await L.menus.use('nope'), null);
});
const A = (...k) => ({ answered: true, items: k.map(([key, strength]) => ({ key, strength })) }), none = { answered: true, none: true, items: [] };
test('Cook together: everyone is checked, any number of people, the first red wins, unanswered is not safe', async () => {
  const { diet, store } = await make(); const S = (await diet.diary.state()).S;
  S.recipes = [{ id: 'a', name: 'Oat bowl', servings: 1, items: [{ foodId: 'oats', qty: 60, unit: 'g' }, { foodId: 'milk', qty: 250, unit: 'ml' }] }, { id: 'b', name: 'Rice', servings: 1, items: [{ foodId: 'rice', qty: 150, unit: 'g' }] }];
  S.foods.find((f) => f.id === 'rice').allergens = []; S.foods.find((f) => f.id === 'rice').source = 'label';
  const five = [{ id: 1, name: 'A', allergies: none }, { id: 2, name: 'B', allergies: A(['milk', 'allergy']) }, { id: 3, name: 'C', allergies: A(['wheat', 'intolerance']) }, { id: 4, name: 'D', allergies: none }, { id: 5, name: 'E', allergies: none }];
  const r = cookTogether(S, five);
  const bowl = checkRecipe(S, S.recipes[0], five); assert.equal(bowl.worst, 'red'); assert.equal(bowl.per.find((p) => p.id === 2).level, 'red'); assert.equal(bowl.per.find((p) => p.id === 3).level, 'amber'); assert.equal(bowl.per.find((p) => p.id === 1).level, 'none');
  assert.deepEqual(r.ok.map((x) => x.name), ['Rice']); assert.deepEqual(r.blocked.map((x) => x.name), ['Oat bowl']);
  const unans = checkRecipe(S, S.recipes[1], [{ id: 9, name: 'Z', allergies: null }]); assert.equal(unans.ok, false, 'a person who has not answered is not treated as safe');
  const pt = portionsFor(S, S.recipes[1], [{ id: 1, name: 'A', kcal: 600 }, { id: 2, name: 'B' }, { id: 3, name: 'C', kcal: 10 }]); assert.equal(pt[1].servings, 1); assert.equal(pt[2].servings, 0.5); assert.ok(pt[0].servings > 1 && pt[0].servings <= 3);
  const sh = shoppingFor(S, S.recipes[1], [{ servings: 2 }, { servings: 1.5 }]); assert.equal(sh.servings, 3.5); assert.equal(sh.lines[0].qty, 525);
  const conf = checkRecipe(S, S.recipes[1], [{ id: 1, name: 'A', allergies: none }, { id: 7, name: 'Bo', confirm: true, allergies: null }]); assert.equal(conf.ok, false, 'a household member who keeps the list private must confirm'); assert.equal(conf.per[1].level, 'confirm'); assert.match(conf.per[1].lines[0], /Ask Bo to confirm/);
  assert.equal(cookTogether(S, [], S.recipes).people, 0);
});
test('water days: read from the Water app records, with the goal it had', async () => {
  const { store, L } = await make(); await store.create('waterPlan', { goal: 2000 }, { id: 'settings' });
  await store.create('water', { date: '2026-12-16', totalMl: 2100, goalMl: 2500, sips: [] }, { id: '2026-12-16' }); await store.create('water', { date: '2026-12-15', totalMl: 1500, goalMl: null, sips: [] }, { id: '2026-12-15' }); await store.create('water', { date: '2026-12-14', totalMl: 0, sips: [] }, { id: '2026-12-14' });
  assert.deepEqual(await L.waterDays(7), [{ date: '2026-12-15', ml: 1500, goalMl: 2000 }, { date: '2026-12-16', ml: 2100, goalMl: 2500 }]);
});
test('habits and the pinned food are records in the store, so another device of the same person reads them', async () => {
  const a = await make(); await a.diet.habits.set({ list: [{ id: 'h1', name: 'Walk' }], log: { [T]: { h1: true } } }); await a.diet.pin.set({ foodId: 'oats' });
  assert.deepEqual((await a.diet.habits.get()).list, [{ id: 'h1', name: 'Walk' }]); assert.equal((await a.diet.pin.get()).foodId, 'oats');
  const raw = await a.store.get({ kind: 'goals', id: 'habits' }); assert.ok(raw && raw.list.length === 1, 'it is in goals/habits, not on the device');
});
test('household allergies: shared list only, default yes, private or refused means hidden', async () => {
  const a = await make('ann'); await a.diet.allergies.set({ answered: true, none: false, items: [{ key: 'peanuts', strength: 'allergy' }] });
  assert.equal((await a.diet.allergies.get()).share, true, 'default yes');
  await a.diet.allergies.set({ answered: true, none: false, items: [{ key: 'peanuts', strength: 'allergy' }], share: false }); assert.equal((await a.diet.allergies.get()).share, false);
  const { setAllergy, setNone, emptyAllergies, sharesAllergies } = await import('../allergen.js'); const x = setAllergy({ ...emptyAllergies(), share: false }, 'milk', 'allergy'); assert.equal(x.share, false, 'changing the list keeps the choice'); assert.equal(setNone(x, true).share, false); assert.equal(sharesAllergies(null), true);
  assert.deepEqual(await a.diet.allergies.of('nobody'), { hidden: true }, 'no record or no access: hidden, never guessed');
});
test('household allergies: a member who shares is readable by the other, one who does not stays hidden', async () => {
  const server = createMemoryServer({ clock: () => 1000 }); const mk = (uid, permit) => { const bus = createBus({ now: () => 1 }), backend = createMemoryBackend({ server, clock: () => 900 }); let n = 0, t = 5000;
    const store = createStore({ backend, bus, ids: () => uid + ++n }); store.plug({ session: () => ({ uid, hid: 'h' }), permit }); return createDiet({ store, bus, today: () => T, now: () => ++t, rand: () => 0.5, kv: memoryKv(), partnerUid: uid === 'ann' ? 'bob' : 'ann' }); };
  const bob = mk('bob', () => false), ann = mk('ann', () => true);
  await bob.allergies.set({ answered: true, none: false, items: [{ key: 'milk', strength: 'intolerance' }], share: true });
  const r = await ann.allergies.of('bob'); assert.deepEqual(r.items, [{ key: 'milk', strength: 'intolerance' }]); assert.deepEqual(ann.household(), ['bob']);
  await bob.allergies.set({ answered: true, none: false, items: [{ key: 'milk', strength: 'intolerance' }], share: false }); assert.deepEqual(await ann.allergies.of('bob'), { hidden: true });
});
