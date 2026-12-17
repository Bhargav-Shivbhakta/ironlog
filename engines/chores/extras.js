// Smaller features from chores-ten: vacation hold, room cleanliness meter, learned time estimate, heavy-day shift, supplies for Grocery.
import { addDays, daysBetween } from '../time/civil.js';
import { CFG } from './config.js';
import { nextDueFor, statusFor } from './rules.js';

// ---- vacation hold: {from, to}. Pass it as sync.hold and every list, reminder and plan leaves the chores alone (rules.js holdStatus). ----
export const onHold = (hold, date) => !!hold && !!hold.from && !!hold.to && date >= hold.from && date <= hold.to;
export function validHold(from, to, today) {
  if (!from || !to) return { error: 'Pick both dates' };
  if (to < from) return { error: 'The end is before the start' };
  if (to < today) return { error: 'That break is already over' };
  return { hold: { from, to } };
}
// trips from Calendar [{from,to,title}] longer than a day, overlapping nothing already held: the Ask rule's proposal
export const holdFromTrips = (trips, hold, today) => trips.filter((t) => t.to >= today && daysBetween(t.from, t.to) >= 1 && !(hold && hold.from <= t.to && t.from <= hold.to)).sort((a, b) => a.from.localeCompare(b.from))[0] || null;

// ---- room meter: each room fades from clean to due as the days pass; "do the kitchen next" ----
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
export function roomMeter(chores, today) {
  const rooms = new Map();
  for (const c of chores) { const v = cleanOf(c, today); if (v == null) continue; const k = c.room || c.category || 'Home'; (rooms.get(k) || rooms.set(k, []).get(k)).push({ c, v }); }
  const out = [...rooms].map(([name, list]) => {
    const w = (x) => x.c.estimatedMinutes || CFG.defaultMinutes, tot = list.reduce((s, x) => s + w(x), 0), level = list.reduce((s, x) => s + x.v * w(x), 0) / tot;
    const worst = list.slice().sort((a, b) => a.v - b.v || a.c.id.localeCompare(b.c.id))[0];
    return { name, level: Math.round(level * 100) / 100, label: level >= 0.75 ? 'Fresh' : level >= 0.5 ? 'Fine' : level >= 0.25 ? 'Due' : 'Overdue', next: worst.c.id, count: list.length };
  }).sort((a, b) => a.level - b.level || a.name.localeCompare(b.name));
  return { rooms: out, doNext: out[0] || null };
}

// ---- time estimate that learns: the median of the last real durations (took, minutes) once there are enough ----
export function learnedMinutes(chore, history) {
  const runs = history.filter((h) => !h.kind && h.choreId === chore.id && h.took > 0).sort((a, b) => b.date.localeCompare(a.date)).slice(0, CFG.learn.window).map((h) => h.took);
  if (runs.length < CFG.learn.minRuns) return null;
  const s = runs.slice().sort((a, b) => a - b), mid = s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2, cur = chore.estimatedMinutes || CFG.defaultMinutes;
  const m = Math.max(1, Math.round(mid / 5) * 5 || 1);
  return Math.abs(m - cur) / cur >= 0.2 && m !== cur ? { minutes: m, from: cur, runs: runs.length } : null;
}

// ---- heavy day: after hard training, your biggest jobs due today are offered to your partner (an offer, never a silent move) ----
export function heavyDayShift(chores, { who, partner, today, sync, max = 2 }) {
  const mine = chores.filter((c) => (c.assignedTo || []).length === 1 && c.assignedTo[0] === who && !c.passedBy && ['today', 'overdue'].indexOf(statusFor(c, today, sync)) !== -1 && c.lastCompleted !== today);
  const heavy = mine.filter((c) => (c.effort || 2) >= 3 || (c.estimatedMinutes || CFG.defaultMinutes) >= 20).sort((a, b) => (b.estimatedMinutes || 0) * (b.effort || 2) - (a.estimatedMinutes || 0) * (a.effort || 2) || a.id.localeCompare(b.id)).slice(0, max);
  return heavy.map((c) => ({ choreId: c.id, to: partner }));
}

// ---- supplies: the lines to add to Grocery (names not already on the list) ----
export const suppliesOf = (c) => (Array.isArray(c.suppliesList) ? c.suppliesList : String(c.supplies || '').split(/,| and /).map((s) => s.trim()).filter(Boolean));
export function groceryLines(chores, ids, onList = []) {
  const have = new Set(onList.map((x) => String(x).toLowerCase())), out = [];
  for (const id of ids) { const c = chores.find((x) => x.id === id); if (c) for (const s of suppliesOf(c)) if (!have.has(s.toLowerCase())) { have.add(s.toLowerCase()); out.push(s); } }
  return out;
}
void addDays; void nextDueFor;
