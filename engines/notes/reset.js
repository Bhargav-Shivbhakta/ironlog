// Lists that untick themselves (N-08): "Weekly reset" ticks off on Sunday and is fresh again by Monday. A rule {freq: daily|weekly|monthly, weekday, monthDay, time}.
// Resets are caught up whenever a device opens the app (or the day changes): the last scheduled moment that has passed and was not applied yet.
import { addDays, daysBetween, parseKey, weekday } from './dates.js';

const pad = (n) => String(n).padStart(2, '0');
const toMin = (t) => { const m = /^(\d{1,2}):(\d{2})$/.exec(String(t || '')); return m ? +m[1] * 60 + +m[2] : 540; };
const lastDayOfMonth = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();
const monthDate = (y, m, d) => `${String(y).padStart(4, '0')}-${pad(m)}-${pad(Math.min(d, lastDayOfMonth(y, m)))}`;
export const FREQ = [['daily', 'Every day'], ['weekly', 'Every week'], ['monthly', 'Every month']];
export const makeRule = (freq = 'weekly', o = {}) => ({ freq, weekday: o.weekday != null ? o.weekday : 0, monthDay: o.monthDay || 1, time: o.time || '09:00' });
// the most recent scheduled day that is not after now (today counts only once its time has passed)
export function lastOccurrence(rule, today, nowMin) {
  if (!rule) return null; const t = toMin(rule.time), early = nowMin < t;
  if (rule.freq === 'daily') return early ? addDays(today, -1) : today;
  if (rule.freq === 'weekly') { let back = (weekday(today) - (rule.weekday || 0) + 7) % 7; if (back === 0 && early) back = 7; return addDays(today, -back); }
  if (rule.freq === 'monthly') { const { y, m } = parseKey(today); let c = monthDate(y, m, rule.monthDay || 1); if (c > today || (c === today && early)) { const py = m === 1 ? y - 1 : y, pm = m === 1 ? 12 : m - 1; c = monthDate(py, pm, rule.monthDay || 1); } return c; }
  return null;
}
export function nextOccurrence(rule, today, nowMin) {
  const last = lastOccurrence(rule, today, nowMin); if (!last) return null;
  if (rule.freq === 'daily') return addDays(last, 1);
  if (rule.freq === 'weekly') return addDays(last, 7);
  const { y, m } = parseKey(last), ny = m === 12 ? y + 1 : y, nm = m === 12 ? 1 : m + 1; return monthDate(ny, nm, rule.monthDay || 1);
}
// is a reset waiting for this list? returns {for: 'YYYY-MM-DD', skipped} or null. A list never reset before starts counting from the moment the rule was set (`since`).
export function resetDue(head, today, nowMin) {
  if (!head || !head.reset || head.archived || head.template || head.locked) return null;
  const occ = lastOccurrence(head.reset, today, nowMin), seen = head.lastReset || head.reset.since || null;
  if (!occ || (seen && occ <= seen)) return null; return { for: occ, days: daysBetween(occ, today) };
}
// what the reset changes on the head: the stamp, and (when the list has a due date) the next due date
export function resetFields(head, today, nowMin) {
  const d = resetDue(head, today, nowMin); if (!d) return null; const f = { lastReset: d.for };
  if (head.due) f.due = nextOccurrence(head.reset, today, nowMin); return f;
}
export function describeRule(rule) {
  if (!rule) return 'Never'; const t = rule.time || '09:00', days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  return rule.freq === 'daily' ? 'Every day at ' + t : rule.freq === 'weekly' ? 'Every ' + days[rule.weekday || 0] + ' at ' + t : 'On day ' + (rule.monthDay || 1) + ' of every month at ' + t;
}
