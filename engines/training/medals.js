// Medal case, consistency heatmap and session-length chart data. Port of gym/index.html: computeMedals, renderMedalShelf (text and flags),
// renderConsistencyHeatmap, renderSessionTrend. Nothing is stored: it is all computed from the logs.
import { addDays, weekday } from '../time/civil.js';
import { exercisePriority } from './muscles.js';
import { countedSets } from './sets.js';

export const MEDAL_TIERS = ['bronze', 'silver', 'gold', 'platinum'];
export const MEDAL_TIER_LABEL = { bronze: 'Bronze', silver: 'Silver', gold: 'Gold', platinum: 'Platinum' };
export const MEDAL_SEEN_KEY = 'ironlog-gym-medals-seen-v1';   // kv key for "last tier shown" (so a new tier can be flagged once)
const FORMATS = { n: (v) => v.toLocaleString(), d: (v) => v + 'd', kg: (v) => v.toFixed(1) + 'kg' };
export const fmtValue = (cat, v) => FORMATS[cat.fmtKey](v);

export const tierIndexFor = (value, steps) => { let idx = -1; steps.forEach((s, i) => { if (value >= s) idx = i; }); return idx; };
export function firstDatesForSteps(points, steps) {
  const out = steps.map(() => null);
  for (const p of points) steps.forEach((s, i) => { if (out[i] == null && p.cum >= s) out[i] = p.date; });
  return out;
}
const asc = (a, b) => (a.date < b.date ? -1 : 1);   // same comparator as the live code (ties keep its behaviour)

// daily: check-ins; lifts: workout records; cardio: [{date, entries}] (day shape). opts: {unitFor(exId), startWeight}
export function computeMedals(daily, lifts, cardio, opts) {
  const unitFor = opts.unitFor || (() => 'kg'), liftsAsc = lifts.filter((w) => (w.exercises || []).some((e) => (e.sets || []).length)).sort(asc);
  const cats = [];
  function addCat(key, name, points, steps, fmtKey = 'n') {
    const cum = points.length ? points[points.length - 1].cum : 0, tierIdx = tierIndexFor(cum, steps), dates = firstDatesForSteps(points, steps);
    const nextIdx = tierIdx + 1, next = nextIdx < steps.length ? steps[nextIdx] : null, floor = tierIdx >= 0 ? steps[tierIdx] : 0;
    cats.push({
      key, name, cum, tierIdx, tier: tierIdx >= 0 ? MEDAL_TIERS[tierIdx] : null, date: tierIdx >= 0 ? dates[tierIdx] : null, next,
      toGo: next != null ? Math.max(0, next - cum) : null, pct: next != null ? Math.max(2, Math.min(100, Math.round(100 * (cum - floor) / (next - floor)))) : 100, fmtKey,
    });
  }
  addCat('workouts', 'Workouts logged', liftsAsc.map((w, i) => ({ date: w.date, cum: i + 1 })), [10, 50, 150, 300]);
  let setsRun = 0;
  addCat('sets', 'Sets logged', liftsAsc.map((w) => { for (const e of w.exercises || []) setsRun += countedSets(e.sets).length; return { date: w.date, cum: setsRun }; }), [250, 1000, 3000, 6000]);
  // strength milestones: each new all-time round weight on a compound lift, once per crossing
  const perEx = {}, msEvents = [];
  for (const w of liftsAsc) for (const e of w.exercises || []) {
    if (exercisePriority({ name: e.name }) !== 0) continue;
    const unit = unitFor(e.id) === 'kg' ? 'kg' : 'lb', step = unit === 'kg' ? 10 : 25, min = unit === 'kg' ? 20 : 50;
    const top = Math.max(0, ...countedSets(e.sets).map((s) => +s.weight || 0)), floor = Math.floor(top / step) * step;
    if (floor < min) continue;
    const prevFloor = perEx[e.id] ? perEx[e.id].th : 0;
    if (!perEx[e.id] || floor > perEx[e.id].th) perEx[e.id] = { th: floor, unit, name: e.name, date: w.date };
    if (floor > prevFloor) msEvents.push({ date: w.date });
  }
  addCat('strength', 'Strength milestones', msEvents.sort(asc).map((ev, i) => ({ date: ev.date, cum: i + 1 })), [1, 3, 6, 10]);
  let cSessions = 0, cMinutes = 0; const cPts = [], mPts = [];
  for (const d of cardio.slice().sort(asc)) for (const e of d.entries) { cSessions++; cMinutes += e.duration || 0; cPts.push({ date: d.date, cum: cSessions }); mPts.push({ date: d.date, cum: cMinutes }); }
  addCat('cardioSessions', 'Cardio sessions', cPts, [5, 20, 50, 100]);
  addCat('cardioMinutes', 'Cardio minutes', mPts, [250, 1000, 2500, 5000]);
  const dates = [...new Set(daily.map((d) => d.date))].sort(); let run = 0, prev = null, best = 0;
  addCat('streak', 'Check-in streak (best)', dates.map((ds) => { run = prev && addDays(prev, 1) === ds ? run + 1 : 1; prev = ds; best = Math.max(best, run); return { date: ds, cum: best }; }), [7, 30, 60, 100], 'd');
  if (opts.startWeight) {
    let bestDown = 0;
    addCat('weightDown', 'Weight down', daily.filter((d) => d.weight).sort(asc).map((d) => { bestDown = Math.max(bestDown, opts.startWeight - d.weight); return { date: d.date, cum: bestDown }; }), [2.5, 5, 10, 20], 'kg');
  }
  return { cats, perEx };
}
// What the shelf shows per medal, and what to remember as "seen". lastSeen: {key: tier} from the device store.
export function medalShelf({ cats, perEx }, lastSeen = {}) {
  const seenNow = { ...lastSeen };
  const strengthDetail = Object.values(perEx).sort((a, b) => (b.date < a.date ? -1 : 1))[0];
  const items = cats.map((c) => {
    seenNow[c.key] = c.tier;
    let statLine;
    if (c.tierIdx >= 0) {
      statLine = fmtValue(c, c.cum) + (c.next != null ? ' · ' + fmtValue(c, c.toGo) + ' to ' + MEDAL_TIER_LABEL[MEDAL_TIERS[c.tierIdx + 1]] : ' · maxed out');
      if (c.key === 'strength' && strengthDetail) statLine += ' · latest ' + strengthDetail.name + ' ' + strengthDetail.th + strengthDetail.unit;
    } else statLine = c.next != null ? fmtValue(c, c.next) + ' for Bronze' : '';
    return { key: c.key, name: c.name, tier: c.tier, tierLabel: c.tier ? MEDAL_TIER_LABEL[c.tier] : 'Not started', statLine, pct: c.pct, isNew: !!(c.tier && lastSeen[c.key] !== c.tier) };
  });
  return { items, seenNow, countText: cats.filter((c) => c.tierIdx >= 0).length + ' of ' + cats.length + ' medaled' };
}

// Heatmap of the last ~13 weeks, weeks starting on Sunday. level 0-3 = how many of check-in / workout / cardio were logged that day.
export const HEAT_OPACITY = ['1', '.22', '.5', '.85'];
export function heatmap(daily, lifts, cardio, today) {
  const start = addDays(addDays(today, -90), -weekday(addDays(today, -90)));
  const dailySet = new Set(daily.map((d) => d.date));
  const liftSet = new Set(lifts.filter((w) => (w.exercises || []).some((e) => (e.sets || []).length)).map((w) => w.date));
  const cardioSet = new Set(cardio.filter((c) => (c.entries || []).length).map((c) => c.date));
  const cells = []; let activeDays = 0, longest = 0, running = 0;
  for (let ds = start; ds <= today; ds = addDays(ds, 1)) {
    const level = (dailySet.has(ds) ? 1 : 0) + (liftSet.has(ds) ? 1 : 0) + (cardioSet.has(ds) ? 1 : 0);
    cells.push({ ds, level });
    if (level) { activeDays++; running++; longest = Math.max(longest, running); } else running = 0;
  }
  let ci = cells.length - 1;
  if (cells[ci] && cells[ci].ds === today && !cells[ci].level) ci--;   // today not logged yet does not break the streak
  let current = 0; while (ci >= 0 && cells[ci].level) { current++; ci--; }
  return { cells, activeDays, current, longest, total: cells.length };
}

// Average session length per week; sessions over 6 h are left-open mistakes and are ignored.
export function sessionTrend(lifts) {
  const pts = lifts.filter((w) => w.sessionDurationSec > 0 && w.sessionDurationSec <= 6 * 3600).sort(asc);
  if (!pts.length) return { empty: true, chip: 'No sessions yet', weeks: [] };
  const avgMin = pts.reduce((s, w) => s + w.sessionDurationSec, 0) / pts.length / 60, map = {};
  for (const w of pts) (map[addDays(w.date, -weekday(w.date))] = map[addDays(w.date, -weekday(w.date))] || []).push(w.sessionDurationSec / 60);
  return { empty: false, chip: 'Avg ' + Math.round(avgMin) + ' min · ' + pts.length + ' session' + (pts.length === 1 ? '' : 's'), weeks: Object.keys(map).sort().map((k) => ({ week: k, avgMin: Math.round(map[k].reduce((s, v) => s + v, 0) / map[k].length) })) };
}
