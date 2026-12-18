// The read side of Diet (read.js): the day the Today peek draws equals the day the full model builds, and reading writes nothing.
// Run: node --test engines/diet/test/read.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { createDevDiet } from '../../../features/diet/dev.js';
import { createModel } from '../../../features/diet/model.js';
import { widgetBody, headTools } from '../../../features/diet/widget-views.js';
import { readBase, readExtras, withPlan, dayView, pinView, habitsOf } from '../read.js';
import { pantryView } from '../read-pantry.js';

const T = '2026-12-17';
const spy = (store) => { const w = []; return { writes: w, store: new Proxy(store, { get: (t, k) => (['create', 'update', 'batch', 'softDelete', 'remove', 'set', 'delete'].includes(k) ? (...a) => { w.push(k); return t[k](...a); } : t[k]) }) }; };
// what a row shows, without the stored id (the peek's rows carry the id the plan will get; the full model's carry the stored one)
const shape = (v) => ({ ...v, sorted: undefined, rows: v.rows.map((r) => ({ ...r, id: undefined, key: undefined })), planned: v.planned.map((r) => ({ ...r, id: undefined, key: undefined })), next: v.next && { ...v.next, id: undefined, key: undefined } });

test('read: nothing is written (the base, the extras, the plan on a copy, the day)', async () => {
  const dev = await createDevDiet({ today: () => T }), { store, writes } = spy(dev.store);
  const b = await readBase(store, { today: T }), ex = await readExtras(store), S = withPlan(b.S, b.me, T, T), v = dayView(S, b.me, { today: T, off: 0, targets: b.targets, habits: ex.habits });
  assert.deepEqual(writes, [], 'no write of any kind'); assert.equal(v.rows.length, 4); assert.equal(b.S.diary.filter((e) => e.date === T).length, 0, 'the loaded state is untouched: the plan is only on the copy');
  assert.equal(S.diary.filter((e) => e.date === T).length, 4);
});
test('read: the peek day equals the day the full model builds after the engine seeded the plan (every number and line, ids aside)', async () => {
  const dev = await createDevDiet({ today: () => T }), kv = dev.kv;
  const b = await readBase(dev.store, { today: T }), ex = await readExtras(dev.store), peek = dayView(withPlan(b.S, b.me, T, T), b.me, { today: T, off: 0, targets: b.targets, habits: ex.habits });
  const stored = async () => (await dev.store.query('diary', [['date', '==', T]])).length; assert.equal(await stored(), 0, 'the peek stored nothing for the day');
  const m = createModel({ engine: dev.engine, today: () => T, kv, grocery: dev.grocery, ports: {}, services: {} }); await m.load();
  assert.equal(await stored(), 4, 'the full model seeded the plan (the engine writes it)');
  for (const k of ['date', 'off', 'goals', 'hasTargets', 'left', 'count', 'eatenCt', 'isToday', 'habits', 'hab', 'week', 'weekStart', 'trainNote', 'trainOff', 't']) assert.deepEqual(m.v[k], peek[k], k);
  assert.deepEqual(shape(m.v).rows, shape(peek).rows); assert.equal(m.v.next.slot, peek.next.slot);
  // and the views draw the same markup from both (ids aside), in every size
  const pin = pinView(b.S, ex.pinId), mk = (v) => ({ ...v, ...pin, ref: {}, fasterLine: '', trainProposal: '', openProposal: null, needed: [], lows: [] }), noId = (s) => s.replace(/data-act="(d\.(?:eat|skip|unrow|sheet\|meal))([|])[^"]*"/g, 'data-act="$1$2"');
  for (const size of ['S', 'M', 'L', 'W', 'T']) for (const look of ['precision', 'almanac', 'daylight']) { assert.equal(noId(widgetBody(mk(m.v), size, look)), noId(widgetBody(mk(peek), size, look)), size + ' ' + look); assert.equal(headTools(m.v, size), headTools(peek, size)); }
});
test('read: tomorrow and yesterday (days the peek never shows, the model does) read from the same function', async () => {
  const dev = await createDevDiet({ today: () => T }), b = await readBase(dev.store, { today: T }), ex = await readExtras(dev.store);
  const y = dayView(b.S, b.me, { today: T, off: -1, targets: b.targets, habits: ex.habits }), n = dayView(withPlan(b.S, b.me, '2026-12-18', T), b.me, { today: T, off: 1, targets: b.targets, habits: ex.habits });
  assert.equal(y.date, '2026-12-16'); assert.equal(y.isToday, false); assert.ok(y.rows.every((r) => r.id && !String(r.key).startsWith('v:')), 'a past day has only stored rows, no plan rows'); assert.equal(n.date, '2026-12-18'); assert.equal(n.rows.length, 4);
  assert.equal(y.week.length, 7); assert.equal(y.week[0].day, 'M');
});
test('read: the training-day override and the open weekly proposal and the pinned food reach the first screen', async () => {
  const dev = await createDevDiet({ today: () => T }), b = await readBase(dev.store, { today: T });
  const v = dayView(withPlan(b.S, b.me, T, T), b.me, { today: T, off: 0, targets: b.targets, trainday: { protein: 140, kcal: 2300, note: 'Training day: more protein' } });
  assert.equal(v.goals.protein, 140); assert.equal(v.goals.calories, 2300); assert.equal(v.trainNote, 'Training day: more protein'); assert.equal(v.left, 2300);
  assert.equal(dayView(withPlan(b.S, b.me, T, T), b.me, { today: T, off: 0, targets: b.targets, trainday: { no: true } }).trainOff, true);
  const food = b.S.foods[0]; assert.equal(pinView(b.S, food.id).hasWhey, true); assert.equal(pinView(b.S, null).hasWhey, false);
  assert.equal(habitsOf({ list: [{ id: 'h1', name: 'Walk' }], log: { [T]: { h1: true }, '2026-12-16': { h1: true } } }, T)[0].streak, 2);
  const none = dayView(withPlan(b.S, b.me, T, T), b.me, { today: T, off: 0, targets: null }); assert.equal(none.hasTargets, false);
});
test('read: the pantry lines are Grocery\'s and stay out of the peek (pantryView with no Grocery is empty)', async () => {
  const dev = await createDevDiet({ today: () => T }), b = await readBase(dev.store, { today: T }), v = dayView(withPlan(b.S, b.me, T, T), b.me, { today: T, off: 0, targets: b.targets });
  const none = pantryView(b.S, v, null); assert.deepEqual([none.groc, none.lows, none.needed], [null, [], []]);
  const p = pantryView(b.S, v, await dev.grocery.read()); assert.ok(Array.isArray(p.needed) && Array.isArray(p.lows));
});
