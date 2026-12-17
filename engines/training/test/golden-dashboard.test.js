// Golden: today targets, goal rings, the three tiles, progress totals / weight trend / cardio totals and weekly charts equal the live code (made-up data).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { loadLive, haveLive, LIVE_FILE } from './live.js';
import * as D from '../dashboard.js';
import * as A from '../analytics.js';
import { addDays } from '../../time/civil.js';
import { rng } from './fixtures.js';

const opt = { skip: !haveLive };
const V2 = new URL('../../../gym/gym-v2.js', import.meta.url);
let n = 0; const same = (a, b, m) => { n++; assert.deepEqual(JSON.parse(JSON.stringify(a ?? null)), JSON.parse(JSON.stringify(b ?? null)), m); };
const TODAY = '2026-06-15';
const NOW = Date.parse('2026-06-15T12:00:00');
class FixedDate extends Date { constructor(...a) { if (a.length) super(...a); else super(NOW); } static now() { return NOW; } }
const MACHINES = ['Treadmill walk', 'Treadmill run', 'Stationary cycle', 'Elliptical', 'Rowing machine', 'Yoga', 'Swimming'];
const pick = (r, a) => a[Math.floor(r() * a.length)];
const el = () => ({ innerHTML: '', textContent: '', style: {}, value: '', appendChild() {}, addEventListener() {}, querySelector: () => el() });
const makeEls = () => { const els = {}; return { els, get: (id) => (els[id] = els[id] || el()) }; };

function targetCase(r, seed) {
  const fixedPlan = seed % 2 === 0, phaseN = fixedPlan ? 1 + (seed % 3) : null;
  const defs = [['Calories', pick(r, ['2,000 ± 100', '1800-2000', '2500'])], ['Protein', pick(r, ['120 g', '100-130'])], ['Fat', '60 g'], ['Carbs', '200 g'], ['Water', '3 L'], ['Steps', pick(r, ['8,000', '10000'])], ['Sleep', '7-8 h'], ['Lifting', '4/wk'], ['Cardio', '3/wk'], ['Notes', 'be kind'], ['Skin', 'no number']].filter(() => r() < .85).map(([label, val]) => ({ label, val }));
  const override = {}; for (const d of defs) if (r() < .4) { override[d.label] = pick(r, [1500, 90, 2.5, 12000]); if (fixedPlan && r() < .6) override['__ph_' + d.label] = pick(r, [1, 2, 3, null]); }
  const log = r() < .15 ? null : { water: pick(r, [0, 1.5, 3.4, undefined]), steps: pick(r, [0, 4321, 12000, undefined]), sleep: pick(r, [0, 6.5, 8, undefined]) };
  const totals = { calories: pick(r, [0, 850.4, 1999, 2400.55, undefined]), protein: pick(r, [0, 33.3, 140]), fat: pick(r, [10, 66.5]), carbs: pick(r, [0, 250.2, 199]) };
  const lifts = Array.from({ length: Math.floor(r() * 7) }, () => ({ date: addDays(TODAY, -Math.floor(r() * 10)), exercises: r() < .8 ? [{ sets: r() < .8 ? [{ weight: 10, reps: 5 }] : [] }] : [] }));
  const cardio = Array.from({ length: Math.floor(r() * 6) }, () => ({ date: addDays(TODAY, -Math.floor(r() * 10)), entries: r() < .8 ? [{ machine: 'Bike' }] : [] }));
  return { fixedPlan, phaseN, defs, override, log, totals, lifts, cardio };
}
function liveTargets(c) {
  const { els, get } = makeEls(), dayTotals = c.totals;
  const prof = { id: 'p1', fixedPlan: c.fixedPlan, dietTargets: c.defs, dietTargetsFor: c.defs.length % 2 ? undefined : () => c.defs };
  const L = loadLive(['addDaysStr', 'parseTargetNumber', 'TARGET_UNITS', 'renderTodayTargets'], { activeProfile: prof, todayStr: () => TODAY, escHtml: (s) => String(s), document: { getElementById: get },
    getTargetsOverride: async () => c.override, getDaily: async () => c.log, listLift: async () => c.lifts, listCardio: async () => c.cardio, loadLiveDietData: async () => {}, dietStateLive: { diary: [] }, dietDayTotals: () => dayTotals,
    wireTodayTargetEdits() {}, window: { BHARGAV_PLAN: c.phaseN != null ? { phaseFor: () => ({ n: c.phaseN }) } : undefined } });
  return L.renderTodayTargets().then(() => ({ html: els['today-target-bars'].innerHTML, hidden: els['today-targets-panel'].style.display }));
}
function parseRows(html) {
  return html.split('<div class="target-row" data-label="').slice(1).map((b) => {
    const label = b.slice(0, b.indexOf('"'));
    if (b.includes('tg-plain')) return { label, kind: 'plain', val: /tg-plain">([^<]*)</.exec(b)[1] };
    const m = /width:(\d+)%;opacity:([\d.]+)"[\s\S]*?tg-val">([^ ]+) \/ <span class="tg-target" data-target="([^"]*)">[^<]*<\/span>( [^ <]+)?/.exec(b);
    return { label, kind: 'bar', pct: +m[1], opacity: m[2], curDisp: m[3], targetNum: +m[4], unit: (m[5] || '').trim() };
  });
}

test('golden today targets: bar rows, edited targets, per-phase edits, week counts, plain rows (TRN-031/032)', opt, async () => {
  const r = rng(41);
  for (let seed = 1; seed <= 120; seed++) {
    const c = targetCase(r, seed), live = await liveTargets(c);
    if (!c.defs.length) { assert.equal(live.hidden, 'none'); continue; }
    const counts = D.weekCounts(c.lifts, c.cardio, TODAY), rows = D.targetRows({ defs: c.defs, override: c.override, live: D.liveValues({ log: c.log, totals: c.totals, counts }), fixedPlan: c.fixedPlan, phaseN: c.phaseN });
    const mine = rows.map((x) => (x.kind === 'plain' ? x : { label: x.label, kind: 'bar', pct: x.pct, opacity: x.opacity, curDisp: String(x.curDisp), targetNum: x.targetNum, unit: x.unit }));
    same(mine, parseRows(live.html), 'seed ' + seed);
  }
});
test('target numbers and edits (TRN-031/032)', opt, async () => {
  const L = loadLive(['parseTargetNumber', 'TARGET_UNITS']);
  for (const v of ['2,000 ± 100', '1800-2000', '1,800 – 2,000', '120 g', 'about 7.5 h', 'none', '', '12,500', '7-8 h']) same(D.parseTargetNumber(v), L.parseTargetNumber(v), v);
  same(D.TARGET_UNITS, L.TARGET_UNITS);
  for (const [v, ok] of [[2000, true], [0.5, true], [0, false], [-3, false], [NaN, false], [Infinity, false]]) assert.equal(D.validTarget(v), ok, String(v));
  const src = fs.readFileSync(LIVE_FILE, 'utf8'); assert.ok(src.includes('if(!isFinite(num) || num<=0) return;'));
  for (const [fixed, phase, plan] of [[false, null, undefined], [true, 2, { phaseFor: () => ({ n: 2 }) }], [true, null, { phaseFor: () => null }], [false, 3, { phaseFor: () => ({ n: 3 }) }]]) {
    let saved; const L2 = loadLive(['saveTargetOverride'], { activeProfile: { id: 'p', fixedPlan: fixed }, window: { BHARGAV_PLAN: plan }, todayStr: () => TODAY, targetsOverrideDoc: () => ({ set: async (v) => { saved = v; } }) });
    await L2.saveTargetOverride('Steps', 9000); same(D.targetUpdate('Steps', 9000, { fixedPlan: fixed, phaseN: plan && plan.phaseFor() ? plan.phaseFor().n : null }), saved);
  }
});
test('golden goal rings: percent, full, 1.2k numbers, order, empty text (TRN-028)', opt, async () => {
  const r = rng(77), v2 = fs.readFileSync(V2, 'utf8'), GM = new Function('return ' + /var GOAL_MAP=(\[.*?\]);/.exec(v2)[1])();
  same(D.GOAL_MAP, GM);
  for (let seed = 1; seed <= 120; seed++) {
    const c = targetCase(r, seed), live = await liveTargets(c), pr = parseRows(live.html);
    const fake = pr.map((x) => ({ dataset: { label: x.label }, querySelector: (q) => (x.kind === 'plain' ? null : q === '.tg-val' ? { textContent: x.curDisp + ' / ' + x.targetNum + (x.unit ? ' ' + x.unit : '') + ' ✎' } : q === '.tg-target' ? { textContent: String(x.targetNum) } : null) }));
    const box = { innerHTML: '' }, L = loadLive(['renderGoals'], { GOAL_MAP: GM, $$: () => fake, $: () => box }, V2); L.renderGoals();
    const rings = D.goalRings(D.targetRows({ defs: c.defs, override: c.override, live: D.liveValues({ log: c.log, totals: c.totals, counts: D.weekCounts(c.lifts, c.cardio, TODAY) }), fixedPlan: c.fixedPlan, phaseN: c.phaseN }));
    const html = rings.map((g) => '<button type="button" class="gv-ring' + (g.full ? ' full' : '') + '" style="--p:' + g.percent + '" data-goal="' + g.key + '"><i>' + (g.full ? '✓' : g.show) + '</i>' + g.name + '</button>').join('') || '<span class="panel-subtitle">' + D.GOALS_EMPTY_TEXT + '</span>';
    assert.equal(html, box.innerHTML, 'seed ' + seed); n++;
  }
});

function tileProf(seed) {
  const phases = seed % 3 ? [{ n: 1, name: 'Base', start: '2026-01-05', end: '2026-03-01' }, { n: 2, name: 'Build', start: '2026-03-02', end: '2026-06-28' }] : undefined;
  return { fixedPlan: seed % 2 === 0, phases, program: { startDate: pick(rng(seed), ['2026-01-05', '2026-06-15', '2026-07-20']), endDate: '2026-12-31', targetWeight: 72.5, startWeight: 80 } };
}
test('golden tiles: programme day, phase text, latest weight and to-go (TRN-029)', opt, async () => {
  const r = rng(99);
  for (let seed = 1; seed <= 90; seed++) for (const today of ['2026-01-04', '2026-01-05', TODAY, '2027-02-01']) {
    const p = tileProf(seed), daily = r() < .2 ? [] : Array.from({ length: 1 + Math.floor(r() * 3) }, (_, i) => ({ date: addDays(today, -i), weight: pick(r, [79.4, 72.5, null, undefined, 80]) }));
    const { els, get } = makeEls();
    const L = loadLive(['daysBetween', 'addDaysStr', 'fmtHuman', 'phaseForDate', 'renderDashboard'], { activeProfile: p, todayStr: () => today, escHtml: (s) => String(s), workoutOverrides: {}, document: { getElementById: get, createElement: () => el() },
      renderTodayTargets: async () => {}, listDaily: async () => daily, weekDatesMonFirst: () => ({}), effectiveDayFor: () => 'Monday', scheduleEntryFor: () => ({ main: '', purpose: '', cardio: '', status: '' }), isRestOverride: () => false,
      dayNameFor: () => 'Monday', renderFitnessCommand: async () => {}, renderEnergyRing: async () => {}, renderCoupleStreak() {}, openWorkoutPreview() {}, openSwapWorkout() {} });
    await L.renderDashboard();
    const t = D.dashboardTiles(p, today, daily);
    same(els['stat-progday'].innerHTML, t.progday.elapsed + '<small>/ ' + t.progday.total + '</small>');
    same(els['stat-progday-foot'].innerHTML.startsWith(t.phaseText), true, t.phaseText); same(els['stat-progday-foot'].innerHTML.includes('edit-start-btn'), t.canEditStart);
    same([els['stat-togo-label'].textContent, els['stat-togo-foot'].textContent], [t.togoLabel, t.togoFoot]);
    same([els['stat-weight'].innerHTML, els['stat-weight-foot'].textContent, els['stat-togo'].innerHTML], [t.weight.value + '<small>kg</small>', t.weight.foot, t.togo + '<small>kg</small>']);
  }
});

function progressData(r) {
  const daily = Array.from({ length: Math.floor(r() * 25) }, (_, i) => ({ date: addDays('2026-03-01', i * 3 + Math.floor(r() * 3)), weight: pick(r, [80.2, 79.5, null, 0, 78]), adherence: 50 }));
  const lifts = Array.from({ length: Math.floor(r() * 12) }, (_, i) => ({ date: addDays('2026-03-02', i * 5), exercises: Array.from({ length: Math.floor(r() * 4) }, () => ({ name: 'Squat', sets: Array.from({ length: Math.floor(r() * 5) }, () => ({ weight: 60, reps: 5 })) })) }));
  const cardio = Array.from({ length: Math.floor(r() * 14) }, (_, i) => ({ date: addDays('2026-03-01', i * 4 + (r() < .5 ? 1 : 0)), entries: Array.from({ length: 1 + Math.floor(r() * 3) }, () => ({ machine: pick(r, MACHINES), duration: pick(r, [0, 12.5, 30, 45, undefined]), speed: pick(r, [3, 5.5, 7]), incline: pick(r, [0, 3]) })) }));
  return { daily, lifts, cardio };
}
test('golden progress numbers: totals, weight trend, cardio totals, weekly charts (TRN-162/168/169)', opt, async () => {
  const r = rng(123);
  for (let seed = 1; seed <= 60; seed++) for (const sw of [undefined, 70, 85]) {
    const { daily, lifts, cardio } = progressData(r), { els, get } = makeEls(), charts = {};
    class Chart { constructor(c, cfg) { charts[c.id] = cfg; } destroy() {} static get defaults() { return { font: {} }; } }
    const L = loadLive(['pad2', 'fmtDate', 'exKey', 'estimateCardioKcal', 'estimateCardioSteps', 'estimateCardioKcalForSegments', 'estimateCardioStepsForSegments', 'segmentsForEntry', 'cardioKcalForEntry', 'destroyChart', 'renderStrengthChart', 'renderAnalytics'],
      { activeProfile: { program: sw === undefined ? undefined : { startWeight: sw }, periodWorkouts: null }, DAY_NAMES: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], charts: {}, Chart, escHtml: (s) => String(s), customExercisesCache: {}, customExercisesFor: () => [], mergedWorkouts: () => ({}),
        getComputedStyle: () => ({ getPropertyValue: () => '#abc' }), document: { body: {}, getElementById: (id) => { const e = get(id); e.id = id; return e; } }, listDaily: async () => daily.slice().reverse(), listLift: async () => lifts, listCardio: async () => cardio, loadNutritionAnalytics: async () => {} });
    await L.renderAnalytics();
    const t = A.progressTotals(daily, lifts), ct = A.cardioTotals(cardio, sw), wk = A.cardioWeekly(cardio, sw);
    same([+els['an-days'].textContent, +els['an-workouts'].textContent, +els['an-sets'].textContent], [t.days, t.workouts, t.sets]);
    same(charts['chart-weight'].data.datasets[0].data, A.weightTrend(daily));
    same([+els['an-cardio-sessions'].textContent, +els['an-cardio-minutes'].textContent, +els['an-cardio-kcal'].textContent, els['an-cardio-top'].textContent], [ct.sessions, ct.minutes, ct.activeKcal, ct.topMachine]);
    same(charts['chart-cardio-minutes'].data.labels, wk.labels); same(charts['chart-cardio-minutes'].data.datasets[0].data, wk.minutes); same(charts['chart-cardio-kcal'].data.datasets[0].data, wk.kcal);
  }
  console.log('golden dashboard comparisons:', n);
});
