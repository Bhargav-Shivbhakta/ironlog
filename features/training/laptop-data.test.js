// The numbers of the Training laptop pages, from made-up records.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { weeklyVolume, liftTrends, records, session, weekGroups, exerciseHistory, phaseBar, minutesOf, nice, longDate, dayMon } from './laptop-data.js';

const W = (date, exs, min = 50) => ({ rowId: date, date, w: { date, day: 'X', exercises: exs, sessionDurationSec: min * 60, sessions: [{ startedAt: date + 'T17:00:00', endedAt: date + 'T17:50:00' }] } });
const E = (id, name, sets) => ({ id, name, sets: sets.map(([weight, reps, type]) => ({ weight, reps, type: type || 'working' })) });
const rows = [W('2026-12-01', [E('bp', 'Bench press', [[50, 8], [50, 8], [20, 10, 'warmup']])]), W('2026-12-08', [E('bp', 'Bench press', [[52.5, 8], [52.5, 7]]), E('sq', 'Back squat', [[80, 5]])]),
  W('2026-12-15', [E('bp', 'Bench press', [[55, 8]]), E('sq', 'Back squat', [[80, 6]])]), W('2026-12-21', [E('bp', 'Bench press', [[55, 6]])])];
const T = '2026-12-22';
test('weekly volume: Monday weeks, warm-ups left out, empty weeks are 0, lb counted in kg', () => {
  const v = weeklyVolume(rows, T, 4); assert.deepEqual(v.map((x) => x.week), ['2026-11-30', '2026-12-07', '2026-12-14', '2026-12-21']);
  assert.deepEqual(v.map((x) => x.kg), [800, 1188, 920, 330]);
  assert.equal(weeklyVolume([W('2026-12-21', [E('x', 'X', [[100, 1]])])], T, 1, { x: 'lb' })[0].kg, 45);
});
test('lift trends, records, a session, week groups, one exercise', () => {
  const t = liftTrends(rows, T); assert.equal(t[0].name, 'Bench press'); assert.equal(t[0].series.length, 4); assert.equal(t[1].name, 'Back squat'); assert.ok(t[0].change > 0);
  const r = records(rows, T); assert.deepEqual(r.map((x) => [x.name, x.set, x.date]), [['Back squat', '80 × 6', '2026-12-15'], ['Bench press', '55 × 8', '2026-12-15']]);
  const s = session(rows[1].w); assert.deepEqual([s.min, s.sets, s.kg, s.from, s.to], [50, 3, 1188, '17:00', '17:50']); assert.equal(s.lines[0].text, '52.5 × 8, 52.5 × 7');
  const g = weekGroups(rows, T); assert.deepEqual(g.map((x) => x.title), ['This week', 'Last week', '7 to 13 December', '30 November to 6 December']); assert.equal(g[0].rows[0].date, '2026-12-21');
  const h = exerciseHistory(rows, T, { id: 'bp', name: 'Bench press' }); assert.equal(h.list[0].date, '2026-12-21'); assert.equal(h.series.length, 4); assert.equal(h.bestSet.text, '55 × 8');
  assert.equal(minutesOf([{ sets: 4, rest: 120 }, { sets: 3, rest: 90 }]), 20); assert.equal(nice(T, T), 'Today'); assert.equal(nice('2026-12-21', T), 'Yesterday'); assert.equal(longDate('2026-12-18'), 'Friday 18 December'); assert.equal(dayMon('2026-10-05'), '5 Oct');
});
test('phase bar: deloads cut into their phase; done, current and coming', () => {
  const b = phaseBar([{ name: 'Base', start: '2026-11-02', end: '2026-11-29' }, { name: 'Build', start: '2026-11-30', end: '2027-01-03' }], [{ start: '2026-12-28', end: '2027-01-03', label: 'Deload' }], T);
  assert.deepEqual(b.map((x) => [x.name, x.state]), [['Base, 4 weeks', 'done'], ['Build, 4 weeks', 'cur'], ['Deload', '']]);
});
