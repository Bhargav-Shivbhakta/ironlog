import test from 'node:test';
import assert from 'node:assert/strict';
import { setup } from './wiring.js';

test('alarm: add, ring at its minute, snooze remembers the length, undo', async () => {
  const E = await setup();
  const r = await E.saveAlarm({ time: '6:30', label: 'Gym', days: [] }); assert.equal(r.msg, 'Reminder set 06:30');
  assert.equal(E.alarms().length, 1);
  E.advance(31); await E.tick(); assert.equal(E.ringing().title, 'Gym');
  const z = await E.snooze(15); assert.equal(z.msg, 'Snoozed 15 min'); assert.equal(E.ringing(), null);
  assert.equal(E.C.prefs().snooze, 15);
  E.advance(14); await E.tick(); assert.equal(E.ringing(), null);
  E.advance(2); await E.tick(); assert.ok(E.ringing(), 'rings again after 15 min');
  await E.stopRing(); assert.equal(E.alarms()[0].on, false, 'a one-time alarm switches itself off');
  const u = await E.removeAlarm(E.alarms()[0].id); await u.undo(); assert.equal(E.alarms().length, 1);
});
test('bad time gives a plain message', async () => { const E = await setup(); const r = await E.saveAlarm({ time: 'soon' }); assert.match(r.message, /6:30/); });
test('timers: several, labelled, ring once, more time', async () => {
  const E = await setup();
  await E.addTimer({ name: 'Pasta', total: 600 }); await E.addTimer({ name: 'Tea', total: 240 }); assert.equal(E.timers().length, 2);
  E.advance(5); await E.tick(); assert.equal(E.ringing().title, 'Tea'); assert.equal(E.timers().find((t) => t.name === 'Tea').rang, true);
  await E.timerMore(60); assert.equal(E.ringing(), null); E.advance(1.1); await E.tick(); assert.equal(E.ringing().title, 'Tea');
  await E.stopRing(); E.advance(10); await E.tick(); assert.ok(E.ringing());
});
test('focus: from a block, ticks it, writes minutes, undo', async () => {
  const ticks = []; const E = await setup({ deps: { schedule: { tick: async (x) => ticks.push(x), blocks: async () => [] }, pledge: { focus: async () => 1 } } });
  await E.startFocus({ work: 25, brk: 5, rounds: 1, blockId: 'b1', label: 'Deep work' }); assert.equal((await E.startFocus()), null);
  E.advance(25); await E.tick(); assert.equal(E.ringing().title, 'Break time'); await E.stopRing(); E.advance(5); await E.tick();
  assert.equal(E.sessions().length, 1); assert.equal(E.sessions()[0].minutes, 25); assert.deepEqual(ticks[0], { blockId: 'b1', date: '2026-12-14', status: 'done' });
  assert.equal(E.focusMinutesToday(), 25);
  assert.ok(E.log.some((l) => l[0] === 'focus.ended'));
});
test('focus: end early keeps what was worked; under 30 s saves nothing', async () => {
  const E = await setup(); await E.startFocus({ work: 25, brk: 5, rounds: 4 }); E.advance(10); const r = await E.endFocus(); assert.match(r.msg, /10 min/);
  await E.startFocus({}); E.advance(0.1); const r2 = await E.endFocus(); assert.match(r2.msg, /Nothing/);
});
test('reminders: armed for push only when switched on; cancelled when an alarm goes', async () => {
  const E = await setup(); await E.saveAlarm({ time: '7:00', days: [1, 2, 3, 4, 5] });
  let rs = await E.store.query('reminders', []); assert.equal(rs.length, 0);
  await E.C.setPrefs({ push: { on: true } }); await E.arm(); rs = await E.store.query('reminders', []); assert.equal(rs.length, 5);
  await E.removeAlarm(E.alarms()[0].id); rs = (await E.store.query('reminders', [])).filter((r) => r.state === 'pending'); assert.equal(rs.length, 0);
});
test('push errors each say something plain', async () => {
  const mk = (P) => setup({ deps: { push: P } });
  assert.match((await (await setup()).enablePush()).message, /Home Screen|cannot/);
  assert.equal((await (await mk({ supported: true })).enablePush()).error, 'nokey');
  assert.equal((await (await mk({ supported: true, key: 'k', permission: async () => 'denied' })).enablePush()).error, 'denied');
  const ok = await mk({ supported: true, key: 'k', permission: async () => 'granted', subscribe: async () => ({ endpoint: 'x', keys: {} }) });
  assert.equal((await ok.enablePush()).error, undefined);
});
test('native switch: unavailable says why; on = alarms wording', async () => {
  const E = await setup(); assert.equal((await E.useNative(true)).error, 'nonative'); assert.equal(E.honest().noun, 'Reminder');
  const synced = []; const N = await setup({ deps: { native: { available: true, requestPermission: async () => true, sync: async (p, m) => synced.push([p.length, m]) } } });
  await N.useNative(true, 'alarmkit'); assert.equal(N.honest().noun, 'Alarm'); await N.saveAlarm({ time: '8:00' }); assert.ok(synced.length >= 1);
});
test('automations: wake alarm is a proposal; yes sets it; undo removes it', async () => {
  const E = await setup({ deps: { schedule: { blocks: async () => [{ id: 'b', start: '09:00', end: '10:00', activity: 'Work', done: false }] } } });
  const r = await E.auto.run('CLK-wake', { date: '2026-12-15' }, '2026-12-14'); assert.ok(r.proposal);
  const a = await E.auto.accept(r.proposal.id); assert.equal(E.alarms().length, 1); await E.auto.undo(a.run.id); assert.equal(E.alarms().length, 0);
});
test('focus for a calendar event keeps the event id on the saved session', async () => {
  const E = await setup(); await E.startFocus({ work: 10, brk: 0, rounds: 1, eventId: 'ev1', source: 'event', label: 'Planning' }); E.advance(10); await E.tick();
  assert.equal(E.sessions()[0].eventId, 'ev1'); assert.equal(E.sessions()[0].source, 'event');
});
test('insight cards for Clock come from engines/insights (K2 needs weeks of sessions, then speaks plainly)', async () => {
  const E = await setup(); assert.equal((await E.insightCards()).filter((c) => c.id === 'K2').length, 0);
  for (let d = 0; d < 42; d++) { const day = new Date(Date.UTC(2026, 11, 14) - d * 86400000).toISOString().slice(0, 10); await E.store.create('focusSessions', { startedAt: day + 'T09:00:00', date: day, minutes: d < 7 ? 90 : 40, task: 'x', at: 1, source: 'manual', rounds: 1 }); }
  const cards = await E.insightCards(); const k2 = cards.find((c) => c.id === 'K2'); assert.ok(k2, JSON.stringify(cards.map((c) => c.id))); assert.ok(k2.headline.length > 5); assert.doesNotMatch(k2.headline + k2.support, /%|because|cause/i);
});
