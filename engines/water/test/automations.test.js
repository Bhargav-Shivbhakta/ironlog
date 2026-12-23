// AUT-041 follow my day, AUT-042 replan and higher goal: modes Do / Ask / Off, one Undo. Hand-computed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStore } from '../../../data/store/store.js';
import { createMemoryServer, createMemoryBackend } from '../../../data/store/memory-backend.js';
import { createBus } from '../../../core/bus/bus.js';
import { createWater } from '../engine.js';
import { followShape, modeOf, bonusFor } from '../index.js';
const DAY = '2026-12-14';
function mk(now = { m: 600 }) { const bus = createBus({ now: () => 1, strict: false }), backend = createMemoryBackend({ server: createMemoryServer({ clock: () => 1000 }), clock: () => 900 }); let n = 0, k = 0;
  const store = createStore({ backend, bus, ids: () => 'i' + ++n }); store.plug({ session: () => ({ uid: 'ann', hid: 'h1' }) });
  return { w: createWater({ store, bus, today: () => DAY, nowMin: () => now.m, ids: () => 's' + ++k }), bus, now }; }
test('defaults: follow Do, replan Do, goal Ask', async () => { const { w } = mk(); await w.load(); assert.deepEqual(w.modes(), { follow: 'do', replan: 'do', goal: 'ask' }); await w.setMode('goal', 'off'); await w.setMode('x', 'do'); await w.setMode('replan', 'bogus'); assert.deepEqual(w.modes(), { follow: 'do', replan: 'do', goal: 'off' }); });
test('follow my day: start = wake, finish = sleep - 2 h; too short a day is ignored', () => {
  const w = { start: '07:00', end: '22:00' };
  assert.deepEqual(followShape(w, { wake: '06:30', sleep: '23:00' }), { start: '06:30', end: '21:00', text: 'Water follows your day: 6:30 to 21:00' });
  assert.equal(followShape(w, { wake: '07:00', sleep: '00:00' }), null); assert.equal(followShape({ start: '06:30', end: '21:00' }, { wake: '06:30', sleep: '23:00' }), null);
  assert.equal(followShape(w, { wake: '10:00', sleep: '11:30' }), null); assert.equal(modeOf({ auto: { follow: 'zzz' } }, 'follow'), 'do');
});
test('follow in Do mode applies at once with one Undo; in Ask mode it waits; Off does nothing', async () => {
  const a = mk(); await a.w.load(); const r = await a.w.followDay({ wake: '06:30', sleep: '23:00' });
  assert.equal(r.text, 'Water follows your day: 6:30 to 21:00'); assert.deepEqual([a.w.state().start, a.w.state().end], ['06:30', '21:00']);
  assert.equal(await a.w.undoAuto(), true); assert.deepEqual([a.w.state().start, a.w.state().end], ['07:00', '22:00']); assert.equal(await a.w.undoAuto(), false);
  const b = mk(); await b.w.load(); await b.w.setMode('follow', 'ask'); assert.equal((await b.w.followDay({ wake: '06:30', sleep: '23:00' })).proposed, true); assert.equal(b.w.state().start, '07:00');
  assert.deepEqual(b.w.proposals().map((p) => p.id), ['follow']); await b.w.accept('follow'); assert.equal(b.w.state().start, '06:30');
  const c = mk(); await c.w.load(); await c.w.setMode('follow', 'off'); assert.equal(await c.w.followDay({ wake: '06:30', sleep: '23:00' }), null);
  const d = mk(); await d.w.load(); d.bus.emit('day.shapeChanged', { wake: '06:30', sleep: '23:00' }); await new Promise((r) => setTimeout(r, 20)); assert.equal(d.w.state().start, '06:30', 'the bus event drives it');
});
test('replan: behind pace with a missed drink re-spreads what is left; says what it did; one Undo', async () => {
  const { w, now } = mk({ m: 900 }); await w.load(); await w.addPlan(480, 500); await w.addPlan(1020, 500);   // 15:00: the 8:00 drink is missed, nothing drunk, 2000 ml, 2 h to the pace line
  const done = await w.evaluate(); assert.equal(done.length, 1); assert.match(done[0].text, /^2,000 ml left: 4 drinks of 500 ml$/);   // 16:00,18:00,20:00,22:00 of 2000/4
  assert.deepEqual(w.plan().map((p) => p.time), [960, 1080, 1200, 1320]); assert.equal(await w.undoAuto(), true); assert.deepEqual(w.plan().map((p) => p.time), [480, 1020]);
  await w.setMode('replan', 'ask'); assert.deepEqual(w.proposals().map((p) => p.id), ['replan']); assert.equal((await w.evaluate()).length, 0, 'Ask does not apply');
  await w.setMode('replan', 'off'); assert.equal(w.proposals().length, 0);
  const { w: ok } = mk({ m: 900 }); await ok.load(); await ok.add(1500, { plan: null }); await ok.addPlan(480, 500); assert.equal((await ok.evaluate()).length, 0, 'on pace: nothing');
});
test('a workout of 20 minutes or more proposes +250 ml; the bonus never passes +1000', async () => {
  assert.equal(bonusFor({ workoutMin: 19 }), 0); assert.equal(bonusFor({ workoutMin: 45 }), 250); assert.equal(bonusFor({ tempMaxC: 45, humidityPct: 90, workoutMin: 60 }), 1000);
  const { w, bus } = mk(); await w.load(); bus.emit('workout.finished', { date: DAY, durationSec: 3000 }); await new Promise((r) => setTimeout(r, 20)); assert.deepEqual(w.proposals(), [{ id: 'goal', text: 'You trained: +250 ml?' }]);
  await w.accept('goal'); assert.equal(w.goal(), 2250); await w.undoAuto(); assert.equal(w.goal(), 2000);
});
