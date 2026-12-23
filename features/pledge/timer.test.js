// Timer pledges (rating gap 4): the clock text, countdown and stopwatch maths, the copy kept on the device, Stop with Undo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from './timer.js';

const mem = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), m }; };

test('clock text, time left and minutes run', () => {
  assert.equal(T.clockText(754000), '12:34'); assert.equal(T.clockText(3725000), '1:02:05'); assert.equal(T.clockText(-5), '0:00'); assert.equal(T.clockText(1), '0:01');
  const run = { at: 1000, min: 20 };
  assert.equal(T.left(run, 1000 + 60000), 19 * 60000); assert.equal(T.finished(run, 1000 + 20 * 60000), true); assert.equal(T.finished(run, 1000 + 20 * 60000 - 1), false);
  assert.equal(T.readText(run, 1000), '20:00'); assert.equal(T.readText({ at: 0, min: 0 }, 65000), '1:05'); assert.equal(T.finished({ at: 0, min: 0 }, 9e9), false);
  assert.equal(T.minutesRun({ at: 0, min: 0 }, 10000), 1); assert.equal(T.minutesRun({ at: 0, min: 0 }, 25 * 60000 + 20000), 25);
});
test('a run survives a reload, Stop gives it back for Undo, a broken copy starts empty', () => {
  const ls = mem(); globalThis.localStorage = ls; T._reset();
  const r = T.start('p1', 15); assert.equal(r.min, 15); T._reset();
  assert.deepEqual(T.runOf('p1'), r);                         // read back from the device copy
  const s = T.stop('p1'); assert.equal(T.runOf('p1'), null); T.restore('p1', s); assert.deepEqual(T.runOf('p1'), r);
  T.stop('p1'); ls.setItem('pledge.timers', '{bad'); T._reset(); assert.equal(T.runOf('p1'), null);
  ls.setItem('pledge.timers', JSON.stringify({ x: { at: 'no', min: 3 } })); T._reset(); assert.equal(T.runOf('x'), null);
  T._reset(); delete globalThis.localStorage;
});
