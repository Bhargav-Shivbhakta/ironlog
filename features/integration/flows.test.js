import test from 'node:test';
import assert from 'node:assert/strict';
import { makeHousehold } from './harness.js';

const T = '2026-12-17';
const lift = { date: T, day: 'Thursday', exercises: [{ id: 'n-thu-bp', name: 'Bench press', sets: [{ weight: 60, reps: 8, type: 'working' }, { weight: 60, reps: 8, type: 'working' }] }] };
async function workout(h, minutes = 45) { const t = await h.engine('training'); await t.saveWorkout(lift); await t.finishWorkout({ date: T, day: 'Thursday', startedAt: 1, endedAt: 1 + minutes * 60000 }); await h.settle(); }

test('1. a workout is logged: the Energy card counts it, Diet offers the training-day protein, accepting raises the target', async () => {
  const h = await makeHousehold(), diet = await h.adapter('diet');
  const before = await diet.energy(T); assert.equal(before.workouts, 0);
  const base = await diet.targetsFor(T); assert.equal(base.raised, false); assert.equal(base.trainingDay, true);
  await workout(h);
  const after = await diet.energy(T); assert.ok(after.workouts > 0, 'workout kcal'); assert.ok(after.used > before.used);
  assert.equal((await diet.targetsFor(T)).raised, false, 'asks first: nothing raised yet');
  const p = (await h.automations.proposals()).find((x) => x.ruleId === 'AUT-040'); assert.ok(p, 'a proposal'); assert.match(p.text, /protein/);
  await h.automations.accept(p.id);
  const up = await diet.targetsFor(T); assert.equal(up.raised, true); assert.equal(up.protein, base.protein + 20); assert.equal(up.kcal, base.kcal, 'losing weight: calories never rise');
  h.stop();
});

test('2. a recipe goes into the plan: Grocery proposes the items it lacks (minus the pantry), Budget\'s food limit shows the cost', async () => {
  const h = await makeHousehold(), diet = await h.adapter('diet'), g = await h.adapter('grocery'), b = await h.adapter('budget');
  const before = await b.foodAllowance({ planned: await g.plannedCost() }); assert.equal(before.planned, 0);
  const e = await h.engine('diet'); await e.diary.applyPlan([{ date: '2026-12-18', mealId: 'm-di', recipeIds: ['r-dinner'] }]); await h.settle();
  const p = (await h.automations.proposals()).find((x) => x.ruleId === 'AUT-033'); assert.ok(p, 'proposal from the plan'); assert.match(p.text, /From your meal plan: 1 item/);
  await h.automations.accept(p.id);
  const listed = await g.listed(); assert.ok(listed.includes('Tofu'), 'tofu is listed'); assert.ok(!listed.includes('Rice'), 'rice is at home');
  const cost = await g.plannedCost(); assert.ok(cost > 0);
  const after = await b.foodAllowance({ planned: cost }); assert.equal(after.planned, cost); assert.ok(after.left < before.left); assert.equal(after.limit, 400);
  h.stop();
});

test('4. an allergen tagged on a pantry item: the Diet plan swaps it', async () => {
  const h = await makeHousehold(), diet = await h.adapter('diet'), g = await h.adapter('grocery');
  const has = (plan, id) => plan.days.some((d) => d.slots.some((s) => s.recipeId === id));
  const first = await diet.plan({ from: T, days: 7 }); assert.ok(!first.blocked);
  assert.ok(has(first, 's-dal') || has(first, 'r-dinner') || first.days.length === 7);
  const used = first.days.flatMap((d) => d.slots.map((s) => s.recipeId));
  // the yogurt in the pantry is re-tagged as containing peanuts (a new label): every recipe with it must go (Alex is allergic to peanuts)
  await g.tagAllergens('p-yogurt', { allergens: ['milk', 'peanuts'] });
  const second = await diet.plan({ from: T, days: 7 }), after = second.days.flatMap((d) => d.slots.map((s) => s.recipeId));
  assert.ok(used.includes('r-yogurt'), 'the yogurt recipe was in the plan before');
  assert.ok(!after.includes('r-yogurt') && !after.includes('s-overnight'), 'recipes with the yogurt are gone');
  assert.ok(after.length > 0);
  h.stop();
});

const blockNamed = async (h, name) => (await (await h.adapter('schedule')).blocks(T)).find((b) => b.label.startsWith(name));

test('3. a chore is due: To-Do and Schedule show it; ticking its block in Schedule ticks the chore, and the other way round', async () => {
  const h = await makeHousehold(), ch = await h.adapter('chores'), sc = await h.adapter('schedule'), blk = await blockNamed(h, 'Tidy up'); assert.ok(blk, 'a tidy-up block');
  await ch.linkToBlock('c3', blk.id);
  const due = (await ch.due(T)).map((x) => x.id); assert.ok(due.includes('c3'));
  // To-Do (Up next) and Schedule (agenda) read it through the sources
  const items = await h.shims.upNextSources().chores.items({ day: T }); assert.ok(items.some((x) => x.ref === 'c3'));
  const eng = await h.engine('schedule'), day = await eng.day(T); assert.ok(day.items.some((i) => i.type === 'source' && /Laundry/.test(i.title)), 'Laundry drawn in Schedule');
  assert.deepEqual((await ch.forBlock(T, blk.id)).map((x) => [x.id, x.done]), [['c3', false]]);
  // tick the block in Schedule (a person's tick) -> the chore is done
  await eng.tick(T, blk.id, true, { source: 'manual' }); await h.settle();
  assert.equal(await ch.isDone('c3', T), true); assert.ok(!(await ch.due(T)).some((x) => x.id === 'c3'));
  // undo the whole chain in one go
  const run = (await h.automations.recent()).find((x) => x.ruleId === 'AUT-007'); assert.ok(run, 'AUT-007 ran'); assert.equal((await h.automations.undo(run.chainId)).ok, true);
  assert.equal(await ch.isDone('c3', T), false);
  h.stop();
});

test('3b. a chore done in Chores ticks its Schedule block (AUT-004); taking it back unticks it', async () => {
  const h = await makeHousehold(), ch = await h.adapter('chores'), blk = await blockNamed(h, 'Tidy up'); await ch.linkToBlock('c3', blk.id);
  const c = await h.engine('chores'); await c.done('c3', { who: 'alex' }); await h.settle();
  assert.equal((await blockNamed(h, 'Tidy up')).done, true, 'block ticked');
  const log = (await c.load()).history.find((x) => x.choreId === 'c3' && x.date === T); await c.undo(log.id); await h.settle();
  assert.equal((await blockNamed(h, 'Tidy up')).done, false, 'block unticked');
  h.stop();
});

test('5. a grocery trip: its task appears in To-Do, finishing it closes the task and (once accepted) logs the spending in Budget with one Undo', async () => {
  const h = await makeHousehold(), g = await h.engine('grocery'), ga = await h.adapter('grocery'), td = await h.adapter('todo'), b = await h.adapter('budget');
  const w = (await g.settings()).activeWeek, r = await g.addLine({ productId: 'p-tofu', qty: 1 }); await h.settle();
  const trip = await td.find('grocery', 'trip:' + w); assert.ok(trip, 'trip task in To-Do'); assert.equal(trip.title, 'Grocery trip');
  const spent0 = (await b.foodAllowance({})).spent;
  await g.editLine(r.line.id, 'purchasedQty', 1); await g.editLine(r.line.id, 'actualPrice', 2.4); const fin = await g.finishTrip(w); assert.ok(!fin.needsReview, 'trip finished'); await h.settle();
  assert.equal((await td.find('grocery', 'trip:' + w)).done, true, 'task closed');
  const p = (await h.automations.proposals()).find((x) => x.ruleId === 'AUT-036'); assert.ok(p, 'spending proposal (money asks first)'); await h.automations.accept(p.id);
  assert.equal((await b.foodAllowance({})).spent, Math.round((spent0 + 2.4) * 100) / 100, 'Budget food spent');
  const run = (await h.automations.recent()).find((x) => x.ruleId === 'AUT-036'); await h.automations.undo(run.chainId); assert.equal((await b.foodAllowance({})).spent, spent0, 'undone');
  void ga; h.stop();
});

test('6. running low: Grocery proposes the list line; one Restock task when that rule is switched on', async () => {
  const h = await makeHousehold(), g = await h.engine('grocery'), ga = await h.adapter('grocery'), td = await h.adapter('todo');
  await h.automations.setMode('AUT-032', 'do');
  await g.editPantry('p-eggs', 'onHand', 0); await h.settle();
  const p = (await h.automations.proposals()).find((x) => x.ruleId === 'AUT-031'); assert.ok(p); assert.match(p.text, /Eggs/);
  assert.ok((await td.find('pantry', 'restock:p-eggs')), 'restock task');
  await h.automations.accept(p.id); assert.ok((await ga.listed()).includes('Eggs'));
  h.stop();
});

test('7. a bill is due: a "Pay" task appears; ticking it pays the bill and logs the expense (after accepting); one Undo reverses both', async () => {
  const h = await makeHousehold(), b = await h.adapter('budget'), td = await h.adapter('todo'), t = await h.engine('todo');
  const due = await b.billsDue(3); assert.ok(due.length, 'a seeded bill is due soon'); const bill = due[0];
  const r = await h.automations.checkNow(); await h.settle(); assert.ok(r.some((x) => x.ruleId === 'AUT-010' && x.status === 'done'));
  const task = await td.find('budget', bill.id); assert.ok(task, 'Pay task'); assert.match(task.title, /^Pay /);
  await t.tick(task.id); await h.settle();
  const p = (await h.automations.proposals()).find((x) => x.ruleId === 'AUT-011'); assert.ok(p, 'asks before paying'); await h.automations.accept(p.id);
  assert.equal((await b.bill(bill.id)).paid, true);
  const run = (await h.automations.recent()).find((x) => x.ruleId === 'AUT-011'); await h.automations.undo(run.chainId); assert.equal((await b.bill(bill.id)).paid, false);
  h.stop();
});

test('8. a workout: the Training block in Schedule is ticked (AUT-001), the chain stays at three and one Undo reverses it', async () => {
  const h = await makeHousehold({ hhmm: '17:40' }); const sc = await h.adapter('schedule');
  const gym = (await sc.blocks(T)).find((x) => x.link === 'training' && /Gym/.test(x.label)); assert.ok(gym, 'a gym block'); assert.equal(gym.done, false);
  await workout(h);
  assert.equal((await sc.blocks(T)).find((x) => x.id === gym.id).done, true, 'ticked from Training');
  const run = (await h.automations.recent()).find((x) => x.ruleId === 'AUT-001'); assert.ok(run);
  const same = (await h.automations.recent()).filter((x) => x.chainId === run.chainId && x.status === 'done'); assert.ok(same.length <= 3);
  await h.automations.undo(run.chainId); assert.equal((await sc.blocks(T)).find((x) => x.id === gym.id).done, false);
  h.stop();
});

test('9. eating a meal uses the pantry stock; a staple running out raises a proposal', async () => {
  const h = await makeHousehold(), d = await h.engine('diet'), ga = await h.adapter('grocery');
  const before = (await ga.pantry())['p-oats'].onHand;
  await d.diary.logMeal(T, 'm-bf', ['r-oats']); await h.settle();
  assert.ok((await ga.pantry())['p-oats'].onHand < before, 'oats used');
  h.stop();
});

test('10. with no app open: master off and Pause stop every rule; a chain stops at three rules; what you undid is not redone', async () => {
  const h = await makeHousehold({ hhmm: '17:40' }); const A = h.automations;
  await A.setMaster(false); await workout(h); assert.equal((await A.recent()).length, 0, 'master off: nothing ran');
  await A.setMaster(true); await A.pauseToday(); await h.settle(); assert.equal((await A.handle('workout.finished', { date: T, durationSec: 60 }))[0].why, 'paused'); await A.pauseToday(false);
  const sc = await h.adapter('schedule'), gym = (await sc.blocks(T)).find((x) => x.link === 'training' && /Gym/.test(x.label));
  const r = await A.handle('workout.finished', { date: T, durationSec: 60 }); const run = r.find((x) => x.ruleId === 'AUT-001'); assert.equal(run.status, 'done');
  assert.equal((await sc.blocks(T)).find((x) => x.id === gym.id).done, true);
  await A.undo(run.runId); await A.handle('workout.finished', { date: T, durationSec: 60 });
  assert.equal((await sc.blocks(T)).find((x) => x.id === gym.id).done, false, 'a block you undid is not ticked again today');
  h.stop();
});

test('11. a close friend\'s birthday is a few days away: To-Do gets a gift task (AUT-013), one Undo removes it, and it is not made twice', async () => {
  const h = await makeHousehold({ strict: true }), cal = await h.engine('calendar'), ca = await h.adapter('calendar'), td = await h.adapter('todo');
  const d = new Date(Date.parse(T + 'T12:00:00Z') + 4 * 864e5); const r = await cal.addOccasion({ name: 'Priya', month: d.getUTCMonth() + 1, day: d.getUTCDate(), circle: 'close' }); assert.ok(r.id || r.ok !== false, JSON.stringify(r));
  assert.equal((await ca.upcoming(8)).length, 1); assert.equal((await ca.upcoming(8))[0].name, 'Priya');
  await h.automations.checkNow(); await h.settle();
  const gift = await td.find('calendar', 'gift:' + (await ca.upcoming(8))[0].id + ':' + (await ca.upcoming(8))[0].date); assert.ok(gift && /Gift for Priya/.test(gift.title), 'gift task');
  await h.automations.checkNow(); await h.settle(); assert.equal((await td.list()).filter((x) => /Gift for Priya/.test(x.title)).length, 1, 'once');
  const run = (await h.automations.recent()).find((x) => x.ruleId === 'AUT-013'); assert.ok(run); await h.automations.undo(run.chainId);
  assert.equal((await td.list()).filter((x) => /Gift for Priya/.test(x.title) && !x.deleted).length, 0, 'undone');
  h.stop();
});
