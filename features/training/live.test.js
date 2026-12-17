import test from 'node:test';
import assert from 'node:assert/strict';
import { payloadFor, createLive } from './live.js';

const S = (o = {}) => ({ restDay: false, saved: false, startedAt: 1000, cur: 0, rest: { on: false }, ex: [{ name: 'Bench press', removed: false, skip: false, sets: [{ d: true }, { d: false }, { d: false }] }, { name: 'Row', sets: [{ d: false }] }], ...o });
test('nothing before the first set, nothing on a rest day or when saved', () => { assert.equal(payloadFor(S({ ex: [{ sets: [{ d: false }] }] })), null); assert.equal(payloadFor(S({ restDay: true })), null); assert.equal(payloadFor(S({ saved: true })), null); });
test('rest phase carries an end time (so the timer runs with the app closed) and no names or weights by default', () => {
  const p = payloadFor(S({ rest: { on: true, endAt: 9000, total: 90 } }), { now: 5000 }); assert.deepEqual(p, { phase: 'rest', restEndsAt: 9000, restTotalSec: 90, setsDone: 1, setsTotal: 4, nextSet: 'Set 2 of 3', startedAt: 1000 });
  assert.match(payloadFor(S(), { names: true }).nextSet, /^Bench press · Set 2/); assert.equal(payloadFor(S({ rest: { on: true, endAt: 100, total: 90 } }), { now: 5000 }).phase, 'workout', 'a finished rest is back to the workout');
});
test('sync starts once, updates only on change, ends when the workout ends', async () => {
  const calls = []; const native = { start: async (a) => { calls.push(['start', a.kind]); return { id: 'A1' }; }, update: async (a) => { calls.push(['update', a.id, a.payload.phase]); }, end: async (a) => { calls.push(['end', a.id]); } };
  const live = createLive({ native, now: () => 5000 }); await live.sync(S()); await live.sync(S()); await live.sync(S({ rest: { on: true, endAt: 9000, total: 90 } })); await live.sync(S({ saved: true })); await live.sync(S({ saved: true }));
  assert.deepEqual(calls, [['start', 'training'], ['update', 'A1', 'rest'], ['end', 'A1']]);
  assert.equal(createLive({ native: null }).available(), false); await createLive({ native: null }).sync(S());
});
