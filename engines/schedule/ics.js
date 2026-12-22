// Export a day, a week or everything as an .ics file (S-29) and the whole plan as JSON (S-30). Times stay "floating" (the wall clock where you are) unless an item has a zone.
import { toMin, isoOf } from './clock.js';
import { addDays } from '../time/civil.js';
import { BRAND } from '../../core/brand.js';
const esc = (s) => String(s == null ? '' : s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
const fold = (l) => { const out = []; let s = l; while (s.length > 74) { out.push(s.slice(0, 74)); s = ' ' + s.slice(74); } out.push(s); return out.join('\r\n'); };
const stamp = (date, m) => date.replace(/-/g, '') + 'T' + String(Math.floor(m / 60) % 24).padStart(2, '0') + String(m % 60).padStart(2, '0') + '00';
const RR = { daily: 'DAILY', weekly: 'WEEKLY', monthly: 'MONTHLY', yearly: 'YEARLY' };
// items: [{id, date, title, start:'HH:MM', end, location, notes, repeat:{type, until}, tz}] (all-day when no start)
export function toIcs(items, { name = 'Schedule', now = new Date('2026-01-01T00:00:00Z') } = {}) {
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', `PRODID:-//${BRAND.name}//Schedule//EN`, 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:' + esc(name)], st = isoOf(now.getTime()).replace(/[-:]/g, '').replace(/\.\d+/, '');
  for (const it of items) {
    L.push('BEGIN:VEVENT', 'UID:' + esc(it.id || it.date + it.title) + '@homehub', 'DTSTAMP:' + st);
    if (it.start) { const s = toMin(it.start), e = it.end ? toMin(it.end) : s + 30, z = it.tz ? ';TZID=' + it.tz : ''; L.push('DTSTART' + z + ':' + stamp(it.date, s), 'DTEND' + z + ':' + (e > s ? stamp(it.date, e) : stamp(addDays(it.date, 1), e))); }
    else L.push('DTSTART;VALUE=DATE:' + it.date.replace(/-/g, ''), 'DTEND;VALUE=DATE:' + addDays(it.date, 1).replace(/-/g, ''));
    L.push('SUMMARY:' + esc(it.title)); if (it.location) L.push('LOCATION:' + esc(it.location)); if (it.notes) L.push('DESCRIPTION:' + esc(it.notes));
    if (it.repeat && RR[it.repeat.type]) L.push('RRULE:FREQ=' + RR[it.repeat.type] + (it.repeat.until ? ';UNTIL=' + it.repeat.until.replace(/-/g, '') + 'T235959' : ''));
    L.push('END:VEVENT');
  }
  L.push('END:VCALENDAR'); return L.map(fold).join('\r\n') + '\r\n';
}
// the JSON backup of the plan: routines, categories, events, ticks. Pure; the engine fills it from the store.
export const toJson = (data) => JSON.stringify({ app: 'schedule', version: 1, ...data }, null, 1);
export function fromJson(text) {
  let o; try { o = JSON.parse(text); } catch { return { error: 'That file is not a Schedule backup.' }; }
  if (!o || o.app !== 'schedule' || !o.version) return { error: 'That file is not a Schedule backup.' };
  return { ok: true, routines: o.routines || {}, events: Array.isArray(o.events) ? o.events : [], categories: o.categories || {}, ticks: Array.isArray(o.ticks) ? o.ticks : [] };
}
