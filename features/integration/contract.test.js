import test from 'node:test';
import assert from 'node:assert/strict';
import { PROVIDES, NEEDS, missing, extra, listed } from './contract.js';
import { APPS } from './adapters/index.js';
import { makeHousehold } from './harness.js';

test('provider side: every adapter has exactly the methods of PROVIDES, with the stated number of arguments (at most)', async () => {
  const h = await makeHousehold({ seed: false });
  assert.deepEqual([...APPS].sort(), Object.keys(PROVIDES).sort());
  for (const app of APPS) {
    const a = await h.adapter(app);
    assert.deepEqual(missing(app, a), [], app + ' lacks methods'); assert.deepEqual(extra(app, a), [], app + ' has methods the contract does not list');
    for (const [m, n] of Object.entries(PROVIDES[app])) assert.ok(a[m].length <= n, `${app}.${m} takes ${a[m].length} arguments, the contract says ${n}`);
  }
  h.stop();
});

test('consumer side: every cross-app call in NEEDS is a method a provider has', () => {
  for (const [consumer, calls] of Object.entries(NEEDS)) for (const c of calls) assert.ok(listed(c), `${consumer} needs ${c}, which no adapter provides`);
});

test('consumer side: every call the engines and rules really make across apps is listed (recorded over a real day of use)', async () => {
  const h = await makeHousehold({ hhmm: '17:40' }), seen = new Set(), orig = h.adapter;
  h.adapter = async (app) => { const a = await orig(app); return new Proxy(a, { get: (t, k) => (typeof t[k] === 'function' ? (...x) => { seen.add(app + '.' + String(k)); return t[k](...x); } : t[k]) }); };
  const T = '2026-12-17', t = await h.engine('training'), c = await h.engine('chores'), d = await h.engine('diet'), td = await h.engine('todo'), s = await h.engine('schedule');
  await t.saveWorkout({ date: T, day: 'Thursday', exercises: [{ id: 'e', name: 'Bench press', sets: [{ weight: 50, reps: 5, type: 'working' }] }] }); await t.finishWorkout({ date: T, day: 'Thursday', startedAt: 1, endedAt: 2000000 });
  await c.done('c3', { who: 'alex' }); await d.diary.logMeal(T, 'm-bf', ['r-oats']); await d.diary.applyPlan([{ date: '2026-12-18', mealId: 'm-di', recipeIds: ['r-dinner'] }]);
  await (await h.engine('grocery')).addLine({ productId: 'p-tofu', qty: 1 }); await h.automations.checkNow(); await h.settle();
  await s.day(T); await td.needsYou(); await td.blockLabels(); await td.fitProposal(); await c.day.fit('alex'); await c.day.agenda(T, T);
  const known = new Set(Object.values(NEEDS).flat()), rule = new Set(['schedule.blocks', 'schedule.tick', 'schedule.setBlock', 'schedule.openLinked']);
  const unlisted = [...seen].filter((x) => !known.has(x) && !rule.has(x) && !/^(grocery|training|budget|todo|diet|chores|schedule|water|calendar)\.(find|add|remove|tick|bill|billsDue|pay|unpay|forBlock|trip|listed|lowStock|addLow|addPlan|fromPlan|planNeeds|targetsFor|taggedProducts|dietInventory|pantryNames|pantry|plannedCost|addExpense|removeExpense|isTrainingDay|isHeavyDay|foodAllowance|due|sourceItems)$/.test(x));
  assert.deepEqual(unlisted, []); for (const x of seen) assert.ok(listed(x), x + ' is not in PROVIDES');
  assert.ok(seen.size >= 10, 'the day used the adapters: ' + [...seen].join(' '));
  h.stop();
});
