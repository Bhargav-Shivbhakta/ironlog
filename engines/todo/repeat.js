// Repeat rules. A task stores `repeat: {freq, every}` (freq daily | days | weekly | weekdays | monthly | yearly); the live app stored a word
// ('weekly') plus `freqDays`. Both are read; only the first is written. Completing a repeating task makes the next one (nextDue).
// Extra fields (gap 2, 2026-12-23): `nth` (1-4, or -1 = last) with `weekday` (0-6) or `workday: true` on a monthly rule
// ("2nd Wednesday", "last Friday", "last weekday of the month"); `fromDone: true` counts the next date from the day it was done.
import { addDays, addMonths, isWeekend, daysBetween, weekday, DAYN, parseKey, lastDayOf } from './dates.js';
import { pad } from '../time/civil.js';

const FREQS = ['daily', 'days', 'weekly', 'weekdays', 'monthly', 'yearly'];
const NTH_WORD = { 1: 'first', 2: 'second', 3: 'third', 4: 'fourth', '-1': 'last' };
export function fromLive(word, freqDays) {
  if (!word || word === 'none') return null;
  if (word === 'everyNDays') return { freq: 'days', every: Math.max(1, Number(freqDays) || 1) };
  return FREQS.includes(word) ? { freq: word, every: 1 } : null;
}
export function repeatOf(t) {
  const r = t && t.repeat;
  if (!r || r === 'none') return null;
  if (typeof r === 'string') return fromLive(r, t.freqDays);
  if (!FREQS.includes(r.freq)) return null;
  const out = { freq: r.freq, every: Math.max(1, Math.floor(Number(r.every)) || 1), ...(r.until ? { until: r.until } : {}), ...(r.weekday != null ? { weekday: r.weekday } : {}) };
  const nth = Number(r.nth);
  if (r.freq === 'monthly' && (nth === -1 || (nth >= 1 && nth <= 4))) { if (r.workday) { out.nth = nth; out.workday = true; delete out.weekday; } else if (r.weekday >= 0 && r.weekday <= 6) out.nth = nth; }
  if (r.fromDone) out.fromDone = true;
  return out;
}
// the nth weekday (or nth working day, Mon-Fri) of a month; nth -1 = the last one. y, m = 1..12
export function nthOf(y, m, nth, wd, workday) {
  const last = lastDayOf(y, m), key = (d) => `${String(y).padStart(4, '0')}-${pad(m)}-${pad(d)}`, ok = (d) => (workday ? !isWeekend(key(d)) : weekday(key(d)) === wd);
  if (nth === -1) { for (let d = last; d >= 1; d--) if (ok(d)) return key(d); return null; }
  let k = 0; for (let d = 1; d <= last; d++) if (ok(d) && ++k === nth) return key(d);
  return null;
}
const monthStep = (y, m, n) => { const t = y * 12 + (m - 1) + n; return { y: Math.floor(t / 12), m: (t % 12 + 12) % 12 + 1 }; };
// the first date on the rule that is after `from` (strictly), stepping `every` months from from's month
function nextNth(from, r) {
  const { y, m } = parseKey(from);
  for (let k = 0; k <= 24 * r.every; k += r.every) { const s = monthStep(y, m, k), d = nthOf(s.y, s.m, r.nth, r.weekday, r.workday); if (d && d > from) return d; }
  return null;
}
// the first date on the rule from `today` on (today counts): the due date of a new task that says "every last Friday"
export function firstOn(today, rule) {
  const r = repeatOf({ repeat: rule }); if (!r) return null;
  if (r.nth != null) return nextNth(addDays(today, -1), { ...r, every: 1 });
  if (r.freq === 'weekdays') { let d = today; while (isWeekend(d)) d = addDays(d, 1); return d; }
  return today;
}
// the next date after `due` (null when the rule is none or has ended)
export function nextDue(due, rule, freqDays) {
  const r = typeof rule === 'string' || rule == null ? fromLive(rule, freqDays) : repeatOf({ repeat: rule });
  if (!r || !due) return null;
  const n = r.every || 1; let d;
  if (r.nth != null) d = nextNth(due, r);
  else if (r.freq === 'yearly') d = addMonths(due, 12 * n);
  else if (r.freq === 'daily' || r.freq === 'days') d = addDays(due, n);
  else if (r.freq === 'weekly') d = addDays(due, 7 * n);
  else if (r.freq === 'weekdays') { d = addDays(due, 1); while (isWeekend(d)) d = addDays(d, 1); }
  else if (r.freq === 'monthly') d = addMonths(due, n);
  else return null;
  return !d || (r.until && d > r.until) ? null : d;
}
// the next date when a task is ticked: from its due date, or from the day it was done when the rule says `fromDone`
export function nextAfterDone(due, rule, doneOn) {
  const r = repeatOf({ repeat: rule }); if (!r) return null;
  if (r.fromDone && doneOn) return nextDue(doneOn, r);
  return due ? nextDue(due, r) : null;
}
// "Every day", "Every 3 days", "Every week", "Weekdays", "Every month": the words on a chip
export function describe(rule) {
  const r = typeof rule === 'object' && rule ? rule : fromLive(rule);
  if (!r) return 'Never';
  const n = r.every, after = r.fromDone ? ' after done' : '';
  if (r.nth != null) { const what = NTH_WORD[r.nth] + ' ' + (r.workday ? 'weekday' : DAYN[r.weekday]); return 'Every ' + what + (n === 1 ? ' of the month' : ' every ' + n + ' months') + after; }
  if (r.freq === 'weekdays') return 'Weekdays' + after;
  const unit = { daily: 'day', days: 'day', weekly: 'week', monthly: 'month', yearly: 'year' }[r.freq];
  if (n === 1) return (r.freq === 'daily' ? 'Every day' : 'Every ' + unit) + after;
  return 'Every ' + n + ' ' + unit + 's' + after;
}
// the choices in the task sheet; the live app offered these four
export const CHOICES = [['', 'Never'], ['daily', 'Daily'], ['weekly', 'Weekly'], ['monthly', 'Monthly']];
export const ruleFor = (choice) => (choice ? { freq: choice, every: 1 } : null);
export const choiceOf = (t) => { const r = repeatOf(t); return !r ? '' : r.every === 1 && !r.nth && !r.fromDone && ['daily', 'weekly', 'monthly'].includes(r.freq) ? r.freq : 'other'; };
// the "More" repeat sheet: a draft {unit, every, on, fromDone, until} <-> a rule. unit: day | week | month | year | weekdays;
// on (month only): '' = the same date, or 'nth:<1-4|-1>:<0-6|w>' ("second Wednesday", "last weekday")
export const UNITS = [['day', 'Days'], ['week', 'Weeks'], ['month', 'Months'], ['year', 'Years'], ['weekdays', 'Weekdays']];
export function ruleFromDraft(d) {
  if (!d || !d.unit) return null;
  const every = Math.max(1, Math.min(99, Math.floor(Number(d.every)) || 1));
  let r;
  if (d.unit === 'weekdays') r = { freq: 'weekdays', every: 1 };
  else if (d.unit === 'day') r = { freq: every === 1 ? 'daily' : 'days', every };
  else if (d.unit === 'week') r = { freq: 'weekly', every };
  else if (d.unit === 'year') r = { freq: 'yearly', every };
  else { r = { freq: 'monthly', every }; const m = /^nth:(-1|[1-4]):([0-6]|w)$/.exec(d.on || ''); if (m) { r.nth = +m[1]; if (m[2] === 'w') r.workday = true; else r.weekday = +m[2]; } }
  if (d.fromDone) r.fromDone = true;
  if (d.until) r.until = d.until;
  return repeatOf({ repeat: r });
}
export function draftFromRule(rule, due) {
  const r = repeatOf({ repeat: rule });
  const base = { unit: 'week', every: 1, on: '', fromDone: false, until: '' };
  if (!r) return { ...base, unit: '' };
  const unit = r.freq === 'weekdays' ? 'weekdays' : r.freq === 'daily' || r.freq === 'days' ? 'day' : r.freq === 'weekly' ? 'week' : r.freq === 'yearly' ? 'year' : 'month';
  return { unit, every: r.every, on: r.nth != null ? 'nth:' + r.nth + ':' + (r.workday ? 'w' : r.weekday) : '', fromDone: !!r.fromDone, until: r.until || '' };
}
// the "on" choices for a monthly rule, built from the task's due day: [value, words]
export function onChoices(due) {
  const out = [['', 'Same date']]; if (!due) return out.concat([['nth:-1:w', 'Last weekday']]);
  const { d } = parseKey(due), wd = weekday(due), n = Math.ceil(d / 7), { y, m } = parseKey(due), isLast = nthOf(y, m, -1, wd) === due;
  if (n <= 4) out.push(['nth:' + n + ':' + wd, NTH_WORD[n][0].toUpperCase() + NTH_WORD[n].slice(1) + ' ' + DAYN[wd]]);
  if (isLast) out.push(['nth:-1:' + wd, 'Last ' + DAYN[wd]]);
  out.push(['nth:1:w', 'First weekday'], ['nth:-1:w', 'Last weekday']);
  return out;
}
// Suggest a repeat (T-13): the same title added 3 times on the same weekday, or at an even gap, and still no rule on the newest.
export function suggestRepeat(tasks, title, today) {
  const key = String(title || '').trim().toLowerCase();
  if (key.length < 3) return null;
  const same = tasks.filter((t) => !t.deleted && String(t.title || '').trim().toLowerCase() === key).sort((a, b) => String(a.due || a.addedOn || '').localeCompare(String(b.due || b.addedOn || '')));
  if (same.length < 3 || same.some((t) => repeatOf(t))) return null;
  const dates = same.map((t) => t.due || t.addedOn).filter(Boolean);
  if (dates.length < 3) return null;
  const last3 = dates.slice(-3), gaps = [daysBetween(last3[0], last3[1]), daysBetween(last3[1], last3[2])];
  if (gaps[0] === gaps[1] && gaps[0] === 7) return { rule: { freq: 'weekly', every: 1 }, text: 'You add "' + title.trim() + '" every ' + DAYN[weekday(last3[2])] + '. Make it repeat?' };
  if (gaps[0] === gaps[1] && gaps[0] === 1) return { rule: { freq: 'daily', every: 1 }, text: 'You add "' + title.trim() + '" every day. Make it repeat?' };
  if (gaps[0] === gaps[1] && gaps[0] > 1 && gaps[0] <= 31) return { rule: { freq: 'days', every: gaps[0] }, text: 'You add "' + title.trim() + '" every ' + gaps[0] + ' days. Make it repeat?' };
  const wd = new Set(last3.map(weekday));
  if (wd.size === 1) return { rule: { freq: 'weekly', every: 1 }, text: 'You add "' + title.trim() + '" on ' + DAYN[[...wd][0]] + 's. Make it repeat?' };
  return null;
}
