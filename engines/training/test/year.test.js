// Year in review (engines/training/year.js): only that year's saved workouts, warm-ups left out, lb turned into kg for volume, weeks in a row, the best month,
// the most done exercises and the biggest gain; cardio counted apart. Made-up numbers only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { yearReview } from '../year.js';

const w = (date, ex, sec = 3000) => ({ date, sessionDurationSec: sec, exercises: ex });
const bench = (wt, reps = 8) => ({ id: 'b', name: 'Bench press', sets: [{ weight: 20, reps: 10, type: 'warmup' }, { weight: wt, reps }, { weight: wt, reps }] });
const curl = (wt) => ({ id: 'c', name: 'Curl', sets: [{ weight: wt, reps: 10 }] });
const L = [w('2025-12-30', [bench(50)]), w('2026-01-05', [bench(50), curl(20)]), w('2026-01-12', [bench(55)]), w('2026-01-19', [bench(60), curl(25)]), w('2026-03-02', [curl(25)]), w('2026-03-03', [{ id: 'x', name: 'Empty', sets: [] }]), { ...w('2026-04-01', [bench(90)]), deleted: true }];

test('one year of workouts, summed the way History counts', () => {
  const R = yearReview(L, { year: 2026, units: { c: 'lb' }, cardio: [{ date: '2026-02-01', duration: 30 }, { date: '2025-02-01', duration: 99 }] });
  assert.equal(R.workouts, 4, 'last year, an empty and a deleted workout are left out'); assert.equal(R.days, 4); assert.equal(R.sets, 9, 'warm-up sets are not counted');
  assert.equal(R.kg, Math.round(50 * 16 + 55 * 16 + 60 * 16 + (20 * 10 + 25 * 10 + 25 * 10) / 2.20462));
  assert.equal(R.weeksInRow, 3); assert.deepEqual(R.bestMonth, { name: 'January', workouts: 3 }); assert.equal(R.months[2], 1);
  assert.deepEqual(R.top.map((x) => [x.name, x.sessions]), [['Bench press', 3], ['Curl', 3]]); assert.equal(R.top[0].top, 60); assert.equal(R.top[1].unit, 'lb');
  assert.equal(R.gain.name, 'Curl'); assert.equal(R.gain.pct, 25); assert.equal(R.minutes, 200); assert.deepEqual(R.cardio, { sessions: 1, minutes: 30 }); assert.equal(R.exercises, 2);
});
test('a year with nothing saved', () => {
  const R = yearReview(L, { year: 2024 }); assert.equal(R.workouts, 0); assert.equal(R.bestMonth, null); assert.equal(R.gain, null); assert.deepEqual(R.top, []); assert.equal(R.weeksInRow, 0);
  assert.equal(yearReview(null, { year: 2026 }).workouts, 0);
});
