// Golden: the diet-phase functions (assets/plan-engine.js applyDietPhase, restoreDietMenu, rebuildPlanned, menuTotals) on a made-up plan.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { createDietPhase } from '../phase.js';
import { addDays } from '../../time/civil.js';
import { makeState, clone, TODAY } from './fixtures.js';

const file = new URL('../../../assets/plan-engine.js', import.meta.url), have = fs.existsSync(file);
const PLAN = {
  v: 1, effective: '2026-12-01', end: '2027-03-31', days: ['Monday'], dshort: { Monday: 'mon' },
  phases: [{ n: 1, start: '2026-12-01', end: '2026-12-31', cal: 2000, protein: 130, carbs: 220, fat: 60 }, { n: 2, start: '2027-01-01', end: '2027-02-15', cal: 1900, protein: 140, carbs: 190, fat: 58 }, { n: 3, start: '2027-02-16', end: '2027-03-31', cal: 2100, protein: 150, carbs: 230, fat: 62 }],
  deloads: [], cat: {}, workouts: {}, warm: {}, cool: {}, week: {}, text: {}, surya: {}, prep: {},
  diet: { profileId: 'pa', profileName: 'Pat', plannedIdPrefix: 'd-plan-', dinnerMealId: 'pa-m3', dinnerRule: 'Phase {n}: {cal} kcal, {protein} g protein', recipeFor: { 'r-bowl': 'lunch', 'r-oats': 'breakfast' }, recipeText: { 'r-bowl': { name: 'Phase bowl', method: 'Cook it.' }, 'r-oats': { name: 'Phase oats' } }, totalKeys: ['breakfast', 'lunch'], totalExtras: [{ foodId: 'apple', qty: 1, unit: 'piece' }] },
  menus: { 1: { breakfast: [{ foodId: 'oats', qty: 50, unit: 'g' }], lunch: [{ foodId: 'rice', qty: 150, unit: 'g' }] }, 2: { breakfast: [{ foodId: 'oats', qty: 60, unit: 'g' }, { foodId: 'milk', qty: 1, unit: 'cup' }], lunch: [{ foodId: 'rice', qty: 200, unit: 'g' }, { foodId: 'chick', qty: 100, unit: 'g' }] } },   // phase 3 has no menu on purpose
};
const live = () => { const sb = { window: {}, console }; vm.runInNewContext(fs.readFileSync(file, 'utf8'), sb); return sb.window.PlanEngine.build(clone(PLAN)); };
const norm = (x) => JSON.parse(JSON.stringify(x === undefined ? null : x));
let n = 0; const eq = (a, b, m) => { n++; assert.deepEqual(norm(a), norm(b), m); };
const stateFor = (seed) => { const S = makeState(seed); S.diary.forEach((e, i) => { if (e.profileId === 'pa' && i % 3 === 0) { e.status = 'planned'; e.id = 'd-plan-' + i; } }); S.planSeeded = { 'pa|2026-12-18': true, 'pa|2026-12-10': true, 'pb|2026-12-18': true }; return S; };

test('golden phase: apply, apply again, restore from backup, restore from seed, nothing to restore, on many dates and states', { skip: !have }, () => {
  for (let seed = 1; seed <= 8; seed++) for (const today of ['2026-11-20', '2026-12-17', '2027-01-10', '2027-02-20', '2027-03-31', '2027-06-01']) {
    const L = live(), M = createDietPhase(clone(PLAN)), a = stateFor(seed), b = clone(a);
    eq(M.applyDietPhase(a, today), L.applyDietPhase(b, today), 'apply result ' + today); eq(a, b, `state after apply ${seed} ${today}`);
    eq(M.applyDietPhase(a, addDays(today, 40)), L.applyDietPhase(b, addDays(today, 40)), 'second apply'); eq(a, b, 'state after second apply (backup kept)');
    const seedData = { recipes: clone(a.recipes.filter((r) => r.id === 'r-bowl')), goals: { calories: 1, protein: 2 }, dinnerRule: 'seed rule' };
    const c = clone(a), d = clone(b);
    eq(M.restoreDietMenu(a, today, seedData), L.restoreDietMenu(b, today, seedData), 'restore result'); eq(a, b, 'state after restore from backup');
    eq(M.restoreDietMenu(c, today, undefined), L.restoreDietMenu(d, today, undefined), 'restore again'); eq(c, d, 'state after restoring twice');
    const e = stateFor(seed), f = clone(e);   // never applied: no backup, falls back to the seed, or to nothing
    eq(M.restoreDietMenu(e, today, seedData), L.restoreDietMenu(f, today, seedData), 'restore from seed'); eq(e, f, 'state after restore from seed');
    const g = stateFor(seed), h = clone(g); eq(M.restoreDietMenu(g, today), L.restoreDietMenu(h, today), 'nothing to restore'); eq(g, h, 'untouched');
  }
  eq(M0().applyDietPhase(null, TODAY), live().applyDietPhase(null, TODAY), 'null state'); eq(M0().restoreDietMenu(null, TODAY), live().restoreDietMenu(null, TODAY), 'null restore');
  const x = { recipes: [], meals: [] }, y = clone(x); eq(M0().applyDietPhase(x, TODAY), live().applyDietPhase(y, TODAY), 'empty'); eq(x, y, 'empty state');
});
const M0 = () => createDietPhase(clone(PLAN));
test('golden phase: the plan only rebuilds unlogged planned meals from today on, and menuTotals adds the listed menus', { skip: !have }, () => {
  const L = live(), M = M0(), S = stateFor(2), nut = (items) => ({ count: items.length, qty: items.reduce((s, i) => s + i.qty, 0) });
  for (const k of [1, 2, 3, 9]) eq(M.menuTotals(k, nut), L.menuTotals(k, nut), 'menuTotals ' + k);
  eq(M.menuTotals(1, null), L.menuTotals(1, null), 'no helper');
  for (const d of ['2026-11-01', '2026-12-01', '2026-12-31', '2027-01-01', '2027-04-02', '', null]) eq(M.phaseFor(d), L.phaseFor(d), 'phaseFor ' + d);
  const a = clone(S), b = clone(S); M.rebuildPlanned(a, '2026-12-17'); L.applyDietPhase(b, '2026-12-17'); const kept = (st) => st.diary.filter((e) => e.profileId === 'pa' && e.date >= '2026-12-17' && e.status === 'planned' && !e.replaced && e.mealId && String(e.id).startsWith('d-plan-'));
  assert.equal(kept(a).length, 0); assert.equal(kept(b).length, 0); eq(a.diary.filter((e) => e.profileId === 'pb'), S.diary.filter((e) => e.profileId === 'pb'), 'the other person is untouched');
  console.log('golden phase comparisons:', n);
});
