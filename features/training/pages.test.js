// The Training app pages: routes, friendly dates, history rows and edit fields, backup files, food averages. Made-up data.
import test from 'node:test';
import assert from 'node:assert/strict';
import { viewOf, PAGE_TITLES } from './pages.js';
import { niceDate, weekLabel } from './pages-lib.js';
import { summary, editBody } from './pages-history.js';
import { inspect, oldRecords, countText, snapshot, revert } from './pages-backup.js';
import { foodAverages, energyCard } from './pages-progress.js';
import { makeBackup } from '../../engines/training/backup-full.js';
import { ROUTES } from '../../core/router/routes.js';
import { createDevTraining } from './dev.js';
import { createBus } from '../../core/bus/bus.js';

test('every page has a route on the Training door', () => {
  for (const v of Object.keys(PAGE_TITLES)) { assert.equal(ROUTES['training-' + v].door, 'training'); assert.equal(viewOf('training-' + v), v); }
  assert.equal(viewOf('training'), null); assert.equal(viewOf('diet-history'), null); assert.equal(viewOf('history'), null);
});
test('dates read like words, never ISO', () => {
  assert.equal(niceDate('2026-12-19', '2026-12-21'), 'Sat 19 Dec');
  assert.equal(niceDate('2026-12-20', '2026-12-21'), 'Yesterday');
  assert.equal(niceDate('2025-12-19', '2026-12-21'), 'Fri 19 Dec 2025');
  assert.equal(weekLabel('2026-12-14', '2026-12-21'), '14 – 20 Dec');
  assert.equal(weekLabel('2026-11-30', '2026-12-21'), '30 Nov – 6 Dec');
});
test('history row summary and edit fields carry the record', () => {
  const r = { date: '2026-12-19', w: { day: 'Saturday', sessionDurationSec: 3000, exercises: [{ id: 'a', name: '<Bench>', sets: [{ weight: 50, reps: 8 }] }] } };
  assert.equal(summary('lift', r).sub, '50 min · 1 exercise · 1 set');
  const html = editBody('lift', r, { a: 'lb' });
  assert.ok(html.includes('&lt;Bench&gt;') && html.includes('value="50"') && html.includes('data-unit="lb"'));
  const c = editBody('cardio', { e: { machine: 'Treadmill', duration: 20, elevation: 30, totalCal: 210, avgPace: '10:00', effort: 'Good', notes: 'x' } }, {});
  for (const f of ['duration', 'speed', 'incline', 'distance', 'elevation', 'activeCal', 'totalCal', 'avgHr', 'avgPace', 'effort', 'notes']) assert.ok(c.includes(`data-f="${f}"`), f);
});
test('backup files: new format, the old app\'s file, and junk', () => {
  const made = makeBackup({ checkins: [{ id: '2026-12-01', data: { date: '2026-12-01', weight: 70 } }] }, '2026-12-21');
  const read = inspect(made.text); assert.equal(read.records.length, 1); assert.equal(countText(read.records), '1 check-in');
  assert.ok(inspect('nope').error); assert.ok(inspect('{"app":"diet"}').error);
  const old = inspect(JSON.stringify({ app: 'IronLog Gym', profiles: { one: { dailyLogs: { '2026-01-02': { date: '2026-01-02', weight: 71 } } }, two: { dailyLogs: { '2026-01-02': { date: '2026-01-02', weight: 90 } } } } }));
  assert.deepEqual(old.people, ['one', 'two']);
  const mine = oldRecords(old.payload, 'one'); assert.equal(mine.length, 1); assert.equal(mine[0].data.weight, 71);
});
test('restore can be undone: replaced records return, new ones go', async () => {
  const { store, model } = await createDevTraining({ bus: createBus(), today: () => '2026-12-21', seed: false });
  await store.create('checkins', { date: '2026-12-01', weight: 70 }, { id: '2026-12-01' });
  const records = [{ kind: 'checkins', id: '2026-12-01', data: { date: '2026-12-01', weight: 99 } }, { kind: 'checkins', id: '2026-12-02', data: { date: '2026-12-02', weight: 80 } }];
  const snap = await snapshot(store, records); await model.load(); await model.day.restoreBackup(records);
  assert.equal((await store.query('checkins', [])).length, 2);
  await revert(store, snap);
  const left = await store.query('checkins', []); assert.equal(left.length, 1); assert.equal(left[0].weight, 70);
});
test('history reaches records older than 400 days, and a cardio edit keeps watch fields', async () => {
  const { engine, model } = await createDevTraining({ bus: createBus(), today: () => '2026-12-21', seed: false });
  await engine.cardio.save({ date: '2024-03-05', machine: 'Treadmill', duration: 20, elevation: 12 });
  const rows = await engine.history.rows('cardio'); assert.equal(rows.length, 1);
  await engine.history.editCardio(rows[0].rowId, { machine: 'Treadmill', duration: '25', elevation: '40', totalCal: '200', effort: 'Good' });
  const [r] = await engine.history.rows('cardio'); assert.equal(r.e.duration, 25); assert.equal(r.e.elevation, 40); assert.equal(r.e.totalCal, 200); assert.equal(r.e.effort, 'Good');
  await engine.history.editCardio(r.rowId, { machine: 'Treadmill', duration: '30' });
  assert.equal((await engine.history.rows('cardio'))[0].e.elevation, 40);
  assert.ok(model);
});
test('7-day food averages use the logged days only; an empty Energy card asks for setup', () => {
  assert.deepEqual(foodAverages([{ calories: 2000, protein: 100 }, { calories: 0, protein: 0 }, { calories: 1000, protein: 50 }, null]), { days: 2, kcal: 1500, protein: 75 });
  assert.equal(foodAverages([]).days, 0);
  assert.ok(energyCard({ empty: true, label: 'Add body stats' }).includes('tp.diet'));
  assert.equal(energyCard(null), '');
});
