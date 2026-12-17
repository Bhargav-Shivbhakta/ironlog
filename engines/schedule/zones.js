// Time zones (S-21): an event can carry the zone it was made in; a block never does (a routine is "wall clock where you are").
// Everything goes through the Time engine's zone maths, so spring-forward, autumn and a flight across zones are right. Wall times that do not exist (the
// hour that is skipped) move forward by the gap; a time that happens twice means the first.
import { zonedToEpoch, toZone, addDays } from '../time/civil.js';

// an event {date, time:'HH:MM', tz} as seen in `viewerTz` -> {date, time}
export function inZone(date, time, fromTz, viewerTz) {
  if (!fromTz || !viewerTz || fromTz === viewerTz) return { date, time };
  const z = toZone(zonedToEpoch(date, time, fromTz), viewerTz); return { date: z.date, time: z.time };
}
// real minutes between two wall times in one zone (a 01:30 to 03:30 block on a spring-forward day is 60 minutes, on an autumn one 180)
export function elapsed(date, start, end, tz) {
  const a = zonedToEpoch(date, start, tz); let b = zonedToEpoch(date, end, tz);
  if (b <= a) { b = zonedToEpoch(addDays(date, 1), end, tz); }
  return Math.round((b - a) / 60000);
}
// a wall time that does not exist on that day (inside the skipped hour) as the time that really happens
export const exists = (date, time, tz) => toZone(zonedToEpoch(date, time, tz), tz).time === time;
export const normalise = (date, time, tz) => { const z = toZone(zonedToEpoch(date, time, tz), tz); return { date: z.date, time: z.time }; };
