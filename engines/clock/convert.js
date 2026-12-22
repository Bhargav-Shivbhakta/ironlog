// Time-zone converter: a wall-clock time on a date in the home zone, seen in each city. Pure.
import { toZone, zonedToEpoch, daysBetween, isKey } from '../time/civil.js';
import { parseTime, toMin } from './time.js';
import { CFG } from './config.js';

export function convert({ date, time, home, cities = [] }) {
  const t = parseTime(time); if (!t || !isKey(date)) return null;
  const ms = zonedToEpoch(date, t, home);
  return cities.map((c) => { const z = toZone(ms, c.tz), m = toMin(z.time); return { id: c.id, label: c.label, time: z.time, date: z.date, dayDiff: daysBetween(date, z.date), night: z.hour < CFG.night.to || z.hour >= CFG.night.from, callOk: m >= CFG.call.from && m < CFG.call.to }; });
}
