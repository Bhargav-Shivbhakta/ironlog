// Golden: muscle groups, 7-day volume, recovery overlap, back-to-back, split, weekly tonnage, exercise order equal the live code,
// on many made-up histories and "today" dates, in three device time zones.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadLive, haveLive } from './live.js';
import * as M from '../muscles.js';
import { makeHistory, NAME_LIST, rng, keyOf } from './fixtures.js';

const opt = { skip: !haveLive };
let n = 0; const same = (a, b, m) => { n++; assert.deepEqual(JSON.parse(JSON.stringify(a ?? null)), JSON.parse(JSON.stringify(b ?? null)), m); };
const UNITS = (id) => (id.charCodeAt(0) % 2 ? 'kg' : 'lb');   // a made-up per-exercise unit rule, same for both sides
const custom = { 'cust-1': { muscleGroup: 'legs' }, 'cust-2': { muscleGroup: 'arms' }, 'cust-3': { muscleGroup: 'weird' } };

function live(today, cap = {}) {
  const el = () => ({ style: {}, set innerHTML(v) { cap.html = (cap.html || '') + '|' + v; }, get innerHTML() { return cap.html; }, textContent: '' });
  const els = {};
  const ctx = loadLive(['DAY_NAMES', 'pad2', 'fmtDate', 'addDaysStr', 'MUSCLE_RULES', 'MUSCLE_FALLBACK', 'MUSCLE_ORDER', 'exKey', 'muscleGroupFor', 'toKg', 'setVolumeKg', 'groupsTrainedOn', 'joinNice', 'fmtShort', 'computeMuscleVolume', 'renderMuscleRecovery', 'renderRecoveryNotice', 'renderTonnageTrend', 'renderTrainingSplit', 'exercisePriority', 'scienceOrderedExercises'], {
    todayStr: () => today, unitForExercise: UNITS, escHtml: (s) => s, muscleGroupMemo: {}, customExerciseById: (id) => custom[id] || null,
    destroyChart() {}, charts: {},
    document: { getElementById: (id) => (els[id] = els[id] || { id, style: {}, html: '', set innerHTML(v) { this.html = v; }, get innerHTML() { return this.html; } }) },
    getComputedStyle: () => ({ getPropertyValue: () => '#123456' }),
    Chart: class { constructor(c, cfg) { cap.cfg = cfg; } },
  });
  cap.els = els; return ctx;
}
const opts = { lookupCustom: (id) => custom[id] || null };

for (const tz of ['UTC', 'America/New_York', 'Pacific/Auckland']) {
  test(`golden muscles: group, volume, overlap, back-to-back, split, tonnage (zone ${tz})`, opt, () => {
    process.env.TZ = tz;
    const r = rng(11);
    for (let seed = 1; seed <= 40; seed++) {
      const lifts = makeHistory(seed, { sessions: 15 + (seed % 4) * 15, endDate: '2026-09-30', allowSameDay: seed % 2 === 0 });
      const today = keyOf(Date.parse('2026-09-30T00:00:00Z') - Math.floor(r() * 6) * 86400000);
      const cap = {}, L = live(today, cap);
      // group names, including custom fallbacks
      for (const nm of NAME_LIST.concat(['', 'Mystery move', 'Ab wheel'])) for (const ex of [{ id: 'x', name: nm }, { id: 'cust-1', name: nm }, { id: 'cust-2', name: nm }, { id: 'cust-3', name: nm }, { id: 'y', name: nm, muscleGroup: 'chest' }]) same(M.muscleGroupFor(ex, opts), L.muscleGroupFor(ex), `${nm} ${ex.id}`);
      // 7-day volume
      const lv = L.computeMuscleVolume(lifts), mv = M.muscleVolume(lifts, today, UNITS, opts);
      same(mv.vol, lv.vol, 'vol ' + seed);
      const lvDays = {}; for (const g of Object.keys(lv.days)) lvDays[g] = [...lv.days[g]];
      for (const g of Object.keys(lvDays)) assert.deepEqual(mv.days[g].slice().sort(), lvDays[g].slice().sort());
      same(Object.keys(mv.days).sort(), Object.keys(lvDays).sort());
      // back-to-back flags: compare the group lists in order as the live code prints them
      cap.html = ''; L.renderMuscleRecovery(lifts, lv);
      const flags = cap.els['muscle-flags'].html;
      const mine = M.backToBack(lifts, today, opts).reverse().map((f) => (f.to === today ? `You hit <b>${join(f.groups)}</b> yesterday too.` : `${join(f.groups)} back-to-back`));
      for (const m of mine) assert.ok(flags.includes(m), `flag ${m} in ${flags}`);
      assert.equal((flags.match(/recovery-note|meta-chip info/g) || []).length, mine.length, 'flag count');
      // recovery notice for a planned list
      const planned = NAME_LIST.slice(seed % 5, (seed % 5) + 5).map((nm, i) => ({ id: 'p' + i, name: nm }));
      L.renderRecoveryNotice(today, planned, lifts);
      const html = cap.els['recovery-notice'].html, ov = M.recoveryOverlap(today, planned, lifts, opts);
      same(ov.length ? join(ov) : '', (html.match(/<b>(.*?)<\/b>/) || [, ''])[1], 'overlap');
      // tonnage: live reads the chart dataset
      L.renderTonnageTrend(lifts);
      const wt = M.weeklyTonnage(lifts, UNITS);
      if (wt.length) { same(cap.cfg.data.labels, wt.map((x) => x.week)); same(cap.cfg.data.datasets[0].data, wt.map((x) => x.kg)); }
      // split
      L.renderTrainingSplit(lifts);
      const sp = M.trainingSplit(lifts, today, opts);
      if (sp.length) { same(cap.cfg.data.labels, sp.map((x) => x.group)); same(cap.cfg.data.datasets[0].data, sp.map((x) => x.sets)); }
      else assert.equal(cap.els['chart-split'].style.display, 'none');
      // order
      const exs = NAME_LIST.map((nm, i) => ({ name: nm, equip: i % 3 ? 'barbell' : '', movementType: [undefined, 'compound', 'isolation'][i % 3] }));
      same(M.scienceOrdered(exs), L.scienceOrderedExercises(exs));
      for (const e of exs) same(M.exercisePriority(e), L.exercisePriority(e));
    }
    console.log('golden muscles comparisons so far:', n);
  });
}
const join = (arr) => (arr.length <= 1 ? (arr[0] || '') : arr.slice(0, -1).join(', ') + ' and ' + arr[arr.length - 1]);
test('golden muscles: more than 8 groups fold into Other like the live split chart', opt, () => {
  // 9 distinct groups present: Chest Back Shoulders Biceps Triceps Arms Legs Core Full body via custom fallbacks
  const mk = (name, extra = {}) => ({ id: name, name, muscleGroup: extra.g, sets: Array.from({ length: extra.n || 2 }, () => ({ weight: 10, reps: 5 })) });
  const lifts = [{ date: '2026-09-29', exercises: [mk('Bench Press', { n: 9 }), mk('Cable Row', { n: 8 }), mk('Lateral Raise', { n: 7 }), mk('Biceps Curl', { n: 6 }), mk('Triceps Pushdown', { n: 5 }), mk('Arm thing', { g: 'arms', n: 4 }), mk('Leg Press', { n: 3 }), mk('Plank', { n: 2 }), mk('Burpee', { g: 'fullbody', n: 1 })] }];
  const cap = {}, L = live('2026-09-30', cap); L.renderTrainingSplit(lifts);
  const sp = M.trainingSplit(lifts, '2026-09-30', opts);
  same(sp.map((x) => x.group), cap.cfg.data.labels); same(sp.map((x) => x.sets), cap.cfg.data.datasets[0].data);
  assert.ok(sp.some((x) => x.group === 'Other'));
});
