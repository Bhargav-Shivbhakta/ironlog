// Due when the room needs it (rating 2026-12-23, Chores gap 4: Tody, Sweepy): a chore set to dueBy 'room' has no fixed date. It comes due on the first
// day its room's meter falls to "Due" (half way: extras.js roomMeter), and is late from the day it fell there; never before the day after it was last done.
// The room meter itself lives here (intervalDays, cleanOf) so the board (and the Today peek) can work the dates out; extras.js re-exports it.
import { addDays, daysBetween } from '../time/civil.js';
import { CFG } from './config.js';

export const DEFAULT_MINUTES = CFG.defaultMinutes;
export function intervalDays(c) {
  if (c.freqType === 'daily') return 1;
  if (c.freqType === 'everyNDays') return Math.max(1, Number(c.freqDays) || 1);
  if (c.freqType === 'specificDays' && (c.days || []).length) return Math.max(1, 7 / c.days.length);
  return null;
}
export function cleanOf(c, today) {          // 1 = just done, 0.5 = due today, 0 = twice as long as it should
  const iv = intervalDays(c); if (!iv) return null;
  const age = c.lastCompleted ? daysBetween(c.lastCompleted, today) : iv * 1.5;
  return Math.max(0, Math.min(1, 1 - age / (2 * iv)));
}
export const roomOf = (c) => c.room || c.category || 'Home';
// the room's level on a day: each chore's cleanness weighted by its minutes
export function roomLevel(list, day, minutes = DEFAULT_MINUTES) {
  let tot = 0, sum = 0; for (const c of list) { const v = cleanOf(c, day); if (v == null) continue; const w = c.estimatedMinutes || minutes; tot += w; sum += v * w; }
  return tot ? sum / tot : null;
}
// chores -> Map(id -> due date) for the chores due by their room. Looks 90 days back and ahead.
export function needDates(chores, today) {
  const out = new Map(), rooms = new Map();
  for (const c of chores) { if (c.deleted) continue; const k = roomOf(c); (rooms.get(k) || rooms.set(k, []).get(k)).push(c); }
  for (const c of chores) {
    if (c.dueBy !== 'room' || c.freqType === 'asNeeded') continue;
    const list = rooms.get(roomOf(c)), low = (d) => { const v = roomLevel(list, d); return v != null && v < 0.5; }, floor = c.lastCompleted ? addDays(c.lastCompleted, 1) : null;
    let due = null;
    if (low(today)) { due = today; for (let k = 1; k <= 90 && low(addDays(today, -k)); k++) due = addDays(today, -k); }        // when it fell to "Due"
    else for (let k = 1; k <= 90; k++) { if (low(addDays(today, k))) { due = addDays(today, k); break; } }
    if (!due) due = addDays(today, 90);
    if (floor && due < floor) due = floor;
    out.set(c.id, due);
  }
  return out;
}
