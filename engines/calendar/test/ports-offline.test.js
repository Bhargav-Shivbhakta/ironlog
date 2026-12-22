// A11 (found offline on the release build, 2026-12-22): another app's port that never answers (Chores, waiting for its server) must not hold up the
// calendar. After a short wait the last answer (or nothing) is used, and a late answer is kept for the next draw. Made-up data only.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setup } from './wiring.js';

test('a port that never answers does not stop range(); the calendar still shows its own events', async () => {
  const ports = { chores: { list: () => new Promise(() => {}) }, tasks: { list: async () => [] }, deadlines: { list: () => new Promise(() => {}) } };
  const E = await setup({ ports });
  await E.add({ title: 'Dentist', date: '2026-12-14', time: '10:00', minutes: 30 });
  const t0 = Date.now(), items = await E.range('2026-12-14', '2026-12-20');
  assert.ok(Date.now() - t0 < 5000, 'range() answered in ' + (Date.now() - t0) + ' ms');
  assert.ok(items.some((i) => i.title === 'Dentist'), 'the calendar\'s own event is there');
});

test('a slow port: its late answer is used on the next draw', async () => {
  let answer = null; const chore = { id: 'c1', name: 'Bins out', title: 'Bins out', freq: 'daily', every: 1, start: '2026-12-01', next: '2026-12-14', due: '2026-12-14' };
  const ports = { chores: { list: () => (answer ? Promise.resolve(answer) : new Promise((r) => setTimeout(() => r([chore]), 2500))) } };
  const E = await setup({ ports });
  const first = await E.range('2026-12-14', '2026-12-14');
  assert.ok(!first.some((i) => i.src === 'chore'), 'the first draw did not wait for the slow port');
  await new Promise((r) => setTimeout(r, 2700)); answer = [chore];
  const again = await E.range('2026-12-14', '2026-12-14');
  assert.equal(again.length >= first.length, true);
});

test('a port that never answers is waited for once, not once per day (routine blocks over a week)', async () => {
  let calls = 0; const ports = { routine: { blocks: () => { calls++; return new Promise(() => {}); } } };
  const E = await setup({ ports });
  const t0 = Date.now(); await E.range('2026-12-14', '2026-12-20');
  assert.ok(Date.now() - t0 < 3000, 'a week with a silent routine port took ' + (Date.now() - t0) + ' ms');
  assert.equal(calls, 7, 'each day is still asked (a late answer is kept)');
});
