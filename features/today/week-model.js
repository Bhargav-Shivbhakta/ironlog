// Today's Week (CEO 2026-12-25, the week-on-one-page mockup): every day of this week on one page, no hour rows. What each day holds comes from the apps,
// read in place: events, tasks with a day, chores due, bills and renewals (all through Calendar's range, the same items Calendar shows), and planned meals
// (Diet). Routine blocks stay on the Day view. Each item opens in its own app; a day opens in Calendar. Pure: week-view.js reads and draws.
import { APP } from '../../engines/calendar/sources.js';
import { addDays, weekStartOf } from '../../engines/time/civil.js';

const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const day = (k) => Date.parse(k + 'T00:00:00Z') / 864e5;
export { addDays, weekStartOf as mondayOf };          // the week starts on Monday here, whatever the person's own week start
const LEAVE = new Set(['routine', 'busy']);          // routine blocks stay on the Day view; another calendar's busy times are not things to do
const hhmm = (t) => String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0');
const hash = (app, act) => '#' + encodeURIComponent(app) + (act ? '?open=' + encodeURIComponent(act) : '');

// where a tap on an item goes: its own app, on that item where the app can open one
export function hrefOf(it) {
  const app = it.app || APP[it.src] || 'calendar';
  if (it.src === 'task') return hash('todo', 'td.task|' + it.ref);
  if (it.src === 'chore') return hash('chores', 'c.open|' + it.ref);
  if (it.src === 'event' || it.src === 'reminder') return hash('calendar', 'cal.item|' + it.id);
  if (it.src === 'holiday' || it.src === 'sub') return hash('calendar', 'cal.day|' + it.date);
  return hash(app);
}
export const dayHref = (date) => hash('calendar', 'cal.day|' + date);

// items: Calendar range() items; meals: diary records; from: the Monday; owned(app): the person has that app
export function weekModel({ items = [], meals = [], from, today, me = null, owned = () => true }) {
  const to = addDays(from, 6), days = [];
  for (let i = 0; i < 7; i++) { const date = addDays(from, i), d = new Date(date + 'T00:00:00Z'); days.push({ date, dow: DOW[d.getUTCDay()], n: d.getUTCDate(), today: date === today, items: [] }); }
  const at = (date) => days[Math.round(day(date) - day(from))];
  const seen = new Set();
  for (const it of items) {
    if (!it || LEAVE.has(it.src) || it.paused || it.done || it.date < from || it.date > to) continue;
    const app = it.app || APP[it.src] || 'calendar'; if (!owned(app)) continue;
    const key = it.src + ':' + (it.id || it.ref) + ':' + it.date; if (seen.has(key)) continue; seen.add(key);
    at(it.date).items.push({ key, title: String(it.title || '').trim() || 'Untitled', app, t: it.t == null ? null : it.t, allDay: it.src === 'event' && it.t == null, href: hrefOf({ ...it, app }) });
  }
  if (owned('diet')) for (const m of meals) {
    if (!m || m.deleted || m.status !== 'planned' || m.replaced || m.quick || m.date < from || m.date > to || (me && m.profileId && m.profileId !== me)) continue;
    const key = 'meal:' + m.id; if (seen.has(key)) continue; seen.add(key);
    at(m.date).items.push({ key, title: (m.slotName ? m.slotName + ': ' : '') + (m.name || 'Meal'), app: 'diet', t: null, allDay: false, href: hash('diet') });
  }
  // timed things by their time first, then the rest in the order the apps gave them
  for (const d of days) d.items = d.items.map((x, i) => [x, i]).sort((a, b) => (a[0].t == null ? 1e4 : a[0].t) - (b[0].t == null ? 1e4 : b[0].t) || a[1] - b[1]).map((x) => x[0]);
  const f = new Date(from + 'T00:00:00Z'), l = new Date(to + 'T00:00:00Z');
  const span = f.getUTCMonth() === l.getUTCMonth() ? `${f.getUTCDate()} to ${l.getUTCDate()} ${MON[l.getUTCMonth()]}` : `${f.getUTCDate()} ${MON[f.getUTCMonth()]} to ${l.getUTCDate()} ${MON[l.getUTCMonth()]}`;
  const count = days.reduce((n, d) => n + d.items.length, 0);
  return { from, to, days, span, count, thisWeek: today >= from && today <= to };
}
export const timeOf = (it, fmt) => (it.t == null ? (it.allDay ? 'all day' : '') : fmt(hhmm(it.t)));
