import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lastOccurrence, nextOccurrence, resetDue, resetFields, makeRule, describeRule } from '../reset.js';
import { plan, planOne, fireDate, dueNow } from '../reminders.js';
import { inZone, ZONES } from './live.js';

test('weekly reset on Sunday 09:00: before the time it still counts the week before; after, today', () => {
  const r = makeRule('weekly', { weekday: 0, time: '09:00' });
  assert.equal(lastOccurrence(r, '2026-12-20', 8 * 60), '2026-12-13'); assert.equal(lastOccurrence(r, '2026-12-20', 9 * 60), '2026-12-20'); assert.equal(lastOccurrence(r, '2026-12-23', 600), '2026-12-20');
  assert.equal(nextOccurrence(r, '2026-12-23', 600), '2026-12-27'); assert.equal(describeRule(r), 'Every Sunday at 09:00');
});
test('monthly on the 31st lands on the last day of short months; daily follows the time', () => {
  const r = makeRule('monthly', { monthDay: 31, time: '09:00' }); assert.equal(lastOccurrence(r, '2026-03-05', 600), '2026-02-28'); assert.equal(lastOccurrence(r, '2026-03-31', 600), '2026-03-31'); assert.equal(lastOccurrence(r, '2026-03-31', 100), '2026-02-28'); assert.equal(nextOccurrence(r, '2026-03-31', 600), '2026-04-30');
  const d = makeRule('daily', { time: '06:00' }); assert.equal(lastOccurrence(d, '2026-12-14', 300), '2026-12-13'); assert.equal(lastOccurrence(d, '2026-12-14', 400), '2026-12-14');
});
test('a reset waits once, catches up after days away (one reset, not many), and stops when applied', () => {
  const h = { reset: { ...makeRule('weekly', { weekday: 0 }), since: '2026-12-01' }, lastReset: '2026-12-06', due: '2026-12-13' };
  assert.equal(resetDue(h, '2026-12-10', 700), null); assert.deepEqual(resetDue(h, '2026-12-14', 700), { for: '2026-12-13', days: 1 }); const f = resetFields(h, '2026-12-30', 700); assert.equal(f.lastReset, '2026-12-27'); assert.equal(f.due, '2027-01-03');
  assert.equal(resetDue({ ...h, lastReset: '2026-12-13' }, '2026-12-14', 700), null); assert.equal(resetDue({ ...h, archived: true }, '2026-12-14', 700), null); assert.equal(resetDue({ ...h, locked: true }, '2026-12-14', 700), null); assert.equal(resetDue({ ...h, reset: null }, '2026-12-14', 700), null);
});
test('the same answers in three time zones (dates are keys, not instants)', () => { for (const z of ZONES) inZone(z, () => assert.equal(lastOccurrence(makeRule('weekly', { weekday: 5 }), '2026-03-08', 700), '2026-03-06')); });
test('AUT-016: due-list reminder 9:00 on the day or the day before, only when items are left for you or nobody; text hides the content', () => {
  const h = { id: 'l1', type: 'list', title: 'Medicine run', due: '2026-12-20', remind: 'before' }, items = [{ id: 'a', t: 'x', done: false, assignee: 'sam' }, { id: 'b', t: 'y', done: true }];
  const ctx = { me: 'alex', today: '2026-12-14', nowMin: 600, pushText: 'hidden' }; assert.equal(planOne(h, items, ctx), null);          // the only open item is Sam's
  const r = planOne(h, [{ id: 'a', t: 'x', done: false }], ctx); assert.equal(r.date, '2026-12-19'); assert.equal(r.time, '09:00'); assert.equal(r.text, 'A list is due tomorrow'); assert.ok(!/Medicine/.test(r.text));
  assert.match(planOne(h, [{ id: 'a', t: 'x', done: false }], { ...ctx, pushText: 'show' }).text, /Medicine run/); assert.equal(planOne({ ...h, remind: 'off' }, items, ctx), null); assert.equal(planOne({ ...h, locked: true }, [], ctx), null); assert.equal(fireDate({ due: '', remind: 'day' }), null);
  assert.equal(plan([h], () => [{ id: 'a', t: 'x', done: false }], ctx).length, 1); assert.equal(dueNow([{ ...h, due: '2026-12-14' }], () => [{ id: 'a', done: false }], { me: 'alex', today: '2026-12-14' }).length, 1);
});
test('a weekly list also gets a "ready" reminder at its own time', () => {
  const h = { id: 'w', type: 'list', title: 'Weekly reset', reset: makeRule('weekly', { weekday: 0, time: '09:00' }), remind: 'off' }, p = plan([h], () => [], { me: 'a', today: '2026-12-14', nowMin: 600 }); assert.equal(p.length, 1); assert.equal(p[0].kind, 'listReset'); assert.equal(p[0].date, '2026-12-20'); assert.equal(p[0].text, 'A weekly list is ready');
});
