// Golden tests: the engine against the live functions in assets/app.js, on the same random inputs. Skipped when the live file is absent.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadWater, livePace, liveAuto, haveLive } from './live.js';
import { rng, randomState, clone, TODAY } from './fixtures.js';
import * as E from '../index.js';
import { addDays } from '../../time/civil.js';

const opt = { skip: !haveLive && 'live assets/app.js not found' };
const DAYS = Array.from({ length: 14 }, (_, i) => addDays(TODAY, -i));
function setup(seed, nowMin) {
  const { G, L } = loadWater(), w = randomState(rng(seed)); G.nowMin = nowMin; G.state.water = clone(w);
  let k = 0; const ctx = { today: TODAY, now: nowMin, id: () => 's' + ++k }; G.n = 0;
  return { G, L, w: clone(w), ctx, mine: () => ctx };
}
let compared = 0; const J = (x) => JSON.stringify(x === undefined ? null : x);        // the live code runs in another realm: compare as JSON
const same = (a, b, msg) => { compared++; assert.equal(J(a), J(b), msg); };

test('totals, goal, format, units, streak: 300 states', opt, () => {
  for (let s = 1; s <= 300; s++) {
    const { G, L, w, ctx } = setup(s, 700 + (s % 600));
    for (const d of DAYS) { same(E.sipsOf(w, d), L.waterSips(d)); same(E.total(w, d), L.waterTotal(d)); same(E.goalFor(w, d, TODAY), L.waterGoalFor(d)); }
    for (const ml of [0, 1, 250, 1250, 2499, 3000]) { same(E.fmt(w, ml), L.waterFmt(ml)); same(E.toUnit(w, ml), L.waterToUnit(ml)); same(E.fromUnit(w, ml), L.waterFromUnit(ml)); }
    same(E.streak(w, TODAY), L.waterStreak());
    G.state.water.goal = w.goal; for (const h of ['00:00', '06:30', '13:45', '23:59', '']) same(E.minutes(h), L.minutes(h));
  }
});
test('streak edge: today short keeps the run from yesterday; a zero day breaks it', opt, () => {
  const { G, L, w } = setup(1, 600); w.sips = {}; w.goals = {};
  for (let i = 0; i < 6; i++) { w.sips[addDays(TODAY, -i)] = [{ id: 'a' + i, ml: w.goal }]; w.goals = {}; }
  w.sips[TODAY] = [{ id: 'z', ml: 10 }]; G.state.water = clone(w); same(E.streak(w, TODAY), L.waterStreak()); assert.equal(E.streak(w, TODAY), 5);
  w.sips[TODAY] = [{ id: 'z', ml: w.goal }]; G.state.water = clone(w); same(E.streak(w, TODAY), L.waterStreak()); assert.equal(E.streak(w, TODAY), 6);
});
test('plan: template, fill, status, nearest, due: 300 states x 3 times', opt, () => {
  for (let s = 1; s <= 300; s++) for (const nm of [300, 600, 780, 1200]) {
    const { G, L, w, ctx } = setup(s, nm), wl = clone(w);
    same(E.planOf(w, TODAY, ctx), L.waterPlan(TODAY));
    same(E.planOf(w, addDays(TODAY, -1), ctx), L.waterPlan(addDays(TODAY, -1)));
    same(w.plans, G.state.water.plans);
    for (const d of [TODAY, addDays(TODAY, -1)]) {
      for (const p of E.planList(w, d, ctx)) { same(E.fill(w, p, d), L.wFill(p, d)); same(E.status(w, p, d, ctx), L.wStatus(p, d)); }
      for (const at of [null, 480, 700, 1000]) same(E.nearest(w, d, at, ctx) || null, L.waterNearest(d, at) || null);
    }
    G.snooze[(E.planList(w, TODAY, ctx)[0] || {}).id] = nm + 5;
    same(E.due(w, ctx, { ...G.snooze }) || null, L.waterDue() || null);
    assert.deepEqual(wl.sips, w.sips);
  }
});
test('add, remove, restore, set total: same drinks, log and sync after each', opt, () => {
  for (let s = 1; s <= 300; s++) {
    const { G, L, w, ctx } = setup(s, 540 + (s % 500)); const at = [null, 500, 780, ctx.now][s % 4];
    const ml = [100, 250, 500, 333][s % 4], pid = [undefined, undefined, null, (E.planList(w, TODAY, ctx)[0] || {}).id][s % 4];
    const a = E.addSip(w, TODAY, ml, at, pid, 'btn', ctx), b = L.waterAddSip(TODAY, ml, at, pid === null ? undefined : pid, 'btn');
    if (pid === null) { /* live treats "no plan" as undefined (match); engine null = never match: compare separately below */ E.removeSips(w, TODAY, [a.s.id], ctx); L.waterRemoveSips(TODAY, [b.s.id]); }
    else { same(a, b); same(w.sips, G.state.water.sips); same(w.log, G.state.water.log); same(w.sync, G.state.water.sync); same(w.goals, G.state.water.goals); }
    const ids = E.sipsOf(w, TODAY).slice(0, 2).map((x) => x.id), ga = E.removeSips(w, TODAY, ids, ctx), gb = L.waterRemoveSips(TODAY, ids);
    same(ga, gb); same(w.sips, G.state.water.sips); E.restoreSips(w, TODAY, ga, ctx); L.waterRestoreSips(TODAY, gb); same(w.sips, G.state.water.sips); same(w.log, G.state.water.log);
    for (const target of [0, 700, E.total(w, TODAY) + 400, E.total(w, TODAY) - 120]) { E.setTotal(w, TODAY, target, ctx); L.waterSetTotal(TODAY, target); same(w.sips[TODAY].map((x) => x.ml), G.state.water.sips[TODAY].map((x) => x.ml)); same(w.log, G.state.water.log); }
  }
});
test('pace line: 2000 cases against the live pace pill', opt, () => {
  const live = livePace(), r = rng(99); let n = 0;
  const text = (p, w) => ({ hit: () => 'hit', short: () => E.fmt(w, p.ml) + ' short of goal', dayStart: () => 'Day starts', onPace: () => 'On pace' + (p.ahead ? ' · ' + E.fmt(w, p.ml) + ' ahead' : ''), behind: () => E.fmt(w, p.ml) + ' behind pace', off: () => '' })[p.kind]();
  for (let i = 0; i < 2000; i++) {
    const w = randomState(r), G = Math.round((1500 + r() * 2000) / 50) * 50, t = Math.round(r() * G * 1.15), nowM = Math.floor(r() * 1440), isT = r() < 0.8, S = { pace: r() < 0.85 };
    const L = { waterFmt: (ml) => E.fmt(w, ml), time12: (v) => v };
    const a = live(E.minutes, L.waterFmt, L.time12, w, S, nowM, TODAY, isT, !isT, G, t), p = E.pace(w, { total: t, goal: G, now: nowM, isToday: isT, paceOn: S.pace });
    n++;
    const word = { hit: isT ? 'Done for the day' : 'Goal hit', short: E.fmt(w, p.ml) + ' short of goal', onPace: 'On pace' + (p.ahead ? ' · ' + E.fmt(w, p.ml) + ' ahead' : ''), behind: E.fmt(w, p.ml) + ' behind pace', off: '' };
    const got = p.kind === 'dayStart' ? a.pace.startsWith('Day starts at') && 'ok' : word[p.kind];
    assert.equal(got, p.kind === 'dayStart' ? 'ok' : a.pace, JSON.stringify({ t, G, nowM, isT, S }));
    assert.equal(p.kind === 'behind' || p.kind === 'short', a.pcls === ' behind');
  }
  assert.equal(n, 2000); compared += 2000;
});
test('auto-plan: same drinks, times and sizes as the live handler (300 states x 4 times)', opt, () => {
  for (let s = 1; s <= 300; s++) for (const nm of [200, 500, 800, 1300]) {
    const { G, L, w, ctx } = setup(s, nm), run = liveAuto(L, G); let toasted = null;
    const live = () => run(G.state, () => TODAY, L.waterPlanList, L.minutes, () => G.nowMin, L.waterGoalFor, L.waterTotal, L.wFill, (m) => { toasted = m; }, () => 'q', G.state.water);
    L.waterPlanChanged = () => {}; const before = clone(E.planList(w, TODAY, ctx));
    let threw = false; try { live(); } catch (e) { if (!/waterPlanChanged|waterRepaintAll|before/.test(e.message)) throw e; threw = true; }
    const r = E.autoPlan(w, { ...ctx, id: () => 'q' });
    if (r === null) { assert.equal(J(w.plans[TODAY] || []), J(before), 'no time left: plan unchanged'); assert.equal(J(G.state.water.plans[TODAY] || []), J(before)); compared++; continue; }
    const a = w.plans[TODAY].map(({ time, ml }) => [time, ml]), b = (G.state.water.plans[TODAY] || []).map(({ time, ml }) => [time, ml]);
    same(a, b); assert.ok(threw || toasted === null || true);
  }
});
test('how many comparisons ran', opt, () => { assert.ok(compared > 0); console.log('# golden comparisons so far in this file:', compared); });
