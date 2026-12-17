// Skin, To-Do, Schedule, Clock, Calendar, Notes adapters -> inputs of S1-S3, O1, K1, K2, K4, K5, X4, X9. Field names the model leaves open are listed in the README.
import { by, sum, num, addDays, weekStartOf, daysBetween } from './util.js';

const datePart = (v) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}/.test(v) ? v.slice(0, 10) : null);
const timePart = (v) => (typeof v === 'string' && v.length >= 16 ? v.slice(11, 16) : null);
const pimples = (rows) => by(rows).filter((c) => (c.kind || 'pimples') === 'pimples' && num(c.value) != null);

export function skinWeeks(checkins, today, n = 6) {
  const w = new Map(); for (const c of pimples(checkins)) { const k = weekStartOf(c.date, 'mon'); w.set(k, (w.get(k) || 0) + +c.value); }
  const cur = weekStartOf(today, 'mon'), keys = [...w.keys()].filter((k) => k < cur).sort().slice(-n);
  return keys.map((k) => ({ week: k, bad: w.get(k) }));
}
export function skinChange(products, checkins, today) {
  const p = (products || []).filter((x) => !x.deleted && datePart(x.startDate) && x.startDate <= today).sort((a, b) => (a.startDate < b.startDate ? 1 : -1))[0]; if (!p) return null;
  const rate = (from, to) => { const r = pimples(checkins).filter((c) => c.date >= from && c.date <= to); return r.length ? sum(r.map((c) => c.value)) / ((daysBetween(from, to) + 1) / 7) : null; };
  const weeksAfter = Math.floor(daysBetween(p.startDate, today) / 7), before = rate(addDays(p.startDate, -28), addDays(p.startDate, -1)), after = rate(p.startDate, today);
  return before == null || after == null ? null : { product: p.name, weeksAfter, before: Math.round(before * 10) / 10, after: Math.round(after * 10) / 10 };
}
export const skinNights = (done, today) => by(done).filter((d) => d.date < today && d.date >= addDays(today, -14)).map((d) => ({ date: d.date, done: Object.values(d.steps || {}).some((s) => s && s.done) }));
export function skinInput(rec, today) { return { weeks: skinWeeks(rec.skinCheckins, today), change: skinChange(rec.skinProducts, rec.skinCheckins, today), nights: skinNights(rec.skinDone, today) }; }
export const skinFlareSeries = (checkins) => pimples(checkins).map((c) => ({ key: c.date, value: +c.value }));

// tasks: {done, doneAt: 'YYYY-MM-DDTHH:MM...'}; a numeric time needs the caller's dateOf(ms) (zone knowledge lives in the Time engine)
export const doneTasks = (tasks, dateOf = () => null) => (tasks || []).filter((t) => !t.deleted && t.done && (datePart(t.doneAt) || dateOf(t.doneAt))).map((t) => ({ date: datePart(t.doneAt) || dateOf(t.doneAt) }));
const WDN = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const wdIndex = (v) => (typeof v === 'number' ? v : WDN.indexOf(String(v).toLowerCase()));
const mins = (hhmm) => (hhmm ? +hhmm.slice(0, 2) * 60 + +hhmm.slice(3, 5) : null);
export function tomorrowInput(routines, events, today) {
  const t = addDays(today, 1), wd = ((daysBetween('1970-01-04', t) % 7) + 7) % 7, r = (routines || []).find((x) => !x.deleted && wdIndex(x.weekday) === wd);
  const blocks = r ? (r.blocks || []).map((b) => (mins(b.end) - mins(b.start)) || 0) : [], evs = (events || []).filter((e) => !e.deleted && e.start && e.start.date === t && e.start.time && e.end && e.end.time).map((e) => mins(e.end.time) - mins(e.start.time));
  if (!r && !evs.length) return null;
  const planned = sum(blocks) + sum(evs);
  return { plannedMin: planned, freeMin: Math.max(1, 960 - planned) };      // 16 waking hours
}
export function focusItems(sessions) { return (sessions || []).filter((s) => !s.deleted && datePart(s.startedAt)).map((s) => ({ date: datePart(s.startedAt), time: timePart(s.startedAt) || '12:00', value: num(s.minutes) || 0 })).filter((s) => s.value > 0); }
export function clockInput(sessions, today) {
  const f = focusItems(sessions), at = (from, to) => sum(f.filter((x) => x.date >= from && x.date <= to).map((x) => x.value)), first = f.length ? f.reduce((m, x) => (x.date < m ? x.date : m), f[0].date) : today;
  return { weeks: Math.floor(daysBetween(first, today) / 7), thisWeekMin: at(addDays(today, -6), today), lastWeekMin: at(addDays(today, -13), addDays(today, -7)) };
}
export const focusSeries = (sessions) => focusItems(sessions).map((x) => ({ key: x.date, value: x.value / 60 }));
export function calWeekInput(events, today) {
  const days = Array.from({ length: 7 }, (_, i) => { const d = addDays(today, i), wd = ((daysBetween('1970-01-04', d) % 7) + 7) % 7; return { date: d, weekday: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][wd], events: (events || []).filter((e) => !e.deleted && e.start && e.start.date === d).length }; });
  return { days };                                                           // repeating events are not expanded here (README: not done)
}
export const notesInput = (notes) => ({ pinned: (notes || []).filter((n) => !n.deleted && n.pin).length });
