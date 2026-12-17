// Repeat rules. A task stores `repeat: {freq, every}` (freq daily | days | weekly | weekdays | monthly); the live app stored a word
// ('weekly') plus `freqDays`. Both are read; only the first is written. Completing a repeating task makes the next one (nextDue).
import { addDays, addMonths, isWeekend, daysBetween, weekday, DAYN } from './dates.js';

const FREQS = ['daily', 'days', 'weekly', 'weekdays', 'monthly'];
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
  return { freq: r.freq, every: Math.max(1, Math.floor(Number(r.every)) || 1), ...(r.until ? { until: r.until } : {}), ...(r.weekday != null ? { weekday: r.weekday } : {}) };
}
// the next date after `due` (null when the rule is none or has ended)
export function nextDue(due, rule, freqDays) {
  const r = typeof rule === 'string' || rule == null ? fromLive(rule, freqDays) : rule;
  if (!r || !due) return null;
  const n = r.every || 1; let d;
  if (r.freq === 'daily' || r.freq === 'days') d = addDays(due, n);
  else if (r.freq === 'weekly') d = addDays(due, 7 * n);
  else if (r.freq === 'weekdays') { d = addDays(due, 1); while (isWeekend(d)) d = addDays(d, 1); }
  else if (r.freq === 'monthly') d = addMonths(due, n);
  else return null;
  return r.until && d > r.until ? null : d;
}
// "Every day", "Every 3 days", "Every week", "Weekdays", "Every month": the words on a chip
export function describe(rule) {
  const r = typeof rule === 'object' && rule ? rule : fromLive(rule);
  if (!r) return 'Never';
  const n = r.every;
  if (r.freq === 'weekdays') return 'Weekdays';
  const unit = { daily: 'day', days: 'day', weekly: 'week', monthly: 'month' }[r.freq];
  if (n === 1) return r.freq === 'daily' ? 'Every day' : 'Every ' + unit;
  if (r.freq === 'weekly' && n === 2) return 'Every 2 weeks';
  return 'Every ' + n + ' ' + unit + 's';
}
// the choices in the task sheet; the live app offered these four
export const CHOICES = [['', 'Never'], ['daily', 'Daily'], ['weekly', 'Weekly'], ['monthly', 'Monthly']];
export const ruleFor = (choice) => (choice ? { freq: choice, every: 1 } : null);
export const choiceOf = (t) => { const r = repeatOf(t); return !r ? '' : r.every === 1 && ['daily', 'weekly', 'monthly'].includes(r.freq) ? r.freq : 'other'; };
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
