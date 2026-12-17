// Plan settings around the schedule: start-date override, Period-mode set, hidden exercises, warm-up ticks, units per exercise, tile order.
// Pure functions: state in -> new state out (the live code mutated globals). Ports of gym/index.html (see each comment).
import { addDays, daysBetween } from '../time/civil.js';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
// fmtHuman: "Jun 15, 2026" (en-US short month)
export const fmtHuman = (key) => { const [y, m, d] = key.split('-').map(Number); return MONTHS[m - 1] + ' ' + d + ', ' + y; };

// ---- start date (TRN-030/221): applyStartDateOverride. orig: the profile as shipped {program:{startDate,endDate}, phases?}; cur: {heroText?, name}
// -> the fields the live code rewrote. Everything shifts by the same number of days.
export function shiftProgram(orig, newStart, cur = {}) {
  const delta = daysBetween(orig.program.startDate, newStart), startDate = newStart, endDate = addDays(orig.program.endDate, delta);
  const out = { startDate, endDate };
  const rangeLong = fmtHuman(startDate).replace(',', '') + ' → ' + fmtHuman(endDate).replace(',', '');
  if (orig.phases) {
    out.phases = orig.phases.map((ph) => ({ ...ph, start: addDays(ph.start, delta), end: addDays(ph.end, delta) }));
    out.heroText = (cur.heroText || '').replace(/\d{1,2} \w{3} \d{4} → \d{1,2} \w{3} \d{4}/, rangeLong);
  } else out.heroEyebrow = fmtHuman(startDate) + ' → ' + fmtHuman(endDate);
  const short = (k) => fmtHuman(k).replace(', 2026', '').replace(', 2027', '');
  out.tagline = short(startDate) + ' → ' + short(endDate);
  out.brandB2 = (cur.name || '') + ' · ' + out.tagline;
  return out;
}
export const startOverrideDate = (doc) => (doc && doc.date) || null;   // getStartOverride: the saved date or null

// ---- Period mode (TRN-061/084): activeWorkoutSetFor and the cardio note under a Period day ----
export const workoutSetFor = (mode, profile, planWorkouts) => (mode === 'period' ? profile.periodWorkouts : planWorkouts);
export const periodCardioNote = (profile, dayKey) => (profile.periodCardio ? profile.periodCardio[dayKey] : '');
export const periodDays = (profile) => Object.keys(profile.periodWorkouts || {});
export const hasPeriodMode = (profile) => !!profile.periodWorkouts;

// ---- hidden exercises (TRN-081): {perm:{day:[id]}, once:{date:[{day,id}]}} ----
export const emptyRemovals = () => ({ perm: {}, once: {} });
// loadExerciseRemovals: tolerate a missing doc, drop "just this day" entries older than 120 days
export function normalizeRemovals(v, today) {
  const out = { perm: { ...((v && v.perm) || {}) }, once: { ...((v && v.once) || {}) } }, cut = addDays(today, -120);
  for (const k of Object.keys(out.once)) if (k < cut) delete out.once[k];
  return out;
}
export const hiddenFor = (rem, id, dayKey, date) => ((rem.perm[dayKey] || []).includes(id)) || ((rem.once[date] || []).some((x) => x.day === dayKey && x.id === id));
export const visibleExercises = (rem, list, dayKey, date) => (list || []).filter((e) => !hiddenFor(rem, e.id, dayKey, date));
// "Just for this date" / "From this workout for good" (openRemoveExercise)
export const removeOnce = (rem, date, dayKey, id) => ({ ...rem, once: { ...rem.once, [date]: [...(rem.once[date] || []), { day: dayKey, id }] } });
export const removePerm = (rem, dayKey, id) => { const l = rem.perm[dayKey] || []; return { ...rem, perm: { ...rem.perm, [dayKey]: l.includes(id) ? l : [...l, id] } }; };
// the "Restore" link under the list: un-hide every currently hidden exercise of that day/date
export function restoreHidden(rem, date, dayKey, ids) {
  const perm = { ...rem.perm }, once = { ...rem.once };
  for (const id of ids) {
    perm[dayKey] = (perm[dayKey] || []).filter((x) => x !== id);
    if (once[date]) once[date] = once[date].filter((x) => !(x.day === dayKey && x.id === id));
  }
  return { perm, once };
}
export const hiddenHere = (rem, set, dayKey, date) => ((set || {})[dayKey] || []).filter((e) => hiddenFor(rem, e.id, dayKey, date));
export const hiddenText = (n) => n + ' exercise' + (n === 1 ? '' : 's') + ' removed from this workout';

// ---- warm-up ticks (TRN-082): saveWarmup. cache {date:{done:[ids]}}; empty ticks delete the date; dates older than 150 days drop ----
export function setWarmup(cache, date, done, today) {
  const out = { ...(cache || {}) }, cut = addDays(today, -150);
  if (done.length) out[date] = { done }; else delete out[date];
  for (const k of Object.keys(out)) if (k < cut) delete out[k];
  return out;
}
export const warmupDone = (cache, date) => new Set(((cache || {})[date] || {}).done || []);

// ---- units per exercise (TRN-070): unitForExercise / setUnitForExercise ----
export const unitOf = (byId, exId, profileUnit) => (byId && byId[exId]) || profileUnit;
export const withUnit = (byId, exId, unit) => ({ ...(byId || {}), [exId]: unit });

// ---- tile order (TRN-076): saved per mode + day; applyExerciseOrder; the drag drop move ----
export const orderKey = (mode, dayKey) => mode + ':' + dayKey;
export function applyOrder(byKey, key, list) {
  const order = (byKey && byKey[key]) || null;
  if (!order) return list;
  const byId = {}; list.forEach((e) => { byId[e.id] = e; });
  const ordered = order.map((id) => byId[id]).filter(Boolean);
  list.forEach((e) => { if (!order.includes(e.id)) ordered.push(e); });
  return ordered;
}
// ids: the current tile order; drop the dragged tile on the top or bottom half of the target tile -> the new id list (null = no change)
export function moveTile(ids, draggedId, targetId, topHalf) {
  if (targetId === draggedId || !ids.includes(draggedId) || !ids.includes(targetId)) return null;
  const out = ids.slice(); out.splice(out.indexOf(draggedId), 1);
  const to = out.indexOf(targetId); out.splice(topHalf ? to : to + 1, 0, draggedId);
  return out;
}
// saveExerciseOrder: the saved map after one list is stored
export const withOrder = (byKey, key, ids) => ({ ...(byKey || {}), [key]: ids });
