import test from 'node:test';
import assert from 'node:assert/strict';
import { emptyDraft, buildProgramme, draftFromPlan, validate } from './programme.js';
import { createDevTraining } from './dev.js';
import { createBus } from '../../core/bus/bus.js';

const draft = () => { const d = emptyDraft('2026-12-14'); d.days.Monday = { name: 'Upper', exercises: [{ name: 'Bench press', sets: 3, a: 8, b: 10, rest: 90 }, { name: 'Row', sets: 3, a: 10, b: 12, rest: 60 }] }; d.days.Thursday = { name: 'Lower', exercises: [{ name: 'Squat', sets: 4, a: 5, b: 8, rest: 150 }] };
  d.phases = [{ name: 'Build', weeks: 4 }, { name: 'Push', weeks: 3 }]; return d; };
test('validation says what is missing in plain words', () => {
  assert.match(validate(emptyDraft('2026-12-14')), /exercise/); const d = draft(); assert.equal(validate(d), null);
  d.phases[1].name = ' '; assert.match(validate(d), /phase a name/); d.phases[1].name = 'x'; d.days.Monday.name = ''; assert.match(validate(d), /training day a name/);
});
test('a draft becomes a plan with consecutive phases and back again', () => {
  const p = buildProgramme(draft()); assert.equal(p.phases.length, 2); assert.equal(p.phases[0].start, '2026-12-14'); assert.equal(p.phases[0].end, '2027-01-10'); assert.equal(p.phases[1].start, '2027-01-11'); assert.equal(p.end, '2027-01-31');
  assert.equal(p.week.Monday.status, 'Train'); assert.equal(p.week.Tuesday.status, 'Rest'); assert.equal(p.workouts[2].Thursday[0].sets, 4);
  const d2 = draftFromPlan(p, '2026-12-14'); assert.equal(d2.days.Monday.exercises[1].name, 'Row'); assert.deepEqual(d2.phases.map((x) => x.weeks), [4, 3]);
});
test('the engine reads a user-made programme: today, the right exercises, sets in range', async () => {
  const x = await createDevTraining({ bus: createBus({ strict: false }), today: () => '2026-12-14', now: () => Date.parse('2026-12-14T09:00:00Z'), seed: false });
  await x.model.act.saveProgramme(draft()); const S = x.model.state; assert.equal(S.day, 'Monday'); assert.deepEqual(S.ex.map((e) => e.name), ['Bench press', 'Row']); assert.equal(S.ex[0].sets.length, 3);
  assert.equal(S.planName, 'Upper'); assert.equal((await x.model.programme()).phases.length, 2);
});

test('a Diet menu per phase: needs calories and protein, goes to Diet with the phase dates', async () => {
  const { dietProgramme } = await import('./programme.js'); const d = draft(); d.diet = { on: true }; assert.match(validate(d), /Diet menu/);
  d.phases[0].kcal = 2200; d.phases[0].protein = 140; d.phases[1].kcal = 2000; d.phases[1].protein = 150; assert.equal(validate(d), null);
  const p = dietProgramme(buildProgramme(d), d.name); assert.deepEqual(p.phases.map((x) => [x.from, x.to, x.kcal]), [['2026-12-14', '2027-01-10', 2200], ['2027-01-11', '2027-01-31', 2000]]); assert.equal(p.link.app, 'training');
  const x = await createDevTraining({ bus: createBus({ strict: false }), today: () => '2026-12-14', now: () => Date.parse('2026-12-14T09:00:00Z'), seed: false }), got = [];
  const r = await x.model.act.saveProgramme(d); assert.match(r.msg, /Diet is not available/);
  const y = await createDevTraining({ bus: createBus({ strict: false }), today: () => '2026-12-14', now: () => Date.parse('2026-12-14T09:00:00Z'), seed: false, dietMenus: { attach: async (p) => { got.push(p); } } }); const r2 = await y.model.act.saveProgramme(d); assert.match(r2.msg, /Diet menu for each phase/); assert.equal(got[0].phases.length, 2);
  assert.equal(draftFromPlan(buildProgramme(d), '2026-12-14').diet.on, true);
});

test('deload weeks: the last week of each block, off when the person turns them off, and the engine sees them', async () => {
  const d = draft(); d.deload = { on: true, every: 3 }; const p = buildProgramme(d);
  assert.deepEqual(p.deloads.map((x) => [x.start, x.end]), [['2026-12-28', '2027-01-03'], ['2027-01-25', '2027-01-31']]);   // week 3 of 'Build' (4 wk) and week 3 of 'Push' (3 wk)
  d.deload.on = false; assert.equal(buildProgramme(d).deloads.length, 0); d.deload = { on: true, every: 1 }; assert.match(validate(d), /Deload/);
  const x = await createDevTraining({ bus: createBus({ strict: false }), today: () => '2026-12-29', now: () => Date.parse('2026-12-29T09:00:00Z'), seed: false }); const d2 = draft(); d2.deload = { on: true, every: 3 }; await x.model.act.saveProgramme(d2);
  assert.ok((await x.engine.plan('2026-12-29')).deload);
});
