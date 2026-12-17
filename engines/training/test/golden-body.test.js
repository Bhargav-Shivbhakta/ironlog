// Golden: cardio estimates, steps breakdown, energy ring, medals, heatmap and session chart equal the live code on made-up inputs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadLive, haveLive } from './live.js';
import * as C from '../cardio.js';
import * as E from '../energy.js';
import * as M from '../medals.js';
import { makeHistory, rng, keyOf, NAME_LIST } from './fixtures.js';

const opt = { skip: !haveLive };
let n = 0; const same = (a, b, m) => { n++; assert.deepEqual(JSON.parse(JSON.stringify(a ?? null)), JSON.parse(JSON.stringify(b ?? null)), m); };
const NOW = Date.parse('2026-06-15T12:00:00');
class FixedDate extends Date { constructor(...a) { if (a.length) super(...a); else super(NOW); } static now() { return NOW; } }
const MACHINES = ['Treadmill walk', 'Treadmill run', 'Outdoor run', 'Stationary cycle', 'Elliptical', 'Stairmaster', 'Rowing machine', 'Jump rope', 'Swimming', 'Sports', 'Yoga', '', null, 'TREADMILL'];

test('golden cardio: kcal and steps per machine, speed, incline, split sessions, watch numbers', opt, () => {
  const r = rng(31);
  for (const sw of [undefined, 0, 65, 80, 95.5]) {
    const L = loadLive(['estimateCardioKcal', 'estimateCardioSteps', 'estimateCardioKcalForSegments', 'estimateCardioStepsForSegments', 'segmentsForEntry', 'cardioKcalForEntry'], { activeProfile: { program: sw === undefined ? undefined : { startWeight: sw } } });
    for (let i = 0; i < 600; i++) {
      const m = MACHINES[Math.floor(r() * MACHINES.length)], d = [0, null, 5, 20, 45.5, 90][Math.floor(r() * 6)], sp = [undefined, null, 0, 3.5, 4, 5.4, 5.5, 6.9, 7, 9][Math.floor(r() * 10)], inc = [undefined, 0, 1, 5, 12.5][Math.floor(r() * 5)];
      same(C.estimateCardioKcal(m, d, sp, inc, sw), L.estimateCardioKcal(m, d, sp, inc), `${m} ${d} ${sp} ${inc} ${sw}`);
      same(C.estimateCardioSteps(m, d, sp), L.estimateCardioSteps(m, d, sp));
      const segs = r() < .3 ? undefined : r() < .1 ? [] : Array.from({ length: 1 + Math.floor(r() * 3) }, () => ({ machine: MACHINES[Math.floor(r() * MACHINES.length)], duration: [0, 10, 25][Math.floor(r() * 3)], speed: [3, 5, 8][Math.floor(r() * 3)], incline: [0, 4][Math.floor(r() * 2)] }));
      same(C.kcalForSegments(segs, sw), L.estimateCardioKcalForSegments(segs)); same(C.stepsForSegments(segs), L.estimateCardioStepsForSegments(segs));
      const e = { machine: m, duration: d, speed: sp, incline: inc, segments: segs, activeCal: [undefined, null, 0, 150][Math.floor(r() * 4)], totalCal: [undefined, null, 0, 210][Math.floor(r() * 4)] };
      same(C.segmentsForEntry(e), L.segmentsForEntry(e)); same(C.kcalForEntry(e, sw), L.cardioKcalForEntry(e), JSON.stringify(e));
    }
  }
});
test('golden steps breakdown: every text and total, for sessions with and without watch numbers', opt, () => {
  const r = rng(32);
  for (const sw of [undefined, 70, 88]) for (let i = 0; i < 300; i++) {
    const entries = Array.from({ length: Math.floor(r() * 3) }, () => ({ machine: MACHINES[Math.floor(r() * 4)], duration: [10, 30, 50][Math.floor(r() * 3)], speed: [3, 4.5, 6][Math.floor(r() * 3)], activeCal: r() < .3 ? 120 : undefined }));
    const total = ['', '0', '4000', '12000', 'abc'][Math.floor(r() * 5)], els = {};
    const get = (id) => (els[id] = els[id] || { id, value: id === 'f-steps' ? total : '', style: {}, textContent: '' });
    const L = loadLive(['renderStepsBreakdown', 'segmentsForEntry', 'estimateCardioKcal', 'estimateCardioSteps', 'estimateCardioKcalForSegments', 'estimateCardioStepsForSegments'], { activeProfile: { program: { startWeight: sw } }, document: { getElementById: get } });
    L.renderStepsBreakdown('2026-01-01', entries);
    const mine = C.stepsBreakdown(total, entries, sw);
    same(mine.text, els['steps-breakdown'].textContent); same(mine.showTotal ? mine.totalText : null, mine.showTotal ? els['active-cal-vals'].textContent : null);
    same(els['active-cal-total'].style.display, mine.showTotal ? 'flex' : 'none');
  }
});
test('golden cardio entry: the saved shape equals the live save-cardio form handler', opt, () => {
  // the live handler is an inline click listener; compare against its source line by line through a fake page
  const L = loadLive(['collectCardioSegmentRows'], { document: { querySelectorAll: () => rows.map((v) => ({ querySelector: (s) => ({ value: v[s.split('-').pop()] ?? '' }) })) } });
  var rows = [];
  const r = rng(33);
  for (let i = 0; i < 200; i++) {
    rows = Array.from({ length: 1 + Math.floor(r() * 3) }, () => ({ machine: MACHINES[Math.floor(r() * 5)] || 'x', duration: ['', '0', '20', '35.5'][Math.floor(r() * 4)], speed: ['', '3.5', '6'][Math.floor(r() * 3)], incline: ['', '2'][Math.floor(r() * 2)] }));
    const segs = L.collectCardioSegmentRows();
    const mine = C.buildCardioEntry({ segments: rows, distance: '2.5', elevation: '', activeCal: '120', totalCal: 'x', avgHr: '140', avgPace: ' 9:30 ', effort: '6', notes: ' ok ' });
    if (!segs.length) { assert.equal(mine, null); continue; }
    assert.deepEqual(mine.segments ?? null, segs.length > 1 ? JSON.parse(JSON.stringify(segs)) : null);
    same([mine.machine, mine.duration, mine.speed, mine.incline], [segs[0].machine, segs.reduce((s, g) => s + g.duration, 0), segs.length === 1 ? segs[0].speed : null, segs.length === 1 ? segs[0].incline : null]);
    same([mine.distance, mine.elevation, mine.activeCal, mine.totalCal, mine.avgHr, mine.avgPace, mine.effort, mine.notes], [2.5, null, 120, null, 140, '9:30', '6', 'ok']);
  }
});
test('golden energy ring: age, BMR, burned, percent, net, copy, empty state', opt, async () => {
  const r = rng(41), cap = {};
  for (let i = 0; i < 400; i++) {
    const stats = { heightCm: [null, 160, 178][Math.floor(r() * 3)], birthdate: [null, '1990-06-15', '1990-06-16', '2001-12-31', '2026-06-15', 'x'][Math.floor(r() * 6)], sex: [null, 'male', 'female'][Math.floor(r() * 3)], activityLevel: ['desk', 'onfeet', 'active', undefined, 'zzz'][Math.floor(r() * 5)] };
    const todayLog = r() < .3 ? null : { weight: [null, 61.5, 82][Math.floor(r() * 3)], steps: [undefined, 9000][Math.floor(r() * 2)] }, latest = [null, 70][Math.floor(r() * 2)], sw = [undefined, 75][Math.floor(r() * 2)];
    const cardioToday = Array.from({ length: Math.floor(r() * 3) }, () => ({ machine: 'Treadmill walk', duration: 30, speed: 4.5, activeCal: r() < .3 ? 140 : undefined }));
    const liftSec = [0, 2700][Math.floor(r() * 2)], intake = [0, 1800.4, 2600][Math.floor(r() * 3)], els = {};
    const get = (id) => (els[id] = els[id] || { style: {}, attrs: {}, setAttribute(k, v) { this.attrs[k] = v; }, textContent: '', innerHTML: '' });
    const L = loadLive(['ageFromBirthdate', 'bmrFor', 'ACTIVITY_MULTIPLIERS', 'ACTIVITY_LABELS', 'estimateLiftKcal', 'estimateCardioKcal', 'estimateCardioKcalForSegments', 'segmentsForEntry', 'cardioKcalForEntry', 'renderEnergyRing'], {
      Date: FixedDate, activeProfile: { id: 'p', program: { startWeight: sw } }, todayStr: () => '2026-06-15', document: { getElementById: get },
      getBodyStats: async () => stats, getCardio: async () => cardioToday, listLift: async () => [{ date: '2026-06-15', sessionDurationSec: liftSec }, { date: '2026-06-14', sessionDurationSec: 9999 }],
      loadLiveDietData: async () => {}, dietStateLive: { diary: [{ profileId: 'p', date: '2026-06-15', k: intake }] }, dietDayTotals: (d) => ({ calories: d.reduce((s, x) => s + x.k, 0) }),
    });
    await L.renderEnergyRing([], todayLog, latest);
    const wk = E.energyWeight(todayLog, latest, sw), mine = E.energyRing({ stats, weightKg: wk, today: '2026-06-15', cardioEntries: cardioToday, liftSec, intake, steps: todayLog && todayLog.steps, startWeight: sw });
    same(E.ageFromBirthdate(stats.birthdate, '2026-06-15'), L.ageFromBirthdate(stats.birthdate));
    same(E.bmrFor(stats, wk, '2026-06-15'), L.bmrFor(stats, wk));
    same(String(mine.num), String(els['energy-num'].textContent)); same(mine.label, els['energy-label'].textContent);
    if (mine.empty) { same(mine.copy.replace(/<\/?b>/g, ''), els['energy-copy'].innerHTML.replace(/<\/?b>/g, '').replace(/\\'/g, "'")); same(mine.offset, els['energy-arc'].attrs['stroke-dashoffset']); continue; }
    same(mine.offset, els['energy-arc'].attrs['stroke-dashoffset']); same(mine.copy, els['energy-copy'].textContent);
    same(els['energy-stats'].innerHTML, `<div class="energy-stat"><b>${mine.intake}</b><span>Eaten</span></div><div class="energy-stat"><b>${mine.net > 0 ? '+' : ''}${mine.net}</b><span>${mine.netLabel}</span></div><div class="energy-stat"><b>${mine.steps}</b><span>Steps</span></div><div class="energy-stat"><b>${mine.exerciseActive}</b><span>Workout kcal</span></div>`);
  }
});

function liveMedals(opts, store = {}) {
  return loadLive(['normUnit', 'exKey', 'MEDAL_TIERS', 'MEDAL_TIER_LABEL', 'MEDAL_SEEN_KEY', 'tierIndexFor', 'firstDatesForSteps', 'exercisePriority', 'DAY_NAMES', 'pad2', 'fmtDate', 'addDaysStr', 'computeMedals', 'renderMedalShelf'], {
    unitForExercise: opts.unitFor, activeProfile: { program: { startWeight: opts.startWeight } }, escHtml: (s) => String(s),
    localStorage: { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = v; } },
    document: { getElementById: (id) => (store.els = store.els || {})[id] || ((store.els[id]) = { id, textContent: '', innerHTML: '' }) },
  });
}
const mkDaily = (r, today, nDays) => { const out = []; for (let d = 0; d < nDays; d++) if (r() < .6) out.push({ date: keyOf(Date.parse(today + 'T00:00:00Z') - d * 86400000), weight: r() < .5 ? 80 - Math.floor(r() * 25) / 2 : null }); return out; };
const mkCardio = (r, today, k) => Array.from({ length: k }, (_, i) => ({ date: keyOf(Date.parse(today + 'T00:00:00Z') - Math.floor(r() * 200) * 86400000), entries: Array.from({ length: 1 + Math.floor(r() * 2) }, () => ({ duration: [0, 20, 45][Math.floor(r() * 3)] })) }));
for (const tz of ['UTC', 'America/Chicago']) test(`golden medals + shelf text + heatmap + session chart (zone ${tz})`, opt, () => {
  process.env.TZ = tz;
  const r = rng(51);
  for (let seed = 1; seed <= 40; seed++) {
    const lifts = makeHistory(seed, { sessions: 5 + seed * 4, endDate: '2026-06-15', allowSameDay: seed % 3 === 0 }).map((w) => ({ ...w, exercises: w.exercises.map((e) => ({ ...e, sets: e.sets.map((s) => ({ ...s, weight: s.weight == null ? s.weight : s.weight + 40 })) })) }));
    for (const w of lifts) if (r() < .6) w.sessionDurationSec = [1800, 3600, 5400, 7 * 3600, 0][Math.floor(r() * 5)];
    const daily = mkDaily(r, '2026-06-15', 10 + seed * 4), cardio = mkCardio(r, '2026-06-15', seed), unitFor = (id) => (id.length % 2 ? 'kg' : 'lb'), startWeight = [undefined, 0, 85][seed % 3];
    const store = {}, L = liveMedals({ unitFor, startWeight: undefined }, store)   // live "Weight down" medal switched off (dropped by the CEO);
    if (seed % 2) store[L.MEDAL_SEEN_KEY] = JSON.stringify({ workouts: 'bronze', sets: 'gold', streak: 'bronze' });
    const lm = L.computeMedals(daily, lifts, cardio), mm = M.computeMedals(daily, lifts, cardio, { unitFor });
    // the live "Weight down" medal is dropped (CEO): compare against the live list without it
    lm.cats = lm.cats.filter((c) => c.key !== 'weightDown'); assert.ok(!mm.cats.some((c) => c.key === 'weightDown'));
    same(mm.cats.map(({ fmtKey, ...c }) => c), lm.cats.map(({ fmt, icon, ...c }) => c), 'cats ' + seed);
    same(mm.perEx, lm.perEx);
    for (let i = 0; i < mm.cats.length; i++) for (const v of [0, 7, 12.5, 1234.5, 80]) same(M.fmtValue(mm.cats[i], v), lm.cats[i].fmt(v));
    // shelf text, new-tier flag, and what gets remembered
    const before = JSON.parse(store[L.MEDAL_SEEN_KEY] || '{}'); L.renderMedalShelf(daily, lifts, cardio);
    const shelf = M.medalShelf(mm, before), html = store.els['trophy-shelf'].innerHTML;
    same(shelf.countText, store.els['trophy-count'].textContent); same(shelf.seenNow, JSON.parse(store[L.MEDAL_SEEN_KEY]));
    const blocks = html.split('<div class="medal ').slice(1);
    same(blocks.length, shelf.items.length);
    shelf.items.forEach((it, i) => { const b = blocks[i]; same([/m-tier">([^<]*)</.exec(b)[1], /m-stat">([^<]*)</.exec(b)[1], /width:(\d+)%/.exec(b)[1] * 1, b.includes('new-tier')], [it.tierLabel, it.statLine, it.pct, it.isNew], `shelf ${seed} ${it.key}`); });
    // heatmap
    for (const today of ['2026-06-15', '2026-06-14']) {
      const L2 = loadLive(['DAY_NAMES', 'pad2', 'fmtDate', 'fmtHuman', 'renderConsistencyHeatmap'], { todayStr: () => today, escHtml: (s) => s, getComputedStyle: () => ({ getPropertyValue: () => '#abcdef' }), document: { getElementById: (id) => (store.els[id] = store.els[id] || { textContent: '', innerHTML: '' }), body: {} } });
      L2.renderConsistencyHeatmap(daily, lifts, cardio);
      const h = M.heatmap(daily, lifts, cardio, today), cells = store.els['consistency-heatmap'].innerHTML.split('<div class="heatmap-cell').slice(1);
      same(cells.map((c) => /opacity:([\d.]+)/.exec(c)[1]), h.cells.map((c) => M.HEAT_OPACITY[c.level]), 'heat ' + seed);
      const st = store.els['heatmap-stats'].innerHTML.match(/metric-value">(\d+)</g).map((x) => +/(\d+)/.exec(x)[1]);
      same(st, [h.activeDays, h.current, h.longest]); same(+/<small>\/ (\d+)/.exec(store.els['heatmap-stats'].innerHTML)[1], h.total);
    }
    // session chart
    const L3 = loadLive(['DAY_NAMES', 'pad2', 'fmtDate', 'renderSessionTrend'], { destroyChart() {}, charts: {}, getComputedStyle: () => ({ getPropertyValue: () => '#123456' }), Chart: class { constructor(c, cfg) { store.cfg = cfg; } },
      document: { getElementById: (id) => (store.els[id] = store.els[id] || { style: {}, textContent: '' }) } });
    L3.renderSessionTrend(lifts); const t = M.sessionTrend(lifts);
    same(t.chip, store.els['session-avg-chip'].textContent);
    if (!t.empty) { same(t.weeks.map((x) => x.week), store.cfg.data.labels); same(t.weeks.map((x) => x.avgMin), store.cfg.data.datasets[0].data); }
  }
  console.log('golden body comparisons so far:', n);
});
