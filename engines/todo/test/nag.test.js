// Gap 10 (To-Do rating 2026-12-23): "keep reminding until done": after the due time, again every 15/30/60 minutes, never in quiet hours, gone once ticked.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { plan, message, NAG_MAX } from '../reminders.js';

const S = { on: true, quiet: { on: true, from: '22:00', to: '07:00', urgent: true }, digest: { on: false } };
const T = (o) => ({ id: 't1', title: 'Take the bins out', due: '2026-12-23', dueTime: '19:00', priority: 0, done: false, ...o });
test('nag rows every N minutes after the due time, stopping at quiet hours and at NAG_MAX', () => {
  const r = plan([T({ nag: 30 })], { today: '2026-12-23', nowMin: 600 }, S, 'UTC').filter((x) => /^nag/.test(x.kind));
  assert.deepEqual(r.map((x) => x.time), ['19:30', '20:00', '20:30', '21:00', '21:30']);   // 22:00 is quiet
  const e = plan([T({ nag: 15, dueTime: '08:00' })], { today: '2026-12-23', nowMin: 0 }, S, 'UTC').filter((x) => /^nag/.test(x.kind)); assert.equal(e.length, NAG_MAX);
  assert.equal(plan([T({ nag: 15, priority: 3, dueTime: '21:50' })], { today: '2026-12-23', nowMin: 0 }, S, 'UTC').filter((x) => /^nag/.test(x.kind)).length, 8);   // urgent rings through quiet hours
  assert.equal(plan([T({ nag: 30, done: true })], { today: '2026-12-23', nowMin: 600 }, S, 'UTC').length, 0);
  assert.equal(plan([T({ nag: 7 })], { today: '2026-12-23', nowMin: 600 }, S, 'UTC').filter((x) => /^nag/.test(x.kind)).length, 0);
  assert.equal(plan([T({ nag: 30 })], { today: '2026-12-23', nowMin: 20 * 60 + 10 }, S, 'UTC').filter((x) => /^nag/.test(x.kind))[0].time, '20:30');   // past ones are not sent
});
test('the nag message hides the title unless asked, and keeps Done and Snooze', () => {
  const r = { id: 'task:t1:nag1', kind: 'nag1', ref: { kind: 'tasks', id: 't1' } };
  assert.equal(message(r, T(), S).body, 'A task is still not done'); assert.equal(message(r, T(), { ...S, showTitle: true }).body, 'Take the bins out is still not done');
  assert.equal(message(r, T(), S).title, 'Still to do'); assert.deepEqual(message(r, T(), S).actions.map((a) => a.id), ['done', 'snooze']);
});
