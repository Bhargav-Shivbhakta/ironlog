// Repeats: which days an event happens on. A rule is {freq: daily|weekdays|weekly|monthly|yearly, every: 1, days?: [0..6 Sunday=0], nth?: {n: 1..4|-1, weekday}, until?, count?}.
// Also the live Schedule/Calendar rule (`recurring` + `startDate` + `repeat{type, until}`) through `fromLive`, so old records read the same.
// "every second Tuesday" is a weekly rule with every: 2; "first Monday of the month" is monthly with nth. Rotating schedules (A/B weeks, every other day) use `rotation`.
import { parseKey, weekday, daysBetween, addDays } from '../time/civil.js';
import { t as tr } from './strings.js';
import { niceInput } from './fmt.js';
import { dim } from './dates.js';

// live eventOccursOn (apps/calendar.html) over an old-style record
export function liveOccursOn(ev, dateStr) {
  if (ev.kind === 'task') return false;
  if (!ev.recurring) return ev.date === dateStr;
  if (!ev.startDate || dateStr < ev.startDate) return false;
  const repeat = ev.repeat || { type: 'weekly', until: null };
  if (repeat.until && dateStr > repeat.until) return false;
  if (repeat.type === 'daily') return true;
  const d = parseKey(dateStr), s = parseKey(ev.startDate);
  if (repeat.type === 'monthly') return d.d === Math.min(s.d, dim(d.y, d.m));
  if (repeat.type === 'yearly') return d.m === s.m && d.d === Math.min(s.d, dim(d.y, d.m));
  return weekday(dateStr) === (ev.weekday != null ? ev.weekday : weekday(ev.startDate));
}
// old repeat {type} -> a rule
export const fromLive = (r) => (!r ? null : { freq: { daily: 'daily', weekly: 'weekly', monthly: 'monthly', yearly: 'yearly', every2weeks: 'weekly' }[r.type] || 'weekly', every: r.type === 'every2weeks' ? 2 : 1, ...(r.until ? { until: r.until } : {}) });
const nthOf = (date) => Math.floor((parseKey(date).d - 1) / 7) + 1;
function nthDate(y, m, n, wd) {          // the n-th (or last, -1) weekday of a month
  if (n > 0) { const first = `${y}-${String(m).padStart(2, '0')}-01`, off = (wd - weekday(first) + 7) % 7, d = 1 + off + (n - 1) * 7; return d <= dim(y, m) ? d : null; }
  const last = `${y}-${String(m).padStart(2, '0')}-${dim(y, m)}`, off = (weekday(last) - wd + 7) % 7; return dim(y, m) - off;
}
// does the event that starts on `start` with rule `r` happen on `date`? (the first day always does)
export function occursOn(start, r, date, { skip = [] } = {}) {
  if (date === start) return !skip.includes(date);
  if (!r || date < start || skip.includes(date)) return false;
  if (r.until && date > r.until) return false;
  const every = Math.max(1, r.every || 1), s = parseKey(start), d = parseKey(date);
  let hit = false, n = 0;
  if (r.freq === 'daily') { n = daysBetween(start, date); hit = n % every === 0; n = n / every; }
  else if (r.freq === 'weekdays') { const w = weekday(date); hit = w >= 1 && w <= 5; }
  else if (r.freq === 'weekly') {
    const days = r.days && r.days.length ? r.days : [weekday(start)], wk = Math.floor((daysBetween(addDays(start, -weekday(start)), date)) / 7);
    hit = days.includes(weekday(date)) && wk % every === 0; n = wk / every;
  } else if (r.freq === 'monthly') {
    const months = (d.y - s.y) * 12 + d.m - s.m; hit = months % every === 0 && months >= 0; n = months / every;
    if (hit) hit = r.nth ? nthDate(d.y, d.m, r.nth.n, r.nth.weekday) === d.d : d.d === Math.min(s.d, dim(d.y, d.m));
  } else if (r.freq === 'yearly') { hit = (d.y - s.y) % every === 0 && d.m === s.m && d.d === Math.min(s.d, dim(d.y, d.m)); n = (d.y - s.y) / every; }
  if (!hit) return false;
  if (r.count && countBefore(start, r, date) >= r.count) return false;
  return true;
}
// how many times it happened before `date` (for "N times"); walks day by day, so it is only used when a count is set
function countBefore(start, r, date) { const rr = { ...r, count: 0 }; let c = 0; for (let k = start; k < date; k = addDays(k, 1)) if (occursOn(start, rr, k)) c++; return c; }
// every date in [from, to] the event happens on (cap 400)
export function between(start, r, from, to, o = {}) {
  const out = []; let k = from < start ? start : from;
  for (; k <= to && out.length < 400; k = addDays(k, 1)) if (occursOn(start, r, k, o)) out.push(k);
  return out;
}
// rotating schedule: `pattern` is a list of labels per slot ('A','B' or true/false); `unit` day or week; the slot of a date counts from `anchor`
export function rotationSlot(rot, date) {
  const n = (rot.pattern || []).length || 1, step = rot.unit === 'day' ? daysBetween(rot.anchor, date) : Math.floor(daysBetween(addDays(rot.anchor, -weekday(rot.anchor)), addDays(date, -weekday(date))) / 7);
  return ((step % n) + n) % n;
}
export const rotationLabel = (rot, date) => (rot.pattern || [])[rotationSlot(rot, date)];
// an event with `rotation: {pattern:[...], unit, anchor, on:'A'}` happens only in the slots labelled `on`
export const rotationOn = (rot, date) => !rot || rotationLabel(rot, date) === rot.on;
const WD = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], ORD = { 1: 'first', 2: 'second', 3: 'third', 4: 'fourth', '-1': 'last' };
export function describe(r, start) {
  if (!r) return 'Never';
  const e = r.every || 1;
  let s = r.freq === 'daily' ? (e === 1 ? 'Every day' : `Every ${e} days`) : r.freq === 'weekdays' ? 'Every weekday'
    : r.freq === 'weekly' ? (r.days && r.days.length > 1 ? 'Every ' + (e > 1 ? e + ' weeks on ' : '') + r.days.map((d) => WD[d].slice(0, 3)).join(', ') : e === 1 ? 'Every week' : e === 2 ? 'Every other week' : `Every ${e} weeks`)
    : r.freq === 'monthly' ? (r.nth ? `Every ${ORD[r.nth.n]} ${WD[r.nth.weekday]}` : e === 1 ? 'Every month' : `Every ${e} months`) : e === 1 ? 'Every year' : `Every ${e} years`;
  if (r.until) s = tr('{rule} until {date}', { rule: s, date: niceInput(r.until) }); if (r.count) s = tr('{rule}, {n} times', { rule: s, n: r.count }); void start; return s;
}
export const CHOICES = [['', 'Never'], ['daily', 'Every day'], ['weekly', 'Every week'], ['monthly', 'Every month'], ['yearly', 'Every year']];
export const ruleOf = (choice) => (choice ? { freq: choice, every: 1 } : null);
export const choiceOf = (r) => (!r ? '' : r.every > 1 || r.nth || (r.days && r.days.length > 1) || r.freq === 'weekdays' || r.until || r.count ? 'custom' : r.freq);
export { nthOf };
