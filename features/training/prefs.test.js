// Training's must-have settings (prefs.js): the defaults are today's behaviour; each one changes only what it says.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readPrefs, PREFS, platesFor, plateOpts, restFor, createWake } from './prefs.js';
import { platesPerSide } from '../../engines/training/plates.js';
import { memoryKv } from '../../data/sync/kv.js';

test('defaults keep today: timer after a set with each exercise\u2019s rest, best alerts on, screen may sleep, standard bar and plates', async () => {
  const P = await readPrefs(memoryKv());
  assert.deepEqual(P, { ...PREFS }); assert.equal(restFor(P, 120), 120); assert.deepEqual(plateOpts(P, 'kg'), { bar: 20, plates: [20, 15, 10, 5, 2.5, 1.25] });
  assert.deepEqual(platesPerSide(100, 'kg', plateOpts(P, 'kg')), platesPerSide(100, 'kg'), 'the calculator answers as before');
});
test('a chosen rest, bar and plates are used', async () => {
  const kv = memoryKv(); await kv.set('training.restSec', 150); await kv.set('training.bar', 'short'); await kv.set('training.plates', { kg: [10, 5, 2.5] });
  const P = await readPrefs(kv); assert.equal(restFor(P, 90), 150);
  const r = platesPerSide(55, 'kg', plateOpts(P, 'kg')); assert.equal(r.bar, 15); assert.deepEqual(r.plates, [10, 10]);
  assert.deepEqual(platesFor(P, 'lb'), [45, 35, 25, 10, 5, 2.5], 'pounds keep the standard set');
});
test('keep the screen on: a wake lock while asked, let go when not', async () => {
  const calls = []; let released = 0;
  const nav = { wakeLock: { request: async (t) => { calls.push(t); return { release: async () => { released++; }, addEventListener() {} }; } } };
  const w = createWake(nav, null); await w.sync(true); assert.deepEqual(calls, ['screen']); assert.equal(w.held, true);
  await w.sync(true); assert.equal(calls.length, 1, 'asked once'); await w.sync(false); assert.equal(released, 1); assert.equal(w.held, false);
  assert.equal(createWake({}, null).supported(), false);
});
