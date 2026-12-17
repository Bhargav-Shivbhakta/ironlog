// History tables as data: filters, sort, week groups, row models, labels. Port of gym/index.html (hist*).
// Documents are in the day shape the old app stored: daily {id: date, data}, lift {id: `${date}:${mode}:${day}`, data}, cardio {id: date, data:{date, entries}}.
import { addDays, weekday } from '../time/civil.js';
import { dayName } from './checkin.js';

export const histCardioEntries = (data) => (Array.isArray(data.entries) ? data.entries : data.machine ? [data] : []);
export const histDateOf = (table, doc) => (table === 'lift' ? doc.data.date || doc.id.split(':')[0] : doc.data.date || doc.id);
export const histLiftView = (data) => (Array.isArray(data.exercises) ? data : { ...data, exercises: [] });
export const histPlural = (n, word, plural) => n + ' ' + (n === 1 ? word : plural || word + 's');
export const histWeekKey = (date) => addDays(date, -((weekday(date) + 6) % 7));   // weeks run Monday to Sunday here
export const histWeekEnd = (wk) => addDays(wk, 6);
export const HIST_COL = { daily: 'dailyLogs', lift: 'workoutLogs', cardio: 'cardioLogs' };

// f: {from, to, search (lowercase), sort 'asc'|'desc', day, workout}
export const defaultFilters = () => ({ from: '', to: '', search: '', sort: 'desc', day: 'all', workout: 'all' });
const inRange = (f, date) => (!f.from || date >= f.from) && (!f.to || date <= f.to);
const matches = (f, text) => !f.search || (text || '').toLowerCase().includes(f.search);
export function histCmp(f) {
  return (a, b) => {
    const dir = f.sort === 'asc' ? 1 : -1;
    if (a.date !== b.date) return (a.date < b.date ? -1 : 1) * dir;
    if (a.idx != null && b.idx != null && a.rowId.split('|')[0] === b.rowId.split('|')[0]) return (a.idx - b.idx) * dir;
    return (a.rowId < b.rowId ? -1 : a.rowId > b.rowId ? 1 : 0) * dir;
  };
}
export function dailyRows(data, f) {
  return data.daily.map((doc) => ({ rowId: doc.id, date: histDateOf('daily', doc), doc }))
    .filter((r) => inRange(f, r.date)).filter((r) => matches(f, (r.doc.data.day || dayName(r.date)) + ' ' + (r.doc.data.notes || ''))).sort(histCmp(f));
}
export const liftRowsInRange = (data, f) => data.lift.map((doc) => ({ rowId: doc.id, date: histDateOf('lift', doc), doc, w: histLiftView(doc.data) })).filter((r) => inRange(f, r.date));
export function liftRows(data, f) {
  return liftRowsInRange(data, f).filter((r) => {
    const w = r.w, exs = w.exercises || [];
    if (f.day !== 'all' && w.day !== f.day) return false;
    if (f.workout !== 'all' && !exs.some((e) => e.name === f.workout)) return false;
    return matches(f, (w.day || '') + ' ' + exs.map((e) => e.name).join(' '));
  }).sort(histCmp(f));
}
export function cardioRows(data, f) {
  const rows = [];
  for (const doc of data.cardio) {
    const date = histDateOf('cardio', doc);
    if (!inRange(f, date)) continue;
    histCardioEntries(doc.data).forEach((e, i) => { if (matches(f, (e.machine || '') + ' ' + (e.notes || ''))) rows.push({ rowId: doc.id + '|' + i, date, doc, idx: i, e }); });
  }
  return rows.sort(histCmp(f));
}
export function groupByWeek(rows) {
  const groups = []; let cur = null;
  for (const r of rows) { const k = histWeekKey(r.date); if (!cur || cur.key !== k) { cur = { key: k, rows: [] }; groups.push(cur); } cur.rows.push(r); }
  return groups;
}
// weekOpen: {key: bool} explicit toggles. The first two weeks are open unless a date filter is on (then all open).
export function isWeekOpen(weekOpen, f, key, idx) {
  if (Object.prototype.hasOwnProperty.call(weekOpen, key)) return weekOpen[key];
  if (f.from || f.to) return true;
  return idx < 2;
}
// Day and workout dropdown options; a filter that no longer exists resets to 'all'. Returns {days, workouts, day, workout}.
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export function liftFilterOptions(lifts, f) {
  const present = [...new Set(lifts.map((w) => w.day))].filter(Boolean), days = DAYS.filter((d) => present.includes(d));
  const day = days.includes(f.day) ? f.day : 'all';
  const relevant = day === 'all' ? lifts : lifts.filter((w) => w.day === day);
  const workouts = [...new Set(relevant.flatMap((w) => (w.exercises || []).map((e) => e.name)))].filter(Boolean).sort();
  return { days, workouts, day, workout: workouts.includes(f.workout) ? f.workout : 'all' };
}
export const timeAgo = (ts, now) => {
  const m = Math.round((now - ts) / 60000);
  if (m < 1) return 'just now'; if (m < 60) return m + 'm ago';
  const h = Math.round(m / 60); if (h < 24) return h + 'h ago';
  return Math.round(h / 24) + 'd ago';
};
