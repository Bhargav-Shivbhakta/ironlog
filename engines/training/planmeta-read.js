// planmeta.js: the part that first-paint code needs, kept in its own file so a first paint does not carry the rest of the module (the original re-exports it).
import { addDays } from '../time/civil.js';
export const workoutSetFor = (mode, profile, planWorkouts) => (mode === 'period' ? profile.periodWorkouts : planWorkouts);
export const periodCardioNote = (profile, dayKey) => (profile.periodCardio ? profile.periodCardio[dayKey] : '');
export const hasPeriodMode = (profile) => !!profile.periodWorkouts;

export function normalizeRemovals(v, today) {
  const out = { perm: { ...((v && v.perm) || {}) }, once: { ...((v && v.once) || {}) } }, cut = addDays(today, -120);
  for (const k of Object.keys(out.once)) if (k < cut) delete out.once[k];
  return out;
}
export const warmupDone = (cache, date) => new Set(((cache || {})[date] || {}).done || []);

export const orderKey = (mode, dayKey) => mode + ':' + dayKey;
export function applyOrder(byKey, key, list) {
  const order = (byKey && byKey[key]) || null;
  if (!order) return list;
  const byId = {}; list.forEach((e) => { byId[e.id] = e; });
  const ordered = order.map((id) => byId[id]).filter(Boolean);
  list.forEach((e) => { if (!order.includes(e.id)) ordered.push(e); });
  return ordered;
}
