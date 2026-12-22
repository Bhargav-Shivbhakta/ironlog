// The numbers the Training laptop pages show (design/laptop-pages-b.html, training-progress, -history, -detail, -programme), worked out from the stored records.
// Pure: rows in, plain values out. rows = engine.history.rows('lift'): [{rowId, date, w: workout}], newest first or in any order.
import { addDays, weekStartOf, daysBetween } from '../../engines/time/civil.js';
import { countedSets, bestE1rm } from '../../engines/training/sets-core.js';

const LB = 2.20462;
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], DAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const DAYL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], MONL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const parts = (d) => { const [y, m, n] = d.split('-').map(Number); return { y, m, n, wd: new Date(Date.UTC(y, m - 1, n)).getUTCDay() }; };
export const dayMon = (d) => { const p = parts(d); return p.n + ' ' + MON[p.m - 1]; };                           // 5 Oct
export const wdDayMon = (d) => { const p = parts(d); return DAY[p.wd] + ' ' + p.n + ' ' + MON[p.m - 1]; };        // Fri 18 Dec
export const longDate = (d) => { const p = parts(d); return DAYL[p.wd] + ' ' + p.n + ' ' + MONL[p.m - 1]; };     // Friday 18 December
export const nice = (d, today) => (d === today ? 'Today' : d === addDays(today, -1) ? 'Yesterday' : wdDayMon(d));
const sorted = (rows) => rows.filter((r) => r && r.w && !r.w.deleted).slice().sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
const kgOf = (w, unit) => (unit === 'lb' ? w / LB : w);
export const n2 = (v) => String(Math.round(v * 100) / 100);

// kg lifted per Monday week, the last `weeks` weeks up to today's week (weeks with nothing are 0)
export function weeklyVolume(rows, today, weeks = 12, units = {}) {
  const end = weekStartOf(today), out = Array.from({ length: weeks }, (_, i) => ({ week: addDays(end, -7 * (weeks - 1 - i)), kg: 0 }));
  const at = new Map(out.map((x) => [x.week, x]));
  for (const r of sorted(rows)) { const x = at.get(weekStartOf(r.date)); if (!x) continue;
    for (const e of r.w.exercises || []) for (const s of countedSets(e.sets)) x.kg += kgOf(+s.weight || 0, units[e.id]) * (+s.reps || 0); }
  for (const x of out) x.kg = Math.round(x.kg);
  return out;
}
// the most-logged exercises in the window, each with its estimated best single per session: [{id, name, unit, series, now, change}]
export function liftTrends(rows, today, days = 84, top = 4, units = {}) {
  const from = addDays(today, -days), by = new Map();
  for (const r of sorted(rows)) { if (r.date < from || r.date > today) continue;
    for (const e of r.w.exercises || []) { const v = bestE1rm(e.sets); if (v == null) continue; const k = e.id || e.name; const x = by.get(k) || { id: e.id, name: e.name, unit: units[e.id] || 'kg', series: [] }; x.series.push(v); by.set(k, x); } }
  return [...by.values()].filter((x) => x.series.length >= 2).sort((a, b) => b.series.length - a.series.length || a.name.localeCompare(b.name)).slice(0, top)
    .map((x) => ({ ...x, now: x.series[x.series.length - 1], change: Math.round((x.series[x.series.length - 1] - x.series[0]) * 10) / 10 }));
}
// sets in the last `days` days that beat every earlier estimated best of that exercise; the newest record per exercise, newest first
export function records(rows, today, days = 30, max = 3) {
  const from = addDays(today, -days), best = new Map(), found = new Map();
  for (const r of sorted(rows)) for (const e of r.w.exercises || []) {
    const k = e.id || e.name; let top = null;
    for (const s of countedSets(e.sets)) { const v = bestE1rm([s]); if (v != null && (!top || v > top.v)) top = { v, s }; }
    if (!top) continue;
    const was = best.get(k); if (was != null && top.v > was && r.date >= from && r.date <= today) found.set(k, { id: e.id, name: e.name, set: n2(+top.s.weight) + ' × ' + top.s.reps, date: r.date, e1rm: top.v });
    if (was == null || top.v > was) best.set(k, top.v);
  }
  return [...found.values()].sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, max);
}
// one stored workout as the History inspector shows it
export function session(w, units = {}) {
  const ex = (w.exercises || []).filter((e) => (e.sets || []).length);
  const sets = ex.reduce((n, e) => n + countedSets(e.sets).length, 0), kg = ex.reduce((t, e) => t + countedSets(e.sets).reduce((a, s) => a + kgOf(+s.weight || 0, units[e.id]) * (+s.reps || 0), 0), 0);
  const ss = (w.sessions || [])[0], last = (w.sessions || [])[(w.sessions || []).length - 1];
  const hm = (iso) => { const d = new Date(iso); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
  return { min: w.sessionDurationSec ? Math.max(1, Math.round(w.sessionDurationSec / 60)) : 0, kg: Math.round(kg), sets, from: ss && ss.startedAt ? hm(ss.startedAt) : '', to: last && last.endedAt ? hm(last.endedAt) : '',
    lines: ex.map((e) => ({ id: e.id, name: e.name, text: e.sets.map((s) => n2(+s.weight || 0) + ' × ' + (s.reps || 0)).join(', ') })) };
}
// sessions grouped by week: This week, Last week, then '7 to 13 December' (Monday weeks)
export function weekGroups(rows, today) {
  const wk = weekStartOf(today), groups = new Map();
  for (const r of sorted(rows).reverse()) { const k = weekStartOf(r.date); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(r); }
  const name = (k) => { if (k === wk) return 'This week'; if (k === addDays(wk, -7)) return 'Last week'; const e = addDays(k, 6), a = parts(k), b = parts(e);
    return a.m === b.m ? `${a.n} to ${b.n} ${MONL[b.m - 1]}` : `${a.n} ${MONL[a.m - 1]} to ${b.n} ${MONL[b.m - 1]}`; };
  return [...groups.entries()].map(([k, list]) => ({ key: k, title: name(k), rows: list }));
}
// an exercise's sessions (newest first) and its estimated best single over the window: {series, best, bestSet, change, list}
export function exerciseHistory(rows, today, ex, days = 84) {
  const from = addDays(today, -days), key = String(ex.name || '').trim().toLowerCase(), list = [];
  for (const r of sorted(rows)) for (const e of r.w.exercises || []) if ((ex.id && e.id === ex.id) || String(e.name || '').trim().toLowerCase() === key) { const v = bestE1rm(e.sets); if ((e.sets || []).length) list.push({ date: r.date, v, sets: e.sets }); }
  const win = list.filter((x) => x.date >= from && x.v != null), series = win.map((x) => x.v);
  let bestSet = null; for (const x of list.filter((q) => daysBetween(q.date, today) <= 30)) for (const s of countedSets(x.sets)) { const v = bestE1rm([s]); if (v != null && (!bestSet || v > bestSet.v)) bestSet = { v, text: n2(+s.weight) + ' × ' + s.reps, date: x.date }; }
  return { series, best: series.length ? Math.max(...series) : null, now: series.length ? series[series.length - 1] : null, change: series.length > 1 ? Math.round((series[series.length - 1] - series[0]) * 10) / 10 : 0, bestSet,
    list: list.slice().reverse().map((x) => ({ date: x.date, text: x.sets.map((s) => n2(+s.weight || 0) + ' × ' + (s.reps || 0)).join(', '), v: x.v })) };
}
// rough minutes for a list of planned exercises: sets x (rest + about 45 s of work), to the nearest 5
export const minutesOf = (list) => Math.max(5, Math.round(list.reduce((m, e) => m + (+e.sets || 3) * ((+e.rest || 90) + 45), 0) / 60 / 5) * 5);
// the weeks of a programme as the phase bar draws them: [{name, weeks, state: 'done' | 'cur' | ''}] from the plan engine's phases and deloads
export function phaseBar(phases, deloads, today) {
  const wk = (a, b) => Math.max(1, Math.round((daysBetween(a, b) + 1) / 7)), seg = [], dl = (deloads || []).slice().sort((a, b) => (a.start < b.start ? -1 : 1));
  for (const p of phases.slice().sort((a, b) => (a.start < b.start ? -1 : 1))) {
    let from = p.start;
    for (const d of dl.filter((x) => x.start >= p.start && x.start <= p.end)) { if (d.start > from) seg.push({ name: p.name, start: from, end: addDays(d.start, -1) }); seg.push({ name: d.label || 'Deload', start: d.start, end: d.end, deload: true }); from = addDays(d.end, 1); }
    if (from <= p.end) seg.push({ name: p.name, start: from, end: p.end });
  }
  return seg.map((x) => ({ name: x.deload ? x.name : `${x.name}, ${wk(x.start, x.end)} weeks`, weeks: wk(x.start, x.end), start: x.start, end: x.end, state: today > x.end ? 'done' : today >= x.start ? 'cur' : '' }));
}
