// Golden: readiness, adherence, kcal, rest suggestion, plates, streak, check-in record, and the "Next time" tip equal the live code.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { loadLive, haveLive, extract } from './live.js';
import { readinessFor, adherence, estimateLiftKcal, buildCheckin } from '../checkin.js';
import { suggestedRestFor, fmtSec } from '../rest.js';
import { platesPerSide } from '../plates.js';
import { workoutStreak } from '../streak.js';
import { nextTimeTip } from '../progression.js';
import { addDays } from '../../time/civil.js';
import { rng } from './fixtures.js';

const opt = { skip: !haveLive };
let n = 0; const same = (a, b, m) => { n++; assert.deepEqual(JSON.parse(JSON.stringify(a ?? null)), JSON.parse(JSON.stringify(b ?? null)), m); };

test('golden readiness: 4 inputs, every combination incl. missing values', opt, () => {
  const L = loadLive(['readinessFor']); same(readinessFor(null), L.readinessFor(null));
  const sleeps = [null, 3, 5.9, 6, 6.5, 7, 9], energy = [null, 1, 4, 5, 6, 7, 10], knee = [null, 0, 3, 4, 6, 7, 10], hunger = [null, 0, 8, 9, 10];
  for (const sleep of sleeps) for (const e of energy) for (const k of knee) for (const h of hunger) {
    const log = { sleep, energy: e, knee: k, hunger: h }; same(readinessFor(log), L.readinessFor(log), JSON.stringify(log));
  }
  same(readinessFor({}), L.readinessFor({}));
  console.log('readiness cases', n);
});
test('golden adherence, kcal, check-in record', opt, () => {
  const profiles = [{ habits: [{ key: 'workout' }, { key: 'cardio' }, { key: 'sleep' }, { key: 'steps' }], waterTarget: 3 }, { habits: [], waterTarget: 2 }, { habits: [{ key: 'a' }], waterTarget: 2.5 }];
  const r = rng(3);
  for (const prof of profiles) {
    const L = loadLive(['DAY_NAMES', 'dayNameFor', 'calcAdherence', 'estimateLiftKcal'], { activeProfile: prof });
    for (let i = 0; i < 400; i++) {
      const date = addDays('2026-01-01', Math.floor(r() * 700)), habits = {}; for (const h of prof.habits) habits[h.key] = r() > .5;
      const water = [undefined, 0, 1, 2, 2.5, 3, 4, null][Math.floor(r() * 8)];
      same(adherence(date, habits, water, prof), L.calcAdherence(date, habits, water), date);
      const d = [0, null, 600, 3600, 5400][Math.floor(r() * 5)], w = [0, null, 55, 80.5][Math.floor(r() * 4)];
      same(estimateLiftKcal(d, w), L.estimateLiftKcal(d, w));
    }
  }
  // the record the live Save Day builds: replay its field parsing on strings
  const prof = profiles[0], L = loadLive(['DAY_NAMES', 'dayNameFor', 'calcAdherence'], { activeProfile: prof });
  const form = { weight: '80.5', sleep: '', knee: '2', energy: 'abc', hunger: '0', waist: '', steps: '8000.7', period: 'no', water: '1.5', notes: 'ok', habits: { workout: true } };
  const date = '2026-03-04', habits = form.habits, water = parseFloat(form.water) || 0;
  const liveObj = { date, day: L.dayNameFor(date), weight: parseFloat(form.weight) || null, sleep: parseFloat(form.sleep) || null, knee: parseFloat(form.knee) || null, energy: parseFloat(form.energy) || null, hunger: parseFloat(form.hunger) || null, waist: parseFloat(form.waist) || null, steps: parseInt(form.steps) || null, period: form.period, water, notes: form.notes || '', habits, adherence: L.calcAdherence(date, habits, water) };
  same(buildCheckin(date, form, prof), liveObj);
  // the live parse source line still reads the same way (guards against the live form changing under this port)
  const src = fs.readFileSync(new URL('../../../gym/index.html', import.meta.url), 'utf8');
  assert.ok(src.includes("weight: parseFloat(document.getElementById('f-weight').value) || null"));
});
test('golden rest suggestion, fmtSec, plates', opt, () => {
  const L = loadLive(['suggestedRestFor', 'fmtSec', 'PLATE_SETS', 'normUnit', 'platesPerSide']);
  for (const base of [0, 30, 45, 60, 75, 90, 120, 180, 240]) for (const eff of [null, 0, 1, 3, 4, 5, 6, 7, 8, 9, 10, 11]) same(suggestedRestFor(base, eff), L.suggestedRestFor(base, eff), `${base} ${eff}`);
  for (const s of [-1, 0, 1, 59, 60, 61, 125.6, 3599, null, undefined]) same(fmtSec(s), L.fmtSec(s));
  for (const unit of ['kg', 'lb', 'xx', undefined]) for (let t = -5; t <= 400; t += 0.5) same(platesPerSide(t, unit), L.platesPerSide(t, unit), `${t} ${unit}`);
  for (const t of [null, undefined, NaN, '60']) same(platesPerSide(t, 'kg'), L.platesPerSide(t, 'kg'));
});
for (const tz of ['UTC', 'Asia/Kolkata', 'America/Los_Angeles']) {
  test(`golden streak: workoutStreak equals the live workoutStreakFor (zone ${tz})`, opt, () => {
    process.env.TZ = tz;
    const L = loadLive(['DAY_NAMES', 'pad2', 'fmtDate', 'workoutStreakFor']), r = rng(21);
    const sched = (mask) => { const o = {}; ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'].forEach((d, i) => { o[d] = { status: mask[i] === '1' ? 'Train' : mask[i] === '0' ? 'Rest' : 'Recovery' }; }); return o; };
    for (let i = 0; i < 300; i++) {
      const today = addDays('2026-03-01', Math.floor(r() * 400)), trained = new Set();
      const dens = r(); for (let d = 0; d < 120; d++) if (r() < dens) trained.add(addDays(today, -d));
      const prof = { program: { startDate: addDays(today, -Math.floor(r() * 150)) }, weekSchedule: r() < .2 ? undefined : sched(['1', '0', '1', 'r', '1', '0', 'r'].map((c) => (r() < .3 ? '1' : c)).join('')) };
      same(workoutStreak(prof, trained, today), L.workoutStreakFor(prof, trained, today), `${i} ${today}`);
    }
  });
}
test('golden next-time tip equals the live finish-sheet suggestion (gym-v2.js collect)', opt, () => {
  // run the live collect() against a tiny fake page: cards with name, meta (rep range), unit and set rows
  const v2 = new URL('../../../gym/gym-v2.js', import.meta.url);
  if (!fs.existsSync(v2)) return;
  const r = rng(17); let cards = [];
  const mkRow = (w, reps, pr) => ({ querySelector: (s) => (s === '.inp-weight' ? { value: String(w) } : s === '.inp-reps' ? { value: String(reps) } : s === '.pr-cell' ? { textContent: pr ? 'PR' : '' } : null) });
  const $$ = (sel, root) => (sel === '#exercise-list .ex-card' ? cards : root.rows);
  const L = loadLive(['num', 'collect'], { $$, $: () => null }, v2);
  for (let i = 0; i < 1500; i++) {
    const unit = r() < .5 ? 'kg' : 'lb', lo = 5 + Math.floor(r() * 5), hi = lo + 2 + Math.floor(r() * 4), top = 20 + Math.floor(r() * 40) * 2.5, rows = [];
    for (let s = 0; s < 1 + Math.floor(r() * 5); s++) rows.push([r() < .7 ? top : top - 5 * (1 + Math.floor(r() * 2)), r() < .5 ? hi : lo + Math.floor(r() * (hi - lo + 2))]);
    cards = [{ dataset: { unit }, rows: rows.map(([w, x]) => mkRow(w, x)), querySelector: (s) => (s === '.ex-name' ? { textContent: 'Squat' } : s === '.ex-meta' ? { textContent: `${lo}–${hi} reps` } : null) }];
    const out = L.collect();
    assert.equal(out.ex.length, 1);
    const mine = nextTimeTip(rows, hi, unit);
    same(mine.tip, out.ex[0].tip); same(mine.hitTop, out.ex[0].up);
  }
});
test('golden misc total', opt, () => console.log('golden misc comparisons total:', n));
