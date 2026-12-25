// Year in review for Training: one calendar year of saved workouts (and cardio) summed up from history, the way the History page counts (warm-up sets left out,
// weights in each exercise's own unit, volume in kg). Pure: the caller passes the workouts, the cardio rows and the units; nothing is read or written here.
import { countedSets, bestE1rm } from './sets-core.js';

const LB = 2.20462;
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const key = (s) => String(s || '').trim().toLowerCase().replace(/\s+/g, ' ');
// the Monday of a date's week, as a day count (for weeks in a row)
const weekNo = (d) => { const t = Date.parse(d + 'T00:00:00Z') / 864e5; return Math.floor((t + 3) / 7); };

// lifts: workout records [{date, exercises:[{id, name, sets:[{weight, reps, type}]}], sessionDurationSec?}]; cardio: [{date, duration (min)}]; units: {exerciseId: 'kg'|'lb'}
export function yearReview(lifts, { year, cardio = [], units = {} } = {}) {
  const y = String(year), inYear = (d) => String(d || '').slice(0, 4) === y;
  const W = (lifts || []).filter((w) => w && !w.deleted && inYear(w.date) && (w.exercises || []).some((e) => countedSets(e.sets).length));
  const days = [...new Set(W.map((w) => w.date))].sort(), byMonth = Array(12).fill(0), ex = new Map();
  let sets = 0, kg = 0, secs = 0;
  for (const w of W) {
    byMonth[+w.date.slice(5, 7) - 1]++; secs += +w.sessionDurationSec || 0;
    for (const e of w.exercises || []) {
      const c = countedSets(e.sets), u = (e.id && units[e.id]) || 'kg', k = key(e.name) || e.id; if (!c.length) continue;
      sets += c.length; const v = c.reduce((t, s) => t + (+s.weight || 0) * (+s.reps || 0), 0); kg += u === 'lb' ? v / LB : v;
      const x = ex.get(k) || { name: e.name, unit: u, sessions: 0, first: null, best: null, top: 0 }; x.sessions++;
      const b = bestE1rm(c); if (b != null) { if (x.first == null) x.first = b; x.best = Math.max(x.best || 0, b); x.last = b; }
      x.top = Math.max(x.top, ...c.map((s) => +s.weight || 0)); ex.set(k, x);
    }
  }
  // weeks in a row with at least one workout: the longest run in the year
  let run = 0, best = 0, prev = null; for (const n of [...new Set(days.map(weekNo))].sort((a, b) => a - b)) { run = prev != null && n === prev + 1 ? run + 1 : 1; best = Math.max(best, run); prev = n; }
  const top = [...ex.values()].sort((a, b) => b.sessions - a.sessions || a.name.localeCompare(b.name)).slice(0, 3).map((x) => ({ name: x.name, sessions: x.sessions, top: x.top, unit: x.unit }));
  // the biggest gain: the estimated one-rep max, first session of the year against the best since (an exercise done at least twice)
  const gains = [...ex.values()].filter((x) => x.sessions >= 2 && x.first > 0 && x.best > x.first).map((x) => ({ name: x.name, unit: x.unit, from: Math.round(x.first), to: Math.round(x.best), pct: Math.round((x.best / x.first - 1) * 100) })).sort((a, b) => b.pct - a.pct);
  const C = (cardio || []).filter((c) => c && !c.deleted && inYear(c.date)), mi = Math.max(...byMonth);
  return { year: +y, workouts: W.length, days: days.length, sets, kg: Math.round(kg), minutes: Math.round(secs / 60), weeksInRow: best,
    bestMonth: W.length ? { name: MONTHS[byMonth.indexOf(mi)], workouts: mi } : null, months: byMonth, top, gain: gains[0] || null, exercises: ex.size,
    cardio: { sessions: C.length, minutes: Math.round(C.reduce((t, c) => t + (+c.duration || 0), 0)) } };
}
