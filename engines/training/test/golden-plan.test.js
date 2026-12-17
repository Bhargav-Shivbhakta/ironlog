// Golden: the new plan module equals assets/plan-engine.js on the same (made-up) plan over every date.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { buildPlan } from '../plan.js';
import { addDays } from '../../time/civil.js';
import { PLAN } from './fixtures.js';

const file = new URL('../../../assets/plan-engine.js', import.meta.url);
const have = fs.existsSync(file);
function liveBuild(D) {
  const sandbox = { window: {}, console }; sandbox.window.window = sandbox.window;
  vm.runInNewContext(fs.readFileSync(file, 'utf8'), sandbox);
  return sandbox.window.PlanEngine.build(JSON.parse(JSON.stringify(D)));
}
const norm = (x) => JSON.parse(JSON.stringify(x === undefined ? null : x));
let compared = 0;
const eq = (a, b, msg) => { compared++; assert.deepEqual(norm(a), norm(b), msg); };

test('golden plan: phaseFor, deloadFor, active, resolve, warmupFor, suryaFor on every date from before the plan to after its end', { skip: !have }, () => {
  const live = liveBuild(PLAN), mine = buildPlan(JSON.parse(JSON.stringify(PLAN)));
  const dates = ['', null, '2025-12-31']; for (let d = '2026-01-01'; d <= '2026-07-20'; d = addDays(d, 1)) dates.push(d);
  for (const d of dates) {
    eq(mine.phaseFor(d), live.phaseFor(d), 'phaseFor ' + d);
    eq(mine.deloadFor(d), live.deloadFor(d), 'deloadFor ' + d);
    eq(mine.active(d), live.active(d), 'active ' + d);
    eq(mine.resolve(d), live.resolve(d), 'resolve ' + d);
    for (const n of [undefined, 0, 1, 2, 3, 5, 8, 9, 20]) eq(mine.suryaFor(d, n), live.suryaFor(d, n), `surya ${d} ${n}`);
    for (const day of PLAN.days.concat(['Funday'])) for (const n of [1, 6]) eq(mine.warmupFor(d, day, n), live.warmupFor(d, day, n), `warmup ${d} ${day} ${n}`);
  }
  eq(mine.allWorkouts(), live.allWorkouts(), 'allWorkouts');
  assert.ok(compared > 5000, 'compared ' + compared);
  console.log('golden plan comparisons:', compared);
});
test('golden plan: a plan with no phases builds nothing, like the live engine', { skip: !have }, () => {
  assert.equal(buildPlan(null), null); assert.equal(buildPlan({ phases: [] }), null);
  assert.equal(liveBuild({ phases: [] }), null);
});
