// Gap 4 (Notes rating 2026-12-23): a reminder at a chosen time, not only 9:00 on the day or the day before.
import test from 'node:test';
import assert from 'node:assert/strict';
import { planOne, remindTime } from '../reminders.js';
import { normalizeHead } from '../model.js';
import { device } from './helpers.js';

test('the reminder fires at the list\'s own time; 09:00 when none is set; a bad time is ignored', () => {
  const h = { id: 'l1', type: 'list', title: 'Packing', due: '2026-12-20', remind: 'before', remindAt: '18:30' };
  const r = planOne(h, [{ t: 'Passport', done: false }], { me: 'alex', today: '2026-12-19', nowMin: 600 });
  assert.equal(r.time, '18:30'); assert.equal(r.date, '2026-12-19'); assert.equal(r.past, false);
  assert.equal(planOne(h, [], { me: 'alex', today: '2026-12-19', nowMin: 18 * 60 + 31 }).past, true);
  assert.equal(remindTime({}), '09:00'); assert.equal(remindTime({ remindAt: '25:00' }), '09:00');
  assert.equal(normalizeHead({ type: 'list', remindAt: '7:00' }).remindAt, null); assert.equal('remindAt' in normalizeHead({ type: 'list' }), false);
});
test('engine: set the time with Undo; only a real time is taken', async () => {
  const { notes: E } = await device();
  const id = (await E.newList({ title: 'Bills', due: '2026-12-20' })).ids.find((x) => E.headOf(x));
  const r = await E.setRemindAt(id, '07:45'); assert.equal(r.msg, 'Reminder at 07:45'); assert.equal(E.headOf(id).remindAt, '07:45');
  assert.equal((E.reminders ? E.reminders() : []).filter((x) => x.ref === id).every((x) => x.time === '07:45'), true);
  assert.equal(await E.setRemindAt(id, '7.45pm'), null); assert.match(E.lastWhy(), /18:30/);
  await r.undo(); assert.equal(E.headOf(id).remindAt || null, null);
});
