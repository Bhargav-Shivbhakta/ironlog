// Due dates and status, ported from apps/chores.html (nextDueFor, statusFor, freqLabel, statusPillInfo, weekParity, the Schedule-sync checks).
// Pure: today is always passed in ('YYYY-MM-DD'), so there is no clock in here. Dates are civil dates (engines/time/civil.js).
import { addDays, daysBetween, weekday } from '../time/civil.js';

export const WEEKDAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const fmtShort = (key) => { const [, m, d] = key.split('-').map(Number); return MONTHS[m - 1] + ' ' + d; };   // en-US "Mar 4"
export function fmtTime12(hhmm) {
  if (!hhmm) return '';
  const parts = hhmm.split(':'); let h = Number(parts[0]); const m = parts[1] || '00', suffix = h >= 12 ? 'PM' : 'AM';
  h = h % 12; if (h === 0) h = 12; return h + ':' + m + ' ' + suffix;
}
export const isSnoozed = (c, today) => !!(c.snoozedUntil && c.snoozedUntil > today);
export const doneToday = (c, today) => c.lastCompleted === today;
export const isCompletion = (h) => !h.kind;

// due by the room (need.js): the date worked out when the state is built, kept beside the chore (never stored with it)
const NEED = new WeakMap();
export const setNeedDue = (chore, date) => { if (chore && typeof chore === 'object') NEED.set(chore, date); };
export function nextDueFor(chore, today) {
  if (chore.freqType === 'asNeeded') return null;
  if (chore.dueBy === 'room' && NEED.has(chore)) return NEED.get(chore);
  if (!chore.lastCompleted && chore.dueOverride) return chore.dueOverride;
  if (chore.freqType === 'daily') return chore.lastCompleted ? addDays(chore.lastCompleted, 1) : today;
  if (chore.freqType === 'everyNDays') {
    if (chore.lastCompleted) return addDays(chore.lastCompleted, chore.freqDays);
    if (chore.startDate) {           // an N-day cycle anchored to the start date: a past start resolves to the latest occurrence on or before today
      if (chore.startDate > today) return chore.startDate;
      const cycles = Math.floor(daysBetween(chore.startDate, today) / chore.freqDays);
      return addDays(chore.startDate, cycles * chore.freqDays);
    }
    return today;
  }
  if (chore.freqType === 'specificDays') {
    const days = chore.days || [];
    if (!days.length) return null;   // no weekdays chosen: treated as "as needed"
    const start = chore.lastCompleted ? addDays(chore.lastCompleted, 1) : today;
    for (let i = 0; i < 21; i++) {
      const dd = addDays(start, i);
      if (days.indexOf(weekday(dd)) === -1) continue;
      if (i === 0 && chore.lastCompleted && days.indexOf(weekday(chore.lastCompleted)) === -1) continue;   // done the day before a scheduled day counts for it
      return dd;
    }
  }
  return today;
}

// Alternating weeks (Schedule's own weekParity): 0 or 1, counted from Saturday 2026-01-03.
export function weekParity(dateStr) { const w = Math.floor(daysBetween('2026-01-03', dateStr) / 7); return ((w % 2) + 2) % 2; }
export function scheduleHasKeywordOn(templates, weekdayName, keywords) {
  const blocks = templates[weekdayName] || [], kws = (Array.isArray(keywords) ? keywords : [keywords]).map((k) => k.toLowerCase());
  return blocks.some((b) => { const a = (b.activity || '').toLowerCase(); return kws.some((kw) => a.indexOf(kw) !== -1); });
}
// sync = {templatesByProfile: {Name: {Monday: [{activity}]}}}; a chore without scheduleSync is never held back
export function isDueTodayByScheduleSync(chore, today, sync = {}) {
  if (!chore.scheduleSync) return true;
  const templates = (sync.templatesByProfile || {})[chore.scheduleSync.profile] || {}, wd = WEEKDAY_NAMES[weekday(today)];
  if (chore.scheduleSync.requireWeekParity != null) {
    if (!scheduleHasKeywordOn(templates, wd, chore.scheduleSync.keyword)) return false;
    return weekParity(today) === chore.scheduleSync.requireWeekParity;
  }
  return scheduleHasKeywordOn(templates, wd, chore.scheduleSync.keyword);
}
// 'overdue' | 'today' | 'upcoming' | 'asneeded'.
// sync.hold = {from, to} (a vacation hold, extras.js): nothing is due while it lasts; whatever came due by its end is due the day after it ends.
export function holdStatus(chore, today, hold, nd) {
  if (!hold || !hold.from || !hold.to) return null;
  if (today >= hold.from && today <= hold.to) return nd === null ? 'asneeded' : 'upcoming';
  if (today > hold.to && nd && nd <= hold.to) { if (chore.snoozedUntil && chore.snoozedUntil > today) return 'upcoming'; const back = addDays(hold.to, 1); return back === today ? 'today' : 'overdue'; }   // the break wipes the lateness: it is due the day after
  return null;
}
export function statusFor(chore, today, sync) {
  const nd = nextDueFor(chore, today);
  if (nd === null) return 'asneeded';
  const held = sync && sync.hold ? holdStatus(chore, today, sync.hold, nd) : null;
  if (held) return held;
  if (chore.snoozedUntil && chore.snoozedUntil > today) return 'upcoming';
  if (nd <= today && chore.scheduleSync && !isDueTodayByScheduleSync(chore, today, sync)) return 'upcoming';
  if (nd < today) return 'overdue';
  if (nd === today) return 'today';
  return 'upcoming';
}
export const freqLabel = (chore) => baseFreq(chore) + (chore.dueBy === 'room' && chore.freqType !== 'asNeeded' ? ' · when the room needs it' : '');
function baseFreq(chore) {
  if (chore.freqType === 'asNeeded') return 'As needed';
  if (chore.freqType === 'daily') return 'Every day';
  if (chore.freqType === 'everyNDays') return 'Every ' + chore.freqDays + ' days' + (chore.startDate && !chore.lastCompleted ? ' from ' + fmtShort(chore.startDate) : '');
  if (chore.freqType === 'specificDays') return (chore.days || []).length ? chore.days.map((w) => SHORT[w]).join(' & ') : 'No days set';
  return '';
}
export function statusPillInfo(c, status, today, nowHHMM) {
  const nd = nextDueFor(c, today);
  if (doneToday(c, today)) return { cls: 'done', text: 'Done today' };
  if (isSnoozed(c, today)) return { cls: 'upcoming', text: 'Moved to ' + fmtShort(c.snoozedUntil) };
  if (status === 'overdue') { const n = daysBetween(nd, today); return { cls: 'overdue', text: n + ' day' + (n === 1 ? '' : 's') + ' late', title: 'Was due ' + fmtShort(nd) }; }
  if (status === 'today') {
    if (c.dueTime) return c.dueTime <= nowHHMM ? { cls: 'overdue', text: 'Past ' + fmtTime12(c.dueTime), title: 'Due today at ' + fmtTime12(c.dueTime) } : { cls: 'today', text: 'Due today \u00b7 ' + fmtTime12(c.dueTime) };
    return { cls: 'today', text: 'Due today' };
  }
  if (status === 'asneeded') return { cls: 'asneeded', text: 'As needed' };
  return { cls: 'upcoming', text: 'Upcoming \u00b7 ' + fmtShort(nd) };
}
// overdue first (oldest first), then by time of day
export function dueSorter(today, sync) {
  return (a, b) => {
    const sa = statusFor(a, today, sync) === 'overdue' ? 0 : 1, sb = statusFor(b, today, sync) === 'overdue' ? 0 : 1;
    if (sa !== sb) return sa - sb;
    if (sa === 0) return nextDueFor(a, today).localeCompare(nextDueFor(b, today));
    return (a.dueTime || '99:99').localeCompare(b.dueTime || '99:99');
  };
}
