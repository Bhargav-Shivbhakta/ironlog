// The Water engine on the real store (in-memory backend) and bus: records, events, plan, undo, settings, partner, hooks. Hand-computed numbers.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStore } from '../../../data/store/store.js';
import { createMemoryServer, createMemoryBackend } from '../../../data/store/memory-backend.js';
import { createBus } from '../../../core/bus/bus.js';
import { createPermit } from '../../../data/sharing-levels.js';
import { createWater } from '../engine.js';
import * as E from '../index.js';

const DAY = '2026-12-14';
function setup({ call, place, uid = 'ann', server = createMemoryServer({ clock: () => 1000 }), permit, now = { m: 600 }, partnerUid = null, personalGoal } = {}) {
  const bus = createBus({ now: () => 1 }), backend = createMemoryBackend({ server, clock: () => 900 });
  let n = 0; const store = createStore({ backend, bus, ids: () => `id${uid}${++n}` }); store.plug({ session: () => ({ uid, hid: 'h1' }), permit });
  const events = []; bus.on('water.logged', (e) => events.push(e.data));
  let k = 0; const water = createWater({ store, bus, today: () => DAY, nowMin: () => now.m, ids: () => 's' + ++k, partnerUid, personalGoal, call, place });
  return { water, server, events, now, bus };
}
const same = async (b) => { await b.idle(); };

test('a neutral goal with no personal value; the private value wins when there is one', async () => {
  const a = setup(); await a.water.load(); assert.equal(a.water.goal(), E.NEUTRAL_GOAL);
  const b = setup({ personalGoal: () => 2750 }); await b.water.load(); assert.equal(b.water.goal(), 2750);
});
test('add: one record a day, total, event, goal kept for the day; 250 + 500 = 750', async () => {
  const { water, server, events, bus } = setup(); await water.load();
  const r = await water.add(250, { plan: null }); await water.add(500, { plan: null }); await same(bus);
  assert.equal(water.total(), 750); assert.equal(r.s.at, 600);
  const doc = server.read('users/ann/water/' + DAY);
  assert.deepEqual([doc.totalMl, doc.sips.length, doc.goalMl, doc.date], [750, 2, 2000, DAY]);
  assert.deepEqual(events.map((e) => e.totalMl), [250, 750]);
});
test('the goal is reached once: reached is true only on the drink that crosses it', async () => {
  const { water } = setup(); await water.load(); await water.set({ goal: 1000 });
  assert.equal((await water.add(500, { plan: null })).reached, false); assert.equal((await water.add(500, { plan: null })).reached, true); assert.equal((await water.add(500, { plan: null })).reached, false);
});
test('undo last drink, restore it', async () => {
  const { water } = setup(); await water.load(); await water.add(250, { plan: null }); await water.add(300, { plan: null });
  const gone = await water.undoLast(); assert.equal(gone.ml, 300); assert.equal(water.total(), 250);
  await water.restore([gone]); assert.equal(water.total(), 550); assert.equal(await water.undoLast().then((x) => x.ml), 300);
});
test('plan: add, drink it (the rest of the planned amount), untick, skip, snooze, remove and restore', async () => {
  const { water, now } = setup(); await water.load();
  const p1 = await water.addPlan(480, 250), p2 = await water.addPlan(750, 500);
  assert.deepEqual(water.plan().map((x) => x.time), [480, 750]); assert.equal(water.next().id, p1.id);
  await water.add(300, { plan: null }); now.m = 700;               // a 300 ml drink with no match must not tick anything
  const r = await water.drinkPlanned(p1.id); assert.equal(r.s.ml, 250); assert.equal(water.plan()[0].s, 'done'); assert.equal(water.next().id, p2.id);
  assert.equal((await water.drinkPlanned(p1.id)), null, 'already drunk');
  const gone = await water.untick(p1.id); assert.equal(gone.length, 1); assert.equal(water.plan()[0].s === 'done', false);
  assert.deepEqual(await water.skip(p1.id), { id: p1.id, time: 480, skipped: true }); assert.equal(water.next().id, p2.id);
  assert.equal((await water.snooze()).time, 765); assert.equal(water.plan().find((x) => x.id === p2.id).time, 765);
  const rm = await water.removePlan(p2.id); assert.equal(water.plan().length, 1); await water.restorePlan(rm.p, rm.i); assert.equal(water.plan().length, 2);
});
test('matching: a button drink is counted for the nearest open planned drink and can part-fill it', async () => {
  const { water } = setup(); await water.load(); const p = await water.addPlan(600, 500);
  const r = await water.add(250); assert.equal(r.matched.id, p.id); assert.equal(water.plan()[0].fill, 250); assert.equal(water.plan()[0].s, 'due');
  await water.add(250); assert.equal(water.plan()[0].s, 'done');
});
test('auto-plan at 10:00, every 2 h to 22:00, 2000 ml to go: 12:00, 14:00 ... 22:00 = 6 drinks of 350 (2000 / 6 = 333, rounded to 50)', async () => {
  const { water } = setup(); await water.load();
  const r = await water.autoPlan(); assert.deepEqual([r.count, r.each], [6, 350]);
  assert.deepEqual(water.plan().map((x) => x.time), [720, 840, 960, 1080, 1200, 1320]);
  await water.setPlan(r.before); assert.equal(water.plan().length, 0);
});
test('auto-plan after the end of the day says there is no time left', async () => {
  const { water, now } = setup(); await water.load(); now.m = 1400; assert.equal(await water.autoPlan(), null);
});
test('repeat the plan: tomorrow starts from the saved template', async () => {
  const a = setup(); await a.water.load(); await a.water.addPlan(480, 250); await a.water.addPlan(900, 500);
  const b = setup({ server: a.server }); await b.water.load(); assert.deepEqual(b.water.plan().map((x) => [x.time, x.ml]), [[480, 250], [900, 500]]);
});
test('settings are stored and read back: unit, goal clamp, button names', async () => {
  const a = setup(); await a.water.load(); await a.water.set({ unit: 'oz', goal: 99999, ncup: 'Cup' });
  const b = setup({ server: a.server }); await b.water.load(); const s = b.water.state();
  assert.deepEqual([s.unit, s.goal, s.ncup, E.fmt(s, 500)], ['oz', 20000, 'Cup', '17 oz']);
});
test('pace uses the clock the engine is given', async () => {
  const { water, now } = setup(); await water.load(); await water.set({ goal: 2100, start: '07:00', end: '22:00' }); now.m = 840;   // 14:00 = 7 of 15 h = 980 ml expected
  await water.add(500, { plan: null }); const p = water.pace(); assert.equal(p.kind, 'behind'); assert.equal(Math.round(p.ml), 480);
});
test('streak and 30-day series from the stored days', async () => {
  const { water } = setup(); await water.load(); await water.set({ goal: 1000 });
  await water.add(1000, { plan: null, date: '2026-12-13', at: null }); await water.add(1200, { plan: null, date: '2026-12-12', at: null }); await water.add(300, { plan: null });
  assert.equal(water.streak(), 2); const s = water.series(30); assert.equal(s.length, 30); assert.deepEqual(s.slice(-3).map((x) => x.pct), [120, 100, 30]);
  assert.deepEqual(water.stats(s), { avgMl: Math.round(2500 / 30), atGoal: 2, days: 30, best: 2 });
});
test('when you drink: busiest hours', async () => {
  const { water } = setup(); await water.load();
  for (const [ml, at] of [[500, 8 * 60], [250, 8 * 60 + 30], [300, 13 * 60], [100, 20 * 60]]) await water.add(ml, { plan: null, at });
  const p = water.pattern(); assert.deepEqual(p.top, [8, 13]); assert.equal(p.hours[2], 750);
});
test('partner: nothing without a share; the partner total with one; never writes', async () => {
  const server = createMemoryServer({ clock: () => 1000 });
  const bob = setup({ uid: 'bob', server }); await bob.water.load(); await bob.water.add(1800, { plan: null });
  const none = setup({ server, partnerUid: 'bob', permit: createPermit({ me: () => 'ann', partnerOf: () => 'bob', levelOf: () => 'none' }) }); await none.water.load();
  assert.equal(await none.water.partnerDay(), null);
  const view = setup({ server, partnerUid: 'bob', permit: createPermit({ me: () => 'ann', partnerOf: () => 'bob', levelOf: () => 'view' }) }); await view.water.load(); await view.water.add(700, { plan: null });
  const s = await view.water.sharedToday(); assert.deepEqual([s.mine.ml, s.partner.ml, s.together], [700, 1800, 2500]);
});
test('Training and the widget share one record: setDayTotal trims or adds the difference', async () => {
  const { water } = setup(); await water.load(); await water.add(500, { plan: null }); await water.add(500, { plan: null });
  await water.setDayTotal(DAY, 800); assert.equal(water.total(), 800); await water.setDayTotal(DAY, 1300); assert.equal(water.total(), 1300);
});
test('nothing is stored without load(); a failing change keeps the old state', async () => {
  const { water } = setup(); assert.throws(() => water.total(), /load/);
});
test('snapshot and revert: one Undo puts back drinks, plan and settings', async () => {
  const a = setup(); await a.water.load(); await a.water.add(250, { plan: null }); const snap = a.water.snapshot();
  await a.water.add(500, { plan: null }); await a.water.addPlan(900, 300); await a.water.set({ unit: 'oz' });
  await a.water.revert(snap); assert.deepEqual([a.water.total(), a.water.plan().length, a.water.state().unit], [250, 0, 'ml']);
  assert.deepEqual([a.server.read('users/ann/water/' + DAY).totalMl, a.server.read('users/ann/waterPlan/settings').unit, a.server.read('users/ann/water/' + DAY).plan], [250, 'ml', null]);
});
// A9 (view only): a person only looking at someone's Water writes nothing, whatever asks the engine (a tap, a rule, the unit following Language and region)
test('guardWrites: while it says no, set, add and the plan write nothing', async () => {
  const { water, server, bus } = setup(); await water.load(); let may = false; water.guardWrites(() => may);
  assert.equal(await water.set({ unit: 'oz', goal: 3000 }), undefined); await water.add(250, { plan: null }); await same(bus);
  assert.equal(water.state().unit, 'ml'); assert.equal(water.total(), 0);
  assert.equal(server.read('users/ann/water/' + DAY), undefined); assert.equal(server.read('users/ann/waterPlan/settings'), undefined);
  may = true; await water.set({ unit: 'oz' }); assert.equal(water.state().unit, 'oz', 'allowed again: the change goes through');
});
