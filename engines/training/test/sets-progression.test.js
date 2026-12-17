// New behaviour: set types, RPE, estimated 1RM, supersets, auto progression, stalls, rest timer, owned plates, streak helpers.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../sets.js';
import * as P from '../progression.js';
import * as R from '../rest.js';
import { platesPerSide } from '../plates.js';
import { bestStreak, compare } from '../streak.js';
import { muscleVolume } from '../muscles.js';
import { priorSets, prFor, strengthSeries } from '../history.js';

const kg = () => 'kg';
const sq = { id: 'sq', name: 'Squat', sets: 3, repMin: 8, repMax: 10 };
const sess = (date, sets, ex = { id: 'sq', name: 'Squat' }) => ({ date, exercises: [{ ...ex, sets }] });
const x = (n, w, r, more = {}) => Array.from({ length: n }, () => ({ weight: w, reps: r, ...more }));

test('set types: untyped = working, warm-ups do not count', () => {
  assert.equal(S.typeOf({}), 'working'); assert.equal(S.typeOf({ type: 'drop' }), 'drop'); assert.equal(S.typeOf({ type: 'nonsense' }), 'working');
  assert.deepEqual(S.countedSets([{ type: 'warmup' }, { type: 'failure' }, {}]).length, 2);
  const lifts = [{ date: '2026-09-29', exercises: [{ id: 'bp', name: 'Bench Press', sets: [{ weight: 100, reps: 10, type: 'warmup' }, { weight: 50, reps: 10 }] }] }];
  assert.equal(muscleVolume(lifts, '2026-09-30', kg).vol.Chest, 500);          // 50 x 10, the 1000 kg warm-up is ignored
  assert.deepEqual(priorSets(lifts, 'bp', '2026-10-01', 'Bench Press'), [[50, 10]]);
  assert.equal(prFor(priorSets(lifts, 'bp', '2026-10-01'), 60, 5).type, 'weight');
  assert.deepEqual(strengthSeries(lifts, 'bench press'), [{ x: '2026-09-29', y: 50 }]);
});
test('RPE and RIR', () => {
  assert.equal(S.normRpe(8.3), 8.5); assert.equal(S.normRpe('7'), 7); assert.equal(S.normRpe(11), null); assert.equal(S.normRpe(0.5), null); assert.equal(S.normRpe('x'), null);
  assert.equal(S.rirFromRpe(8), 2); assert.equal(S.rpeFromRir(2), 8); assert.equal(S.rpeFromRir(12), null);
  assert.deepEqual(S.normalizeSet({ weight: '60', reps: '8', rir: 2 }), { weight: 60, reps: 8, type: 'working', rpe: 8 });
  assert.deepEqual(S.normalizeSet({ weight: '', reps: 'x', type: 'drop', effort: '9' }), { weight: null, reps: null, type: 'drop', effort: 9 });
});
test('estimated 1RM: Epley, Brzycki, Lombardi, caps, RPE', () => {
  assert.equal(S.e1rm(100, 5), 116.7); assert.equal(S.e1rm(100, 5, { formula: 'brzycki' }), 112.5); assert.equal(S.e1rm(100, 5, { formula: 'lombardi' }), 117.5);
  assert.equal(S.e1rm(100, 1), 100); assert.equal(S.e1rm(100, 13), null); assert.equal(S.e1rm(100, 13, { maxReps: 15 }), 143.3);
  assert.equal(S.e1rm(100, 5, { rpe: 8 }), 123.3);      // 5 reps + 2 in reserve = 7 reps
  assert.equal(S.e1rm(100, 10, { rpe: 6 }), null);      // 14 effective reps: too far from a max
  assert.equal(S.e1rm(0, 5), null); assert.equal(S.e1rm(100, 0), null); assert.equal(S.e1rm('x', 5), null);
  assert.equal(S.bestE1rm([{ weight: 100, reps: 5 }, { weight: 120, reps: 3, type: 'warmup' }, { weight: 90, reps: 8 }]), 116.7);
  assert.equal(S.bestE1rm([]), null);
});
test('supersets: blocks, play order, rest only after a round, suggestion after 3 repeats', () => {
  const A = { id: 'a', name: 'Bench', supersetId: 1, sets: [1, 2, 3] }, B = { id: 'b', name: 'Row', supersetId: 1, sets: [1, 2, 3] }, C = { id: 'c', name: 'Curl', sets: [1] };
  const blocks = S.supersetBlocks([A, C, B]);
  assert.deepEqual(blocks.map((b) => [b.supersetId, b.exercises.map((e) => e.id)]), [[1, ['a', 'b']], [null, ['c']]]);
  const seq = S.supersetSequence(blocks[0]);
  assert.deepEqual(seq.map((s) => s.id + s.set + (s.restAfter ? '!' : '')), ['a1', 'b1!', 'a2', 'b2!', 'a3', 'b3!']);
  assert.deepEqual(S.supersetSequence({ exercises: [A, B] }, 2).length, 4);
  const mk = (names) => ({ date: 'd', exercises: names.map((n) => ({ name: n })) });
  const l = [mk(['Bench', 'Row', 'Curl']), mk(['bench ', 'row']), mk(['Bench', 'Row']), mk(['Squat', 'Curl'])];
  assert.deepEqual(S.suggestSupersets(l), [{ pair: ['bench', 'row'], times: 3 }]);
  assert.deepEqual(S.suggestSupersets(l, 4), []);
  assert.deepEqual(S.suggestSupersets([{ exercises: [{ name: 'A', supersetId: 9 }, { name: 'B', supersetId: 9 }] }], 1), []);   // already linked
});
test('auto progression: double (default)', () => {
  assert.deepEqual(P.nextSession([], sq, { unit: 'kg' }).action, 'start');
  const up = P.nextSession([sess('2026-09-01', x(3, 100, 10))], sq, { unit: 'kg', beforeDate: '2026-09-08' });
  assert.deepEqual([up.action, up.weight, up.reps, up.sets.length], ['increase', 102.5, 8, 3]);
  assert.match(up.reason, /Add 2.5 kg/);
  const hold = P.nextSession([sess('2026-09-01', [{ weight: 100, reps: 10 }, { weight: 100, reps: 9 }, { weight: 100, reps: 8 }])], sq, { unit: 'kg' });
  assert.deepEqual([hold.action, hold.weight, hold.reps], ['hold', 100, 9]);
  const lb = P.nextSession([sess('2026-09-01', x(3, 100, 10))], sq, { unit: 'lb' });
  assert.equal(lb.weight, 105);
  const withWarm = P.nextSession([sess('2026-09-01', [{ weight: 40, reps: 10, type: 'warmup' }, ...x(3, 100, 10)])], sq, { unit: 'kg' });
  assert.equal(withWarm.weight, 102.5);
  const sameDay = P.nextSession([sess('2026-09-08', x(3, 100, 10))], sq, { unit: 'kg', beforeDate: '2026-09-08' });
  assert.equal(sameDay.action, 'start');          // today's own sets are not "last time"
});
test('auto progression: readiness, stalls, linear, %1RM, RPE, +10% cap', () => {
  const l = [sess('2026-09-01', x(3, 100, 10))];
  const low = P.nextSession(l, sq, { readiness: 50 });
  assert.deepEqual([low.action, low.weight, low.sets.length], ['deload', 90, 2]); assert.match(low.reason, /Low readiness \(50\/100\)/);
  assert.equal(P.nextSession(l, sq, { readiness: 60 }).action, 'increase');
  const st = P.nextSession(l, sq, { stalls: 2 }); assert.deepEqual([st.action, st.weight], ['deload', 90]);
  assert.equal(P.nextSession(l, sq, { mode: 'linear' }).weight, 102.5);
  assert.equal(P.nextSession([sess('2026-09-01', [...x(2, 100, 8), { weight: 100, reps: 6 }])], sq, { mode: 'linear' }).action, 'hold');
  assert.equal(P.nextSession([sess('2026-09-01', x(2, 100, 8))], sq, { mode: 'linear' }).action, 'hold');   // only 2 of 3 sets
  const five = [sess('2026-09-01', x(1, 100, 5))];
  assert.equal(P.nextSession(five, sq, { mode: 'percent1rm', pct: 0.9 }).weight, 105);
  assert.equal(P.nextSession(five, sq, { mode: 'percent1rm', pct: 1.2 }).weight, 110);       // capped at +10%
  assert.deepEqual(P.nextSession(five, sq, { mode: 'percent1rm', pct: 0.8 }).action, 'hold');   // 93.3 -> 93.75, below last
  assert.equal(P.nextSession([sess('2026-09-01', x(1, 100, 15))], sq, { mode: 'percent1rm' }).action, 'hold');   // reps too high to estimate
  const rpe = (v) => P.nextSession([sess('2026-09-01', x(3, 100, 8, { rpe: v }))], sq, { mode: 'rpe' });
  assert.deepEqual([rpe(6).action, rpe(6).weight], ['increase', 102.5]);
  assert.deepEqual([rpe(8).action, rpe(8).weight, rpe(8).reps], ['hold', 100, 8]);
  assert.deepEqual([rpe(10).action, rpe(10).weight], ['deload', 97.5]);
  assert.equal(P.nextSession(l, sq, { mode: 'rpe' }).action, 'hold');   // nothing rated
  const tiny = { ...sq }; const light = P.nextSession([sess('2026-09-01', x(3, 20, 10))], tiny, { unit: 'kg' });
  assert.deepEqual([light.weight, light.action], [20, 'hold']);   // +10% of 20 is 22, rounded DOWN to the 2.5 step = 20: no room
  assert.match(light.reason, /add reps first/);
  const mid = P.nextSession([sess('2026-09-01', x(3, 30, 10))], tiny, { unit: 'kg' });
  assert.deepEqual([mid.weight, mid.action], [32.5, 'increase']);   // +10% = 33, rounded DOWN to 32.5
});
test('stall count: sessions without a better estimated max', () => {
  const s = (d, w, r) => sess(d, [{ weight: w, reps: r }]);
  assert.equal(P.stallCount([s('2026-09-01', 100, 5), s('2026-09-08', 100, 5), s('2026-09-15', 100, 5)], sq), 2);
  assert.equal(P.stallCount([s('2026-09-01', 100, 5), s('2026-09-08', 100, 5), s('2026-09-15', 105, 5)], sq), 0);
  assert.equal(P.stallCount([s('2026-09-01', 100, 5)], sq), 0);
  assert.equal(P.stallCount([s('2026-09-01', 100, 5), s('2026-09-08', 100, 5), s('2026-09-15', 100, 4)], sq), 2);
});
test('nextTimeTip is the live rule', () => {
  assert.equal(P.nextTimeTip([[100, 10], [100, 10]], 10, 'kg').tip, 'Try 102.5 kg next time');
  assert.equal(P.nextTimeTip([[100, 10], [100, 9]], 10, 'lb').tip, 'Keep 100 lb and aim for one more rep');
});
test('rest timer: start, remaining, +15 s, done, restore after a reload', () => {
  const t = R.startRest(1000, 90);
  assert.equal(R.remainingSec(t, 1000), 90); assert.equal(R.remainingSec(t, 31000), 60); assert.equal(R.remainingSec(t, 500000), 0);
  assert.equal(R.isDone(t, 91000), true); assert.equal(R.isDone(t, 90400), false);
  const t2 = R.addRest(t, 15); assert.deepEqual(t2, { endAt: 106000, total: 105 }); assert.equal(R.addRest(t, -200).total, 0);
  assert.deepEqual(R.restoreRests({ a: t, b: { endAt: 500, total: 30 }, c: null }, 2000), { a: t });
  assert.equal(R.restReason(9), 'hard set, longer rest'); assert.equal(R.restReason(3), 'easy set, shorter rest'); assert.equal(R.restReason(6), 'standard rest');
});
test('plates: owned plates and bar', () => {
  assert.deepEqual(platesPerSide(100, 'kg').plates, [20, 20]);
  assert.deepEqual(platesPerSide(100, 'kg', { plates: [10, 5, 2.5], bar: 15 }).plates, [10, 10, 10, 10, 2.5]);   // no 20s owned: 42.5 per side = 4x10 + 2.5
  assert.deepEqual(platesPerSide(100, 'kg', { plates: [10, 5, 2.5], bar: 15 }).remainder, 0);
  assert.equal(platesPerSide(10, 'kg').below, true);
});
test('streak: best streak and compare', () => {
  assert.equal(bestStreak(new Set(['2026-09-01', '2026-09-02', '2026-09-03', '2026-09-10', '2026-09-11'])), 3); assert.equal(bestStreak(new Set()), 0);
  const prof = { program: { startDate: '2026-01-01' } };
  const lift = (date, w) => ({ date, exercises: [{ id: 'a', name: 'Squat', sets: [{ weight: w, reps: 10 }] }] });
  const c = compare({ name: 'A', lifts: [lift('2026-09-30', 100), lift('2026-09-29', 100), lift('2026-09-20', 100)], daily: [], prof }, { name: 'B', lifts: [lift('2026-09-30', 50)], daily: [{ date: '2026-09-29', habits: { workout: true } }], prof }, '2026-09-30');
  assert.deepEqual([c.me.streak, c.me.sessionsThisWeek, c.me.kgThisWeek, c.partner.streak, c.partner.sessionsThisWeek, c.partner.kgThisWeek, c.bothTrainedToday, c.weekFrom], [2, 2, 2000, 2, 2, 500, true, '2026-09-28']);
});
