// Golden: last time, PR, prior sets, strength chart data, lastTime text equal the live gym/index.html functions on many made-up histories.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadLive, haveLive } from './live.js';
import * as H from '../history.js';
import { makeHistory, NAME_LIST, rng } from './fixtures.js';

const opt = { skip: !haveLive };
let n = 0; const same = (a, b, m) => { n++; assert.deepEqual(JSON.parse(JSON.stringify(a ?? null)), JSON.parse(JSON.stringify(b ?? null)), m); };

function live(allLiftsHolder = {}) {
  const ctx = loadLive(['exKey', 'effortBucket', 'EFFORT_LEVELS', 'effortLabelFor', 'lastTimeCellText', 'getLastExerciseLog', 'collectPriorSets', 'prFor', 'renderStrengthChart'], {
    destroyChart() {}, charts: {}, document: { getElementById: () => ({}) },
    Chart: class { constructor(c, cfg) { allLiftsHolder.last = cfg; } },
  });
  return ctx;
}
test('golden history: exKey, effort label, lastTimeText', opt, () => {
  const L = live();
  for (const s of ['Bench  Press ', 'bench press', null, undefined, '', 'A\tB']) same(H.exKey(s), L.exKey(s));
  const r = rng(5);
  for (let i = 0; i < 400; i++) {
    const set = {}; if (r() > .2) set.weight = r() > .3 ? Math.round(r() * 200) / 2 : null; if (r() > .2) set.reps = Math.floor(r() * 20); if (r() > .3) set.effort = [1, 3, 4, 5, 6, 7, 8, 9, 10, '', null, 'x', '6'][Math.floor(r() * 13)];
    same(H.lastTimeText(set), L.lastTimeCellText(set), JSON.stringify(set));
  }
  same(H.lastTimeText(null), L.lastTimeCellText(null));
});
test('golden history: lastExerciseLog, priorSets, prFor over 60 histories x many exercises and dates', opt, async () => {
  const L = live(), r = rng(99);
  for (let seed = 1; seed <= 60; seed++) {
    const lifts = makeHistory(seed, { sessions: 10 + (seed % 5) * 12 });
    const sortedLive = lifts.slice().sort((a, b) => (a.date < b.date ? 1 : -1)); // the live listLift order (dates are unique here)
    for (let q = 0; q < 25; q++) {
      const nm = NAME_LIST[Math.floor(r() * NAME_LIST.length)], id = ['mon', 'thu', 'sun'][Math.floor(r() * 3)] + '-' + nm.toLowerCase().replace(/\s+/g, '');
      const before = r() < 0.15 ? '' : `2026-0${7 + Math.floor(r() * 3)}-${String(1 + Math.floor(r() * 28)).padStart(2, '0')}`;
      for (const useName of [nm, null, '  ' + nm.toUpperCase()]) {
        same(H.lastExerciseLog(lifts, id, before, useName), await L.getLastExerciseLog(id, before, sortedLive, useName), `last ${seed} ${id} ${before} ${useName}`);
        if (before) same(H.priorSets(lifts, id, before, useName), L.collectPriorSets(id, before, lifts, useName), `prior ${seed} ${id} ${before}`);
      }
    }
  }
  for (let i = 0; i < 3000; i++) {
    const prior = r() < 0.1 ? [] : Array.from({ length: 1 + Math.floor(r() * 8) }, () => [Math.floor(r() * 60) * 2.5, Math.floor(r() * 15)]);
    const w = r() < .1 ? 0 : Math.floor(r() * 70) * 2.5, rep = r() < .1 ? 0 : Math.floor(r() * 18);
    same(H.prFor(prior, w, rep), L.prFor(prior, w, rep), JSON.stringify([prior, w, rep]));
  }
  same(H.prFor(null, 5, 5), L.prFor(null, 5, 5));
  console.log('golden history comparisons:', n);
});
test('golden history: strengthSeries equals the data the live Strength chart draws', opt, () => {
  const holder = {}, L = live(holder), r = rng(7); let k = 0;
  for (let seed = 100; seed < 140; seed++) {
    const lifts = makeHistory(seed, { sessions: 30 }).filter((w) => w.exercises.every((e) => e.sets.length));
    for (const nm of NAME_LIST) {
      L.renderStrengthChart(nm, lifts, { b: '#000000' });
      same(H.strengthSeries(lifts, nm), holder.last.data.datasets[0].data, `${seed} ${nm}`); k++;
    }
  }
  assert.ok(k > 600);
});
