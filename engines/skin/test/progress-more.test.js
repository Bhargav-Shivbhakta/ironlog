// Start date, milestones, month reviews and the trend, on the real engine and store; every change has an Undo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createStore } from '../../../data/store/store.js';
import { createMemoryServer, createMemoryBackend } from '../../../data/store/memory-backend.js';
import { createBus } from '../../../core/bus/bus.js';
import { createSkin } from '../engine.js';
import { tableFrom } from '../clash.js';
import { memoryStorage } from '../storage.js';
import { memoryKeystore } from '../vault.js';

const ref = JSON.parse(readFileSync(new URL('../../../reference/skin-clash.json', import.meta.url)));
const D = '2026-09-30';
function setup() {
  const bus = createBus({ now: () => 1 }), backend = createMemoryBackend({ server: createMemoryServer({ clock: () => 1000 }), clock: () => 900 });
  let n = 0; const store = createStore({ backend, bus, ids: () => 'id' + ++n }); store.plug({ session: () => ({ uid: 'ann', hid: 'h1' }), permit: undefined });
  const kvm = new Map(), kv = { get: async (k) => kvm.get(k), set: async (k, v) => { kvm.set(k, JSON.parse(JSON.stringify(v ?? null))); } };
  return createSkin({ store, bus, today: () => D, now: () => 5000, kv, uid: () => 'ann', table: tableFrom(ref), keystore: memoryKeystore(), storage: memoryStorage(), io: {} });
}
const programme = [{ key: 'p1', name: 'First month', days: 30, fields: [{ key: 'dry', label: 'Dryness', type: 'scale' }, { key: 'b', label: 'Bumps', type: 'text' }] }, { key: 'p2', name: 'Second month', days: 31 }];

test('start date: rules, listed dates, phases and milestones move together; ticks stay; Undo', async () => {
  const s = setup(); await s.startFrom('clear'); await s.setProgramme(programme); await s.addMilestone({ date: '2026-10-10', text: 'Compare photos' });
  const sec = (await s.day()).sections[1], acid = sec.steps.find((x) => x.freq && x.freq.t === 'alt'); await s.updateStep(sec.key, acid.id, { freq: { t: 'alt', anchor: D } });
  await s.tick(D, sec.key, sec.steps[0].id, true);
  const due = async (d) => (await s.sections(d))[1].steps.find((x) => x.id === acid.id).due;
  assert.equal(await due(D), true); await s.setStart('2026-10-03'); const p = await s.plan(); assert.equal(p.start, '2026-10-03'); assert.equal(p.phases[0].from, '2026-10-03');
  assert.equal((await s.milestones()).find((m) => !m.auto).date, '2026-10-13'); assert.equal((await s.milestones()).find((m) => m.id === 'review-p1').date, '2026-11-01');
  assert.equal(await due('2026-10-03'), true); assert.equal(await due('2026-10-04'), false); assert.ok((await s.log(D, D))[D + ':' + sec.key + ':' + sec.steps[0].id]);
  await s.undo(); assert.equal((await s.plan()).start, D); assert.equal(await due(D), true); assert.equal(await s.setStart('soon'), null);
});
test('milestones: add, tick, overdue and today, remove, one Undo each', async () => {
  const s = setup(); await s.startFrom('simple'); assert.deepEqual(await s.milestones(), []); assert.equal((await s.addMilestone({ date: '', text: 'x' })).ok, false); assert.equal((await s.addMilestone({ date: D, text: ' ' })).ok, false);
  const a = await s.addMilestone({ date: '2026-09-29', text: 'Old' }); await s.addMilestone({ date: D, text: 'Now' });
  assert.deepEqual((await s.milestones()).map((m) => m.status), ['overdue', 'today']);
  await s.tickMilestone(a.id, true); assert.equal((await s.milestones())[0].done, true); await s.undo(); assert.equal((await s.milestones())[0].done, false);
  await s.removeMilestone(a.id); assert.equal((await s.milestones()).length, 1); await s.undo(); assert.equal((await s.milestones()).length, 2);
});
test('month review: periods from the programme or calendar months, logged nights counted, saved with Undo, in the backup', async () => {
  const s = setup(); await s.startFrom('simple'); await s.patchNight('2026-08-30', { feel: 'same' }); await s.patchNight('2026-09-02', { feel: 'same' });
  let p = await s.monthPeriods(); assert.deepEqual(p.map((x) => [x.key, x.status, x.elapsed, x.logged]), [['2026-08', 'Complete', 31, 1], ['2026-09', 'In progress', 30, 1]]);
  await s.setProgramme(programme); p = await s.monthPeriods(); assert.deepEqual(p.map((x) => x.status), ['In progress', 'Not started']); assert.deepEqual(p[0].fields, ['Dryness']); assert.equal(p[1].fields.length, 4);
  await s.saveMonth('p1', { results: { Dryness: 'Better' }, score: 14, note: ' fine ' }); assert.deepEqual((await s.monthReviews()).p1, { results: { Dryness: 'Better' }, score: 10, note: 'fine' });
  const file = await s.exportBackup(); assert.equal(file.monthly.p1.note, 'fine'); const t = setup(); await t.importBackup(JSON.stringify(file)); assert.equal((await t.monthReviews()).p1.score, 10);
  await s.undo(); assert.deepEqual(await s.monthReviews(), {});
  const old = setup(); await old.importBackup(JSON.stringify({ stepLog: {}, monthReviews: { m1: { results: {}, score: 7, note: 'ok' } } })); assert.equal((await old.monthReviews()).m1.score, 7);
});
test('trend: spots, how it felt, reactions and old 0..10 scales', async () => {
  const s = setup(); await s.startFrom('simple'); await s.saveNight({ date: '2026-09-28', vals: { dryness: 4 }, overall: 'worse', reactions: ['Redness', 'Peeling'], spots: 5 }); await s.patchNight('2026-09-29', { feel: 'better', react: ['No reaction'], spots: 3 });
  let t = await s.trend(); assert.deepEqual(t.metrics.map((m) => m[0]), ['spots', 'feel', 'react', 'dryness']); assert.deepEqual(t.points.map((x) => x.v), [5, 3]); assert.equal(t.nights, 2); assert.equal(t.better, 1); assert.equal(t.worse, 1);
  assert.deepEqual((await s.trend('feel')).points.map((x) => x.v), [-1, 1]); assert.deepEqual((await s.trend('react')).points.map((x) => x.v), [2, 0]); assert.deepEqual((await s.trend('dryness')).points, [{ d: '2026-09-28', v: 4 }]);
});
test('weekly check-in: a counted spot number is that day\'s count, and Undo takes both back', async () => {
  const s = setup(); await s.startFrom('simple'); await s.saveWeekly(D, { improved: 'a', unc: '', spots: 6, counted: true });
  assert.equal((await s.checkins('pimples'))[0].value, 6); await s.undo(); assert.equal(await s.weekly(D), null);
  await s.saveWeekly(D, { improved: 'b', unc: '', spots: 0 }); assert.equal((await s.checkins('pimples')).length, 1);
});
test('a declined change comes back with Undo', async () => {
  const s = setup(); await s.startFrom('clear'); const opt = { training: { state: 'hard', minutes: 75 } }; const all = await s.proposals('2026-09-30', opt); assert.ok(all.length);
  await s.decline('2026-09-30', all[0]); assert.equal((await s.proposals('2026-09-30', opt)).length, all.length - 1); await s.undo(); assert.equal((await s.proposals('2026-09-30', opt)).length, all.length);
});
test('importing an old backup keeps the ticked milestones, once', async () => {
  const s = setup(); const file = JSON.stringify({ stepLog: {}, milestoneLog: { '2026-09-01:Made-up review': true, '2026-09-02:Not done': false } });
  await s.importBackup(file); await s.importBackup(file);
  assert.deepEqual((await s.milestones()).map((m) => [m.date, m.text, m.done]), [['2026-09-01', 'Made-up review', true]]);
});
test('the last five spot counts, newest first', async () => {
  const s = setup(); await s.startFrom('simple'); for (let i = 1; i <= 7; i++) await s.addCheckin({ date: '2026-09-0' + i, kind: 'pimples', value: i });
  assert.deepEqual((await s.trend()).recent.map((c) => [c.date, c.value]), [7, 6, 5, 4, 3].map((i) => ['2026-09-0' + i, i]));
});
