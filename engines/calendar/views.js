// What the screens read: the items of a day, the week strip, the month grid and its accessible table, the agenda, the List, Deadlines, heavy weeks, search, jump to a date, countdowns.
// Everything takes `items` (already expanded, from expand.js and sources.js) and the filters; nothing here reads the store.
import { addDays, daysBetween } from '../time/civil.js';
import { t as tr } from './strings.js';
import { monday, monthCells, dn, dow, toMin, ym } from './dates.js';
import { orderDay } from './sources.js';

export const SHOWS = [['event', 'Events and meetings', 'calendar'], ['reminder', 'Birthdays and yearly days', 'calendar'], ['task', 'Tasks from To-Do', 'todo'], ['chore', 'Chores', 'chores'], ['routine', 'Routine blocks from Schedule', 'schedule'], ['deadline', 'Bills and renewals', 'budget'], ['holiday', 'Public holidays', 'calendar'], ['dim', 'Dim what has passed', 'today']];
export const DEFAULT_FILTER = { who: 'both', show: { event: true, reminder: true, task: true, chore: true, routine: true, deadline: true, holiday: true, sub: true, busy: false, dim: true }, calendars: {} };
// who: 'both' | 'me' | 'partner' | 'partneronly'. A partner's items are seen only if the engine was given them (the share level decides, not this file).
export function visible(it, f) {
  const flt = { ...DEFAULT_FILTER, ...(f || {}), show: { ...DEFAULT_FILTER.show, ...((f && f.show) || {}) } };
  if (flt.show[it.src] === false) return false;
  if (it.cal && flt.calendars[it.cal] === false) return false;
  if (it.src === 'holiday' || it.src === 'sub' || it.src === 'busy') return true;
  const w = flt.who; if (w === 'partneronly') return it.who === 'partner'; if (w === 'me') return it.who !== 'partner'; if (w === 'partner') return it.who !== 'me'; return true;
}
export const isPast = (it, today, nowMin) => (it.date < today ? true : it.date > today ? false : it.t != null && it.t + (it.dur || 0) <= nowMin);
export function dayItems(all, date, f, today, nowMin) { return orderDay(all.filter((i) => i.date === date && visible(i, f)), date, today, nowMin); }
// the first timed item still to come (the Small widget), and the one after it
export function nextUp(all, f, today, nowMin) { return all.filter((i) => i.t != null && i.date >= today && visible(i, f) && !isPast(i, today, nowMin) && (i.src === 'event' || i.src === 'routine' || i.src === 'task')).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.t - b.t))[0] || null; }
export function thenAfter(all, n, f, today, nowMin) { return all.filter((i) => i !== n && i.t != null && visible(i, f) && !isPast(i, today, nowMin) && (i.date > n.date || (i.date === n.date && i.t >= n.t)) && i.id !== n.id).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.t - b.t))[0] || null; }
export const sourcesOn = (list) => { const seen = [], app = (i) => (i.src === 'deadline' ? i.app || 'budget' : { event: 'calendar', reminder: 'calendar', task: 'todo', chore: 'chores', routine: 'schedule', holiday: 'calendar', sub: 'calendar', busy: 'calendar' }[i.src]); for (const i of list) { const a = app(i); if (a && !seen.includes(a)) seen.push(a); } return seen.slice(0, 3); };
export const weekStrip = (all, wk, sel, f, today, nowMin) => Array.from({ length: 7 }, (_, i) => { const date = addDays(monday(wk), i), l = dayItems(all, date, f, today, nowMin); return { date, n: l.length, src: sourcesOn(l), today: date === today, sel: date === sel }; });
// the month grid: a cell per day with the count and the app dots; `table` is the same data as rows for a screen reader ("Friday 18, 2 events")
export function monthGrid(all, k7, sel, f, today, nowMin, heavy = null) {
  const cells = monthCells(k7).map((date) => { if (!date) return null; const l = dayItems(all, date, f, today, nowMin); return { date, n: l.length, strong: l.filter((i) => i.src === 'event' || i.src === 'deadline' || i.src === 'reminder').length, faint: l.filter((i) => i.src === 'routine' || i.src === 'chore').length, src: sourcesOn(l), today: date === today, past: date < today, sel: date === sel, heavy: heavy ? !!heavy[date] : false }; });
  return { cells, month: k7 };
}
export const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export function monthTable(grid) { const rows = []; let row = new Array(7).fill(null); let col = 0; for (const c of grid.cells) { if (col === 7) { rows.push(row); row = new Array(7).fill(null); col = 0; } row[col++] = c; } if (row.some(Boolean)) rows.push(row); return { caption: MONTHS[+grid.month.slice(5) - 1] + ' ' + grid.month.slice(0, 4), head: WEEKDAYS, rows, label: (c) => WEEKDAYS[dow(c.date)] + ' ' + dn(c.date) + ', ' + (c.n ? c.n + (c.n === 1 ? ' event' : ' events') : 'nothing') + (c.today ? ', today' : '') }; }
// +n more: how many a cell can hold before it says "+2 more" (the strong items first)
export const cellFit = (list, room) => (list.length <= room ? { show: list, more: 0 } : { show: list.slice(0, Math.max(0, room - 1)), more: list.length - Math.max(0, room - 1) });
// the next `days` days as groups, for the agenda and the List view
export function agenda(all, from, days, f, today, nowMin) { const out = []; for (let i = 0; i < days; i++) { const date = addDays(from, i), l = dayItems(all, date, f, today, nowMin); if (l.length) out.push({ date, items: l }); } return out; }
// the List view: the full accessible view, every item in order for a range, with its day heading
export const listView = (all, from, to, f, today, nowMin) => agenda(all, from, daysBetween(from, to) + 1, f, today, nowMin);
// Deadlines: only what is due (bills, tasks with a day, chores due, renewals), soonest first, with how long left
export function deadlines(all, today, days = 60) { const last = addDays(today, days); return all.filter((i) => (i.src === 'deadline' || i.src === 'task' || i.src === 'chore') && i.date <= last).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : String(a.title).localeCompare(String(b.title)))).map((i) => ({ ...i, left: daysBetween(today, i.date), late: i.date < today })); }
// heavy weeks: the busiest weeks ahead (events plus deadlines), shaded in the month; `top` fraction of weeks with at least `min` items
export function heavyWeeks(all, from, weeks, { min = 8 } = {}) {
  const w = [], start = monday(from); for (let i = 0; i < weeks; i++) { const a = addDays(start, i * 7), n = all.filter((x) => x.date >= a && x.date <= addDays(a, 6) && (x.src === 'event' || x.src === 'deadline')).length; w.push({ start: a, n }); }
  const cut = Math.max(min, [...w.map((x) => x.n)].sort((p, q) => q - p)[Math.min(1, w.length - 1)] || min); const heavy = {}, weeksHeavy = w.filter((x) => x.n >= cut);
  for (const x of weeksHeavy) for (let d = 0; d < 7; d++) heavy[addDays(x.start, d)] = true; return { heavy, weeks: weeksHeavy.map((x) => x.start), counts: w };
}
// search: the words in the title, place or note, or a date typed as 2026-12-24, "dec 24", "tomorrow" (-> a jump)
export function search(all, q, today, { limit = 30 } = {}) {
  const s = String(q || '').trim().toLowerCase(); if (!s) return { items: [], jump: null };
  const jump = jumpDate(s, today);
  const words = s.split(/\s+/).filter(Boolean), hit = all.filter((i) => { const hay = (i.title + ' ' + (i.place || '') + ' ' + (i.notes || '') + ' ' + (i.sub || '')).toLowerCase(); return words.every((w) => hay.includes(w)); });
  hit.sort((a, b) => Math.abs(daysBetween(today, a.date)) - Math.abs(daysBetween(today, b.date)) || (a.date < b.date ? -1 : 1));
  return { items: hit.slice(0, limit), jump };
}
const MON = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12 };
export function jumpDate(s, today) {
  const t = String(s).trim().toLowerCase(); let m;
  if (t === 'today') return today; if (t === 'tomorrow') return addDays(today, 1); if (t === 'yesterday') return addDays(today, -1);
  if ((m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(t))) return t;
  if ((m = /^(?:(\d{1,2})\s+([a-z]{3})[a-z]*|([a-z]{3})[a-z]*\s+(\d{1,2}))(?:\s+(\d{4}))?$/.exec(t))) { const mo = MON[m[2] || m[3]], d = +(m[1] || m[4]); if (!mo || d < 1 || d > 31) return null; let y = m[5] ? +m[5] : +today.slice(0, 4); let k = `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`; if (!m[5] && k < today) k = `${y + 1}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`; return /^\d{4}-\d{2}-\d{2}$/.test(k) && new Date(k + 'T00:00:00Z').getUTCDate() === d ? k : null; }
  if ((m = /^(?:next\s+)?(mon|tue|wed|thu|fri|sat|sun)[a-z]*$/.exec(t))) { const idx = { sun: 0, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6 }[m[1]], cur = new Date(today + 'T12:00:00Z').getUTCDay(); return addDays(today, ((idx - cur + 6) % 7) + 1); }
  return null;
}
// a countdown on a big event: days left and a "get ready" hint by kind
export const countdown = (it, today) => { const n = daysBetween(today, it.date); if (n < 0 || n > 400) return null; return { days: n, text: n === 0 ? tr('Today') : n === 1 ? tr('Tomorrow') : tr('{n} days to go', { n }), ready: it.kind === 'trip' || it.kind === 'flight' ? 'Make a packing list' : it.race ? 'Open your training plan' : null }; };
export const isBig = (it) => it.countdown || it.kind === 'trip' || it.kind === 'flight';
// the one button on an event's card (CR-20): the job the event asks for
export function mainAction(it, { now = 0, today } = {}) {
  if (it.src === 'task' || it.src === 'chore') return { id: 'done', label: it.done ? 'Not done' : 'Mark done', icon: 'check', app: it.src === 'task' ? 'todo' : 'chores' };
  if (it.src === 'routine') return { id: 'app', label: 'Open in Schedule', icon: 'external-link', app: 'schedule' };
  if (it.src === 'deadline') return { id: 'app', label: 'Open in ' + (it.app === 'budget' ? 'Budget' : 'its app'), icon: 'external-link', app: it.app || 'budget' };
  if (it.link) { const soon = it.date === today && it.t != null && it.t - now <= 10 && it.t + (it.dur || 60) > now; return { id: 'join', label: 'Join', icon: 'video', url: it.link, soon }; }
  if (it.workout) return { id: 'app', label: 'Start workout', icon: 'dumbbell', app: 'training' };
  if (it.list) return { id: 'app', label: 'Open the list', icon: 'list', app: 'todo' };
  if (it.place && it.t != null) return { id: 'map', label: 'Directions', icon: 'map-pin' };
  return null;
}
export const joinWindow = (it, today, now) => !!it.link && it.date === today && it.t != null && now >= it.t - 10 && now < it.t + (it.dur || 60);
export { ym, toMin };
