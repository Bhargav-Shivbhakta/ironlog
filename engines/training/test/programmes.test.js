// Ready programmes: at least 50, each a valid programme draft, every exercise in the library with equipment the kit allows, no move twice in a day.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readyProgrammes, readyDraft, pickReady, KITS } from '../programmes.js';
import { validate, buildProgramme, WEEKDAYS } from '../../../features/training/programme.js';

const LIB = JSON.parse(readFileSync(new URL('../../../features/training/library/exercises.json', import.meta.url), 'utf8')), eqOf = new Map(LIB.rows.map((r) => [r[1], LIB.eq[r[2]]]));
const ALLOWED = { gym: null, home: new Set(['body only', 'dumbbell', 'bands', 'kettlebells', 'exercise ball']), none: new Set(['body only']) };
test('50 or more ready programmes, each valid, each move in the library with the kit\'s equipment', () => {
  const all = readyProgrammes(); assert.ok(all.length >= 50, all.length + ' programmes');
  assert.equal(new Set(all.map((p) => p.id)).size, all.length); assert.equal(new Set(all.map((p) => p.name + p.kit)).size, all.length);
  for (const p of all) {
    const d = readyDraft(p.id, '2026-12-22'); assert.equal(validate(d), null, p.id); const plan = buildProgramme(d); assert.ok(plan.phases.length && plan.days.length, p.id);
    const used = WEEKDAYS.filter((w) => d.days[w].exercises.length); assert.deepEqual(used, p.perWeek); assert.equal(used.length, p.days);
    for (const w of used) { const names = d.days[w].exercises.map((e) => e.name); assert.equal(new Set(names).size, names.length, p.id + ' ' + w);
      for (const e of d.days[w].exercises) { assert.ok(eqOf.has(e.name), e.name + ' is in the library'); assert.equal(eqOf.get(e.name), e.kind, e.name); if (ALLOWED[p.kit]) assert.ok(ALLOWED[p.kit].has(e.kind), p.id + ': ' + e.name + ' needs ' + e.kind);
        assert.ok(e.sets >= 2 && e.sets <= 4 && e.a <= e.b && e.rest >= 45, p.id + ' ' + e.name); } }
    assert.ok(p.minutes >= 15 && p.minutes <= 120, p.id + ' ' + p.minutes); assert.ok(!/cure|treat|safe|guarantee|injur/i.test(p.name + p.summary), 'no claims');
  }
  assert.deepEqual(Object.keys(KITS), ['gym', 'home', 'none']); assert.equal(readyDraft('nope', '2026-12-22'), null);
});
test('pick: by equipment, goal and days a week, closest days first', () => {
  const r = pickReady({ kit: 'none', days: 3, goal: 'muscle' }); assert.ok(r.length >= 3); assert.ok(r.every((p) => p.kit === 'none' && p.goal === 'muscle' && p.days <= 3)); assert.equal(r[0].days, 3);
  assert.ok(pickReady({ kit: 'home', goal: 'strength' }).some((p) => p.split === 'strength3')); assert.equal(pickReady({ kit: 'none', goal: 'strength', days: 3 }).some((p) => p.split === 'strength3'), false);
});
// launch check 2026-12-26: setup's "Where do you train?" builds a real first workout, starting today
test('starter: the full-body programme for the kit, first day today, then every other day, valid', async () => {
  const { starterDraft } = await import('../programmes.js');
  for (const [day, wd] of [['2026-12-26', 'Saturday'], ['2026-12-28', 'Monday'], ['2026-12-27', 'Sunday']]) for (const kit of ['gym', 'home', 'none']) {
    const d = starterDraft(kit, day); assert.equal(validate(d), null); assert.equal(d.start, day); assert.equal(d.starter, kit);
    const used = WEEKDAYS.filter((w) => d.days[w].exercises.length); assert.equal(used.length, 3, kit + ' ' + day);
    assert.ok(d.days[wd].exercises.length >= 4, kit + ' ' + day + ': a workout today'); assert.equal(d.days[wd].name, 'Full body A');
    for (const w of used) for (const e of d.days[w].exercises) { assert.ok(eqOf.has(e.name), e.name); if (ALLOWED[kit]) assert.ok(ALLOWED[kit].has(e.kind), kit + ': ' + e.name); }
    const plan = buildProgramme(d); assert.equal(plan.week[wd].status, 'Train'); assert.ok(plan.workouts[1][wd].length >= 4);
  }
  assert.equal(starterDraft('nope', '2026-12-26').starter, 'gym');
});
