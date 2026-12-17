import { test } from 'node:test';
import assert from 'node:assert/strict';
import { make, notice, at } from './helpers.js';
import { quietEnd, focusEnd, sleepEnd, blocked } from '../index.js';

test('quiet hours: a nudge in the night waits until 07:00 when its deadline allows; the next morning it rings', async () => {
  const { n, go } = make({ t: '21:00' });
  await n.submit(notice({ priority: 'nudge', app: 'water', kind: 'd', at: at('22:30'), deadline: at('08:30', '2026-12-15') }));
  assert.equal((await go('22:30')).length, 0); assert.equal(n.pending()[0].at, at('07:00', '2026-12-15')); assert.equal(n.counts().held, 1);
  assert.equal((await go('06:59', '2026-12-15')).length, 0); assert.equal((await go('07:00', '2026-12-15')).length, 1);
});
test('quiet hours: a nudge whose deadline is inside the quiet time is dropped; a due notice still rings', async () => {
  const { n, go } = make({ t: '21:00' });
  await n.submit(notice({ priority: 'nudge', app: 'water', kind: 'd', at: at('22:30'), deadline: at('23:30') }));
  await n.submit(notice({ priority: 'due', at: at('22:30'), deadline: at('23:30') }));
  const out = await go('22:30'); assert.equal(out.length, 1); assert.equal(out[0].priority, 'due'); assert.equal(n.counts().dropped.quiet, 1);
});
test('quiet hours: a due notice waits for the end of quiet time when it can, and a pile becomes one message', async () => {
  const { n, go } = make({ t: '21:00' });
  for (let i = 0; i < 3; i++) await n.submit(notice({ at: at('23:00'), deadline: at('09:00', '2026-12-15') }));
  assert.equal((await go('23:00')).length, 0);
  const out = await go('07:00', '2026-12-15'); assert.equal(out.length, 1); assert.equal(out[0].body, '3 things this morning');
});
test('quiet hours switched off, or a window that crosses midnight, or a window inside the day', () => {
  const tz = 'UTC', q = { on: true, from: '22:00', to: '07:00' };
  assert.equal(quietEnd(at('03:00'), q, tz), at('07:00')); assert.equal(quietEnd(at('12:00'), q, tz), 0); assert.equal(quietEnd(at('22:00'), q, tz), at('07:00', '2026-12-15'));
  assert.equal(quietEnd(at('03:00'), { ...q, on: false }, tz), 0); assert.equal(quietEnd(at('13:00'), { on: true, from: '12:00', to: '14:00' }, tz), at('14:00'));
  assert.equal(quietEnd(at('03:00'), { on: true, from: '07:00', to: '07:00' }, tz), 0);
});
test('quiet hours follow the person\'s own zone', async () => {
  const q = { on: true, from: '22:00', to: '07:00' }, t = at('18:00', '2026-12-14', 'UTC');      // 23:30 in Kolkata
  assert.equal(quietEnd(t, q, 'UTC'), 0); assert.equal(quietEnd(t, q, 'Asia/Kolkata'), at('07:00', '2026-12-15', 'Asia/Kolkata'));
});
test('focus: a running work session holds a nudge until it ends; a paused one or a break does not', async () => {
  let f = { phase: 'work', paused: false, endAt: at('10:30') };
  const { n, go } = make({ t: '09:00', focus: () => f });
  await n.submit(notice({ priority: 'nudge', app: 'water', kind: 'd', at: at('10:00') }));
  assert.equal((await go('10:00')).length, 0); assert.equal(n.pending()[0].at, at('10:30'));
  assert.equal((await go('10:30')).length, 1);
  assert.equal(focusEnd(at('10:00'), { phase: 'break', paused: false, endAt: at('10:30') }), 0); assert.equal(focusEnd(at('10:00'), { ...f, paused: true }), 0); assert.equal(focusEnd(at('10:31'), f), 0);
});
test('sleep: a sleep window from Clock holds notices even when quiet hours are off', async () => {
  const sleep = { bed: '23:30', wake: '06:15' };
  const { n, go } = make({ t: '23:00', settings: { quiet: { on: false } }, sleep });
  await n.submit(notice({ priority: 'nudge', app: 'water', kind: 'd', at: at('23:45'), deadline: at('09:00', '2026-12-15') }));
  assert.equal((await go('23:45')).length, 0); assert.equal(n.pending()[0].at, at('06:15', '2026-12-15'));
  assert.equal(sleepEnd(at('12:00'), sleep, 'UTC'), 0);
  const b = blocked(at('23:45'), { quiet: { on: true, from: '22:00', to: '07:00' }, sleep, focus: null, tz: 'UTC' }); assert.equal(b.by, 'quiet'); assert.deepEqual(b.all, ['quiet', 'sleep']);
});
test('pause everything today: safety passes, due is held, nudge and tip dropped; it ends by itself tomorrow', async () => {
  const { n, go } = make({ t: '08:00' });
  await n.pauseToday(true); assert.equal(n.paused(), true);
  await n.submit(notice({ at: at('09:00') })); await n.submit(notice({ priority: 'safety', app: 'diet', kind: 'm', at: at('09:00') }));
  const out = await go('09:00'); assert.equal(out.length, 1); assert.equal(n.counts().dropped.paused, undefined); assert.equal(n.pending().length, 1);   // the due one is held, not dropped
  await n.submit(notice({ at: at('09:00', '2026-12-15') })); assert.equal((await go('09:00', '2026-12-15')).length, 2); assert.equal(n.paused(), false);   // yesterday's held due one (rang 07:00) and today's
  await n.pauseToday(false); assert.equal(n.settings.get().pausedDay, null);
});
test('switches: per app and per kind, and "everything off"', async () => {
  const { n, go } = make({ t: '08:00', settings: { apps: { chores: false }, kinds: { 'todo.digest': false } } });
  await n.submit(notice({ app: 'chores', kind: 'due', at: at('09:00') })); await n.submit(notice({ kind: 'digest', at: at('09:00') })); await n.submit(notice({ kind: 'task', at: at('09:00') }));
  assert.equal((await go('09:00'))[0].items.length, 1); assert.equal(n.counts().dropped.off, 2);
  await n.settings.set({ on: false }); await n.submit(notice({ at: at('09:30') })); assert.equal((await go('09:30')).length, 0);
});
test('exact: an alarm or timer rings on time through quiet hours, focus, sleep, pause and the cap, alone; only its switch stops it', async () => {
  const { n, go } = make({ t: '05:00', settings: { cap: 0, pausedDay: '2026-12-14' }, focus: () => ({ phase: 'work', paused: false, endAt: at('07:00') }), sleep: { bed: '23:00', wake: '07:00' } });
  await n.submit(notice({ app: 'clock', kind: 'alarm', exact: true, at: at('06:00'), title: 'Wake up' })); await n.submit(notice({ app: 'clock', kind: 'timer', exact: true, at: at('06:00'), title: 'Tea' }));
  const out = await go('06:00'); assert.equal(out.length, 2); assert.ok(out.every((m) => !m.bundle));
  await n.settings.set({ apps: { clock: false } }); await n.submit(notice({ app: 'clock', kind: 'alarm', exact: true, at: at('06:30'), title: 'Wake up', ref: { id: 'z' } }));
  assert.equal((await go('06:30')).length, 0);
});
test('pause today: due is held to the first allowed window of the next day (after quiet hours), never dropped; nudges and tips are dropped', async () => {
  const { n, go } = make({ t: '08:00' });
  await n.pauseToday(true);
  await n.submit(notice({ at: at('09:00'), deadline: at('09:30') })); await n.submit(notice({ priority: 'nudge', app: 'water', kind: 'd', at: at('09:00') })); await n.submit(notice({ priority: 'tip', app: 'insights', kind: 't', at: at('09:00') }));
  assert.equal((await go('09:00')).length, 0); assert.equal(n.counts().dropped.paused, 2); assert.equal(n.pending().length, 1);
  assert.equal((await go('23:59')).length, 0); assert.equal((await go('00:00', '2026-12-15')).length, 0); assert.equal(n.pending()[0].at, at('07:00', '2026-12-15'));
  assert.equal((await go('07:00', '2026-12-15')).length, 1); assert.equal(n.counts('2026-12-15').sent.due, 1);
});
const LON = 'Europe/London';
test('DST: quiet hours end at 07:00 on the wall clock the night the clocks go forward (2027-03-28) and back (2027-10-31)', () => {
  const q = { on: true, from: '22:00', to: '07:00' }, z = (d, hm) => at(hm, d, LON);
  assert.equal(quietEnd(z('2027-03-28', '00:30'), q, LON), z('2027-03-28', '07:00')); assert.equal(z('2027-03-28', '07:00'), Date.UTC(2027, 2, 28, 6, 0));
  assert.equal(quietEnd(z('2027-03-27', '23:00'), q, LON), z('2027-03-28', '07:00'));
  assert.equal(quietEnd(z('2027-10-31', '03:00'), q, LON), z('2027-10-31', '07:00')); assert.equal(z('2027-10-31', '07:00'), Date.UTC(2027, 9, 31, 7, 0));
  assert.equal(quietEnd(z('2027-10-30', '22:30'), q, LON), z('2027-10-31', '07:00')); assert.equal(quietEnd(z('2027-03-28', '12:00'), q, LON), 0);
});
test('DST: a nudge held through the night of the change rings at 07:00 local; a learned 07:30 stays 07:30 local on both change days', async () => {
  for (const [day, utc] of [['2027-03-28', Date.UTC(2027, 2, 28, 6, 30)], ['2027-10-31', Date.UTC(2027, 9, 31, 7, 30)], ['2027-03-27', Date.UTC(2027, 2, 27, 7, 30)]]) {
    const { n, state } = make({ t: '06:00', tz: LON }); state.learned['water.drink'] = [450, 452, 448, 450, 451];
    const r = await n.submit(notice({ priority: 'nudge', app: 'water', kind: 'drink', flex: true, earliest: at('06:00', day, LON), deadline: at('23:00', day, LON) }));
    assert.equal(r.at, utc, day); assert.equal(r.at, at('07:30', day, LON));
  }
  const { n, clock } = make({ t: '06:00', tz: LON }); const d0 = '2027-03-27';
  clock.t = at('21:00', d0, LON); await n.submit(notice({ priority: 'nudge', app: 'water', kind: 'x', at: at('23:30', d0, LON), deadline: at('09:00', '2027-03-28', LON) }));
  clock.t = at('23:30', d0, LON); assert.equal((await n.tick()).length, 0); assert.equal(n.pending()[0].at, at('07:00', '2027-03-28', LON));
  clock.t = at('06:59', '2027-03-28', LON); assert.equal((await n.tick()).length, 0); clock.t = at('07:00', '2027-03-28', LON); assert.equal((await n.tick()).length, 1);
});
