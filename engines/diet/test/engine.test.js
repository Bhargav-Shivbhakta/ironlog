// The Diet engine on the real store (in-memory backend) and bus: records, events, the Grocery hand-off, setup, weekly check, pace, energy, partner sharing.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStore } from '../../../data/store/store.js';
import { createMemoryServer, createMemoryBackend } from '../../../data/store/memory-backend.js';
import { createBus } from '../../../core/bus/bus.js';
import { createPermit } from '../../../data/sharing-levels.js';
import { memoryKv } from '../../../data/sync/kv.js';
import { createDiet } from '../engine.js';
import { manifest } from '../manifest.js';
import { addDays } from '../../time/civil.js';
import { FOODS, GROCERY, clone } from './fixtures.js';

const tick = () => new Promise((r) => setTimeout(r, 0));
const settle = async () => { for (let i = 0; i < 5; i++) await tick(); };
const T = '2026-12-17';
const ANSWERS = { birthYear: 1996, heightCm: 175, weightKg: 80, sex: 'male', goal: 'lose', goalWeightKg: 74, paceKgWeek: 0.5, activity: 'active', proteinRule: 'active' };
function setup({ uid = 'ann', permit, server = createMemoryServer({ clock: () => 1000 }), today = T, inventory = null, partnerUid = null } = {}) {
  const bus = createBus({ now: () => 1 }), backend = createMemoryBackend({ server, clock: () => 900 }); let n = 0;
  const store = createStore({ backend, bus, ids: () => `id${uid}${++n}` }); store.plug({ session: () => ({ uid, hid: 'h1' }), permit });
  const events = []; for (const t of manifest.emits) bus.on(t, (e) => events.push([e.type, e.data]));
  const kv = memoryKv(); let day = today, tm = 5000;
  const diet = createDiet({ store, bus, today: () => day, now: () => (tm += 1), rand: () => 0.5, kv, inventory, partnerUid, appVersion: 't', textVersion: 'd' });
  return { diet, store, bus, events, server, kv, setDay: (d) => { day = d; } };
}
// foods (household), two recipes and a meal for the signed-in person
async function seed(s) {
  for (const f of FOODS) { const { id, ...d } = f; await s.store.create('foods', d, { id }); }
  await s.store.create('recipes', { name: 'Oat bowl', servings: 1, items: [{ foodId: 'oats', qty: 40, unit: 'g' }, { foodId: 'milk', qty: 1, unit: 'cup' }] }, { id: 'r-oats' });
  await s.store.create('recipes', { name: 'Rice bowl', servings: 2, items: [{ foodId: 'rice', qty: 200, unit: 'g' }, { foodId: 'oil', qty: 1, unit: 'tbsp' }] }, { id: 'r-bowl' });
  await s.store.create('meals', { profileId: 'ann', slot: 'Breakfast', name: 'Breakfast', time: '8:00 AM', icon: 'b', recipeIds: ['r-oats'] }, { id: 'm1' });
  await s.store.create('meals', { profileId: 'ann', slot: 'Lunch', name: 'Lunch', time: '1:00 PM', icon: 'l', recipeIds: ['r-bowl'] }, { id: 'm2' });
  await s.bus.idle();
}

test('the safety screen: under 18 is blocked, a flag means log only; the ticks are never stored, only the mode on the device', async () => {
  const s = setup();
  assert.deepEqual(await s.diet.setup.screen({ birthYear: 2012 }), { mode: 'blocked', support: false, showTotals: true });
  assert.equal((await s.kv.get('diet.mode')).mode, 'blocked');
  const r = await s.diet.setup.screen({ birthYear: 1990, flags: { eatingDisorder: true } }); assert.deepEqual([r.mode, r.support, r.showTotals], ['logOnly', true, false]);
  assert.deepEqual(await s.kv.get('diet.mode'), { mode: 'logOnly', version: 1, date: T });
  assert.equal(JSON.stringify(s.server.list('users/ann/goals')).includes('eatingDisorder'), false); assert.equal(s.server.list('users/ann/goals').length, 0, 'nothing written to the store');
  assert.equal((await s.diet.setup.save({ ...ANSWERS, flags: { condition: true } })).mode, 'logOnly'); assert.equal(s.server.list('users/ann/goals').length, 0);
  assert.equal((await s.diet.setup.screen({})).mode, 'needsInfo');
  assert.deepEqual(await s.diet.energy.forDate(T), { hidden: true }, 'log only: no calorie card');
});
test('setup saves the targets (the approved numbers), keeps the birth year only, and emits nutrition.goalsChanged', async () => {
  const s = setup(); const r = await s.diet.setup.save({ ...ANSWERS, birthdate: '1996-05-05', birthYear: undefined }); await settle(); await s.bus.idle();
  assert.equal(r.saved, true);
  const t = s.server.read('users/ann/goals/targets'), su = s.server.read('users/ann/goals/setup');
  assert.deepEqual([t.kcal, t.protein, t.fat, t.carbs, t.floor, t.offset, t.dateFrom, t.dateTo], [2161, 112, 60, 293, 1749, 550, '2027-02-22', '2027-04-09']);
  assert.equal(su.birthYear, 1996); assert.equal('birthdate' in su, false); assert.equal('flags' in su, false); assert.equal(s.server.read('users/ann/goals/pace'), undefined);
  assert.deepEqual(s.events.filter((e) => e[0] === 'nutrition.goalsChanged'), [['nutrition.goalsChanged', {}]]); assert.equal((await s.kv.get('diet.mode')).mode, 'targets');
  assert.deepEqual((await s.diet.targets()).kcal, 2161);
});
test('higher protein needs the confirm before anything is saved', async () => {
  const s = setup(); const a = await s.diet.setup.save({ ...ANSWERS, proteinRule: 'muscle' });
  assert.deepEqual([a.saved, a.needs], [false, ['highProtein']]); assert.equal(s.server.list('users/ann/goals').length, 0);
  const b = await s.diet.setup.save({ ...ANSWERS, proteinRule: 'muscle', ackProtein: true }); assert.equal(b.saved, true); assert.equal(s.server.read('users/ann/goals/targets').protein, 152);
});
test('faster pace: saved with a confirm and an audit line; today shows the in-app warning; one tap back; the weekly "yes" returns by itself', async () => {
  const s = setup(); await s.diet.setup.save({ ...ANSWERS, paceKgWeek: 0.8, fasterConfirmed: true });
  const p = s.server.read('users/ann/goals/pace'); assert.deepEqual([p.pace, p.confirmedOn, p.expiresOn, p.audit], [0.8, T, addDays(T, 28), { confirmedOn: T, appVersion: 't', textVersion: 'd' }]);
  assert.equal(s.server.read('users/ann/goals/targets').kcal, 1831);
  await s.store.create('checkins', { date: T, weight: 80 }, { id: T });
  const d = await s.diet.pace.today(); assert.deepEqual([d.active, d.dailyCardDue, d.line, d.surfaces.lockScreen], [true, true, 'Faster pace on. Eat at least 1,749 calories.', false]);
  await s.diet.pace.cardShown(); assert.equal((await s.diet.pace.today()).dailyCardDue, false);
  s.setDay(addDays(T, 8)); assert.equal((await s.diet.pace.today()).weeklyCheckDue, true);
  await s.diet.pace.answerWeekly(true); assert.equal((await s.diet.pace.today()).active, false); assert.equal(s.server.read('users/ann/goals/pace').pace, null);
  assert.equal((await s.diet.pace.confirm(0.8)).ok, true); await s.diet.pace.returnNow(); assert.equal(s.server.read('users/ann/goals/pace').pace, null);
  s.setDay(addDays(T, 40)); await s.diet.setup.save({ ...ANSWERS, paceKgWeek: 0.8, fasterConfirmed: true }); const e = s.server.read('users/ann/goals/pace'); assert.equal(e.pace, 0.8);
  s.setDay(addDays(T, 69)); assert.equal((await s.diet.pace.today()).forcedReturn, 'expired'); assert.equal((await s.diet.pace.today()).active, false);
});
test('diary: planned rows, eat, skip, quick add, copy day; events carry ids only; the diary kinds hold the same numbers the pure code gives', async () => {
  const s = setup(); await seed(s); await s.diet.setup.save(ANSWERS); s.events.length = 0;
  const rows = await s.diet.diary.rows(T); assert.deepEqual(rows.rows.map((r) => [r.key, r.status]), [['v:m1', 'planned'], ['v:m2', 'planned']]);
  const a = await s.diet.diary.setStatus(T, 'v:m1', 'eaten'); await s.bus.idle(); assert.equal(a.changed, true);
  const docs = s.server.list('users/ann/diary'); assert.equal(docs.length, 2, 'the plan of the day was created once'); const eaten = docs.find((d) => d.data.status === 'eaten');
  assert.deepEqual([eaten.data.mealId, eaten.data.profileId, eaten.data.owner], ['m1', 'ann', 'ann']);
  const t = await s.diet.diary.totals(T); assert.equal(Math.round(t.calories), 268);   // oats 40 g = 150 kcal; 1 cup milk = 236.588 ml = 2.36588 x 50 kcal = 118.3
  const b = await s.diet.diary.setStatus(T, 'v:m2', 'skipped'); await s.bus.idle(); assert.equal(b.changed, true);
  assert.deepEqual(s.events.map((e) => e[0]), ['meal.logged', 'meal.skipped']); assert.deepEqual(s.events[0][1], { diaryId: eaten.id, date: T, mealId: 'm1' });
  assert.deepEqual((await s.diet.diary.setStatus(T, 'v:m1', 'eaten')).changed, false, 'same status: no write');
  const q = await s.diet.diary.quickAdd(T, { name: 'Bar', kcal: 200, protein: 10 }); await s.bus.idle(); assert.equal((await s.diet.diary.totals(T)).calories > t.calories, true); assert.equal(s.events.at(-1)[0], 'meal.logged'); assert.equal(s.events.at(-1)[1].mealId, '');
  await s.diet.diary.remove(q.id); assert.equal(s.server.list('users/ann/diary').some((d) => d.id === q.id && !d.data.deleted), false);
  const c = await s.diet.diary.copyDay(addDays(T, 1)); assert.equal(c.count, 2); assert.equal(c.changed, true);   // the eaten and the skipped entry of today
  assert.equal((await s.diet.diary.rows(addDays(T, 1))).rows.every((r) => r.status === 'planned'), true);
});
test('Grocery hand-off: eating takes from stock through the injected inventory; low items come back; nothing is lost when Grocery is not there', async () => {
  let g = GROCERY(), writes = 0; const inventory = { read: async () => clone(g), write: async (x) => { g = x; writes++; } };
  const s = setup({ inventory }); await seed(s); await s.diet.setup.save(ANSWERS);
  const r = await s.diet.diary.setStatus(T, 'v:m2', 'eaten'); await s.bus.idle();   // rice (linked) and oil (linked)
  assert.equal(writes, 1); assert.ok(g.inventory['p-rice'].onHand < 0.9); assert.ok(g.inventory['p-oil'].onHand < 0.12);
  assert.deepEqual([g.inventory['p-rice'].status, g.inventory['p-oil'].status], ['25', 'low']);   // rice 0.9 -> 0.8 kg of a 5 kg pack; oil 0.12 -> 0.105 l of a 1 l pack
  assert.deepEqual(r.stock.low, [], 'oil is low but already on this week\'s shopping list, so Diet does not nag'); assert.equal(r.stock.skipped, false);
  const none = setup(); await seed(none); const r2 = await none.diet.diary.setStatus(T, 'v:m2', 'eaten'); assert.equal(r2.stock, undefined, 'no inventory plugged: the diary still saves'); assert.equal(none.server.list('users/ann/diary').length, 2);
  const missing = setup({ inventory: { read: async () => null, write: async () => { throw new Error('must not write'); } } }); await seed(missing); assert.equal((await missing.diet.diary.setStatus(T, 'v:m2', 'eaten')).stock.skipped, true);
});
async function weighIns(s, kgAt, eat) {
  for (let i = 13; i >= 0; i--) { const d = addDays(T, -i); if (kgAt(i) != null) await s.store.create('checkins', { date: d, weight: kgAt(i) }, { id: d }); if (eat) await s.store.create('diary', { date: d, profileId: 'ann', name: 'Day ' + i, detail: 'Quick add', servings: 1, recipeServings: 1, nutrition: { calories: eat }, status: 'eaten', consumption: [] }, { id: 'e' + i }); }
}
test('weekly check writes one proposal; only accepting changes the target; never below the floor; nothing changes by itself', async () => {
  const s = setup(); await s.diet.setup.save(ANSWERS);   // 2,161 kcal, floor 1,749
  await weighIns(s, (i) => (i % 2 === 0 ? 80 : null), 2800); await s.bus.idle();
  const r = await s.diet.weekly.check(); assert.equal(r.status, 'propose');   // eats 2,800, weight flat: real burn 2,800, wants 2,250, +89 from 2,161
  assert.deepEqual([r.proposed, r.current], [2250, 2161]); assert.equal(s.server.read('users/ann/goals/targets').kcal, 2161, 'unchanged until accepted');
  s.events.length = 0; const ac = await s.diet.weekly.accept(); await s.bus.idle(); assert.deepEqual(ac, { accepted: true, kcal: 2250 });
  const t = s.server.read('users/ann/goals/targets'); assert.deepEqual([t.kcal, t.fat, t.carbs, t.offset, t.adaptedOn], [2250, 63, 309, 461, T]);   // 2250 x .25 / 9 = 62.5 -> 63; (2250 - 448 - 567) / 4 = 308.75 -> 309; 2711 - 2250 = 461
  assert.deepEqual(s.events.map((e) => e[0]), ['nutrition.goalsChanged']); assert.deepEqual(await s.diet.weekly.accept(), { accepted: false }, 'the proposal is used once');
});
test('weekly check: below the floor offers choices and moves nothing; keep marks it closed', async () => {
  const s = setup(); await s.diet.setup.save(ANSWERS); await weighIns(s, (i) => 80 - (13 - i) * 0.0143, 1500); await s.bus.idle();   // eats 1,500, a little loss
  const r = await s.diet.weekly.check(); assert.equal(r.status, 'belowFloor'); assert.equal(s.server.read('users/ann/goals/targets').kcal, 2161);
  assert.equal((await s.diet.weekly.accept()).accepted, false); assert.equal((await s.diet.weekly.keep()).kept, true); assert.equal(await s.diet.weekly.open(), null);
  const n = setup(); await n.diet.setup.save(ANSWERS); assert.equal((await n.diet.weekly.check()).status, 'notEnough'); assert.equal(await n.diet.weekly.accept().then((x) => x.accepted), false);
});
test('Energy card from the stored check-in, workout and cardio; Training numbers come in through the injected estimators', async () => {
  const s = setup(); await s.diet.setup.save(ANSWERS);
  await s.store.create('checkins', { date: T, weight: 80, steps: 10000 }, { id: T });
  await s.store.create('workouts', { date: T, day: 'Monday', mode: 'regular', exercises: [], sessionDurationSec: 3600 }, { id: `${T}:regular:Monday` });
  await s.store.create('cardio', { date: T, machine: 'Treadmill', activeCal: 100 }); await s.store.create('diary', { date: T, profileId: 'ann', name: 'Lunch', detail: 'Quick add', servings: 1, recipeServings: 1, nutrition: { calories: 1838 }, status: 'eaten', consumption: [] }, { id: 'e1' });
  await s.bus.idle(); const c = await s.diet.energy.forDate(T);
  assert.deepEqual([c.atRest, c.moving, c.workouts, c.used, c.eaten, c.big, c.kind], [1749, 380, 420, 2549, 1838, 711, 'deficit']);   // lift 4 x 80 x 1 h = 320, cardio 100 as saved
  assert.equal(c.headline, '711 kcal under today'); assert.equal(c.remaining, 2161 - 1838);
  assert.equal((await s.diet.energy.forDate(addDays(T, -1))).moving, 962, 'a day with no steps uses the chosen activity (1749 x 0.55)');
  const withTraining = createDiet({ store: s.store, bus: s.bus, today: () => T, kv: s.kv, estimators: { cardio: () => ({ active: 150 }), cardioSteps: () => 4000 } });   // what the app shell wires from the Training engine
  const c2 = await withTraining.energy.forDate(T); assert.deepEqual([c2.workouts, c2.moving], [320 + 150, 228]);   // the estimator replaces the saved 100; 6,000 of the 10,000 steps are left over: 6,000 x 80 x 0.000475
  const none = setup(); assert.deepEqual(await none.diet.energy.forDate(T), { empty: true, label: 'Add body stats' });
});
test("a partner's diary is read from the server and the store's permit decides; the partner can never be written", async () => {
  const server = createMemoryServer({ clock: () => 1000 }), me = 'bob'; let level = 'view';
  const ann = setup({ uid: 'ann', server }); await seed(ann); await ann.diet.setup.save(ANSWERS); await ann.diet.diary.quickAdd(T, { name: 'Snack', kcal: 321 }); await ann.bus.idle();
  const permit = createPermit({ me: () => me, partnerOf: () => 'ann', levelOf: () => level });
  const bob = setup({ uid: me, server, permit, partnerUid: 'ann' });
  assert.equal(Math.round((await bob.diet.diary.totals(T, { owner: 'ann' })).calories), 321); assert.deepEqual(await bob.diet.diary.goals({ owner: 'ann' }), { goals: { calories: 2161, protein: 112, carbs: 293, fat: 60 }, micro: { satFat: 20, sugar: 50 } });
  level = 'none'; await assert.rejects(bob.diet.diary.totals(T, { owner: 'ann' }), /permission|access/);
  assert.equal(server.list('users/ann/diary').length, 1, 'bob wrote nothing into her diary');
});
test('the manifest declares exactly what the engine emits and uses; no new event types or kinds', async () => {
  const { CATALOGUE } = await import('../../../core/bus/catalogue.js'), { KINDS } = await import('../../../data/kinds.js').catch(() => ({}));
  for (const t of manifest.emits) assert.ok(CATALOGUE.has(t), t + ' is in the event catalogue');
  assert.deepEqual(manifest.emits, ['meal.logged', 'meal.skipped', 'recipe.saved', 'nutrition.goalsChanged']);
  if (KINDS) for (const k of [...manifest.kinds.reads, ...manifest.kinds.writes]) assert.ok(KINDS.has ? KINDS.has(k) : k in KINDS, k + ' is a registered kind');
});
