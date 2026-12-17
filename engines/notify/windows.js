// When the person should not be disturbed: quiet hours, a focus session, sleep. All answer one question: "is `ms` inside, and when does it end?"
import { toZone, addDays, zonedToEpoch } from '../time/civil.js';
import { toMin } from './config.js';

export const minuteOf = (ms, tz) => { const z = toZone(ms, tz); return z.hour * 60 + z.minute; };
// quiet = {on, from:'22:00', to:'07:00'} (may cross midnight) -> the instant it ends, or 0 when `ms` is outside
export function quietEnd(ms, q, tz) {
  if (!q || !q.on || !q.from || !q.to || q.from === q.to) return 0;
  const a = toMin(q.from), b = toMin(q.to), now = minuteOf(ms, tz), inside = a < b ? now >= a && now < b : now >= a || now < b;
  if (!inside) return 0;
  const day = toZone(ms, tz).date, nextDay = a < b || now >= a ? (a < b ? day : addDays(day, 1)) : day;   // wall-clock end, so a clock change inside the window is respected
  return zonedToEpoch(nextDay, q.to, tz);
}
// focus = the Clock engine's session ({phase, paused, endAt}); only a running work phase blocks
export const focusEnd = (ms, focus) => (focus && focus.phase === 'work' && !focus.paused && focus.endAt > ms ? focus.endAt : 0);
// sleep = {bed:'23:00', wake:'06:30'} from Clock/Schedule, or null when the person is not in a sleep plan
export const sleepEnd = (ms, sleep, tz) => (sleep && sleep.bed && sleep.wake ? quietEnd(ms, { on: true, from: sleep.bed, to: sleep.wake }, tz) : 0);
// the latest end among everything that blocks `ms`, with who blocks it; 0 = free
export function blocked(ms, { quiet, focus, sleep, tz }) {
  const list = [['quiet', quietEnd(ms, quiet, tz)], ['focus', focusEnd(ms, focus)], ['sleep', sleepEnd(ms, sleep, tz)]].filter((x) => x[0] && x[1]);
  if (!list.length) return null;
  list.sort((a, b) => b[1] - a[1]); return { until: list[0][1], by: list[0][0], all: list.map((x) => x[0]) };
}
