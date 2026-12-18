// The activity log (alarms rung, timers finished, focus sessions, sleep): newest first. Ported from apps/clock.html (logHistory, renderHistoryPanel).
// Kept to 200 entries in the settings document (DATA-MODEL); focus minutes also live, uncapped, in `focusSessions`, so the totals below never lose them.
import { toZone, deviceZone } from '../time/civil.js';
import { CFG } from './config.js';
import { DAYL, MONL, DAYN, label as timeLabel } from './time.js';
export const TYPES = ['alarm', 'timer', 'focus', 'snooze', 'sleep'];
export function log(list, type, title, meta, at) { return [{ type, title: String(title == null ? '' : title).slice(0, 80), meta: String(meta == null ? '' : meta).slice(0, 120), at }, ...(list || [])].slice(0, CFG.history.cap); }
export const remove = (list, at) => (list || []).filter((h) => h.at !== at);
// the three tiles of the History tab
export function totals(list, focusMinutes) { const n = (t) => (list || []).filter((h) => h.type === t).length; return { focusMin: focusMinutes, timers: n('timer'), alarms: n('alarm') }; }
// grouped by day with its time, in the zone: [{day: 'Monday, Dec 14', items: [{...entry, time}]}]
export function groups(list, zone = deviceZone(), use24 = true) {
  const out = [], idx = {};
  for (const h of list || []) {
    const ms = typeof h.at === 'number' ? h.at : Date.parse(h.at), z = toZone(Number.isFinite(ms) ? ms : 0, zone), [y, m, d] = z.date.split('-').map(Number);
    const day = DAYL[z.weekday] + ', ' + MONL[m - 1].slice(0, 3) + ' ' + d; if (!idx[day]) { idx[day] = { day, items: [] }; out.push(idx[day]); }
    const tl = /^\d{1,2}:\d{2}$/, title = tl.test(h.title) ? timeLabel(h.title.padStart(5, '0'), use24) : h.title, meta = !h.meta || tl.test(h.meta) || h.meta === h.title ? '' : h.meta;   // a time as the name or the note is not repeated beside the time
    idx[day].items.push({ ...h, title, meta, time: timeLabel(z.time, use24) });
  }
  return out;
}
export const dayShort = (date, weekday) => DAYN[weekday] + ' ' + date.slice(8);
