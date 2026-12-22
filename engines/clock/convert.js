// Time-zone converter: a wall-clock time on a date in the home zone, seen in each city. Pure.
import { toZone, zonedToEpoch, daysBetween, isKey } from '../time/civil.js';
import { parseTime, toMin } from './time.js';
import { CFG } from './config.js';

export function convert({ date, time, home, cities = [] }) {
  const t = parseTime(time); if (!t || !isKey(date)) return null;
  const ms = zonedToEpoch(date, t, home);
  return cities.map((c) => { const z = toZone(ms, c.tz), m = toMin(z.time); return { id: c.id, label: c.label, time: z.time, date: z.date, dayDiff: daysBetween(date, z.date), night: z.hour < CFG.night.to || z.hour >= CFG.night.from, callOk: m >= CFG.call.from && m < CFG.call.to }; });
}

// "Good time to call": for the rest of my own calling day, when each city is in its calling hours. Times are mine (minutes of my day). A city with no such time is left out.
export function callTimes({ ms, home, cities = [] }) {
  const mine = toMin(toZone(ms, home).time), start = Math.max(mine, CFG.call.from), end = CFG.call.to, ok = (tz, at) => { const m = toMin(toZone(at, tz).time); return m >= CFG.call.from && m < CFG.call.to; };
  if (start >= end) return [];
  const out = [];
  for (const c of cities) {
    if (c.tz === home || toZone(ms, c.tz).time === toZone(ms, home).time) continue;      // somewhere on my own time needs no call hint
    let from = null, to = end;
    for (let m = start; m < end; m += 1) {
      const good = ok(c.tz, ms + (m - mine) * 60000);
      if (good && from === null) from = m; else if (!good && from !== null) { to = m; break; }
    }
    if (from !== null) out.push({ id: c.id, label: c.label, from, to, now: from === mine, allDay: from === start && to === end });
  }
  return out;
}
