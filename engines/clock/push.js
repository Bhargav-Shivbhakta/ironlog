// The reminders plan: what the SERVER must ring when this app is closed (functions/README.md "push": one `reminders` record per thing, fired by a Cloud Task,
// sent by FCM or web push, quiet hours skipped unless `urgent`). Pure: from the alarms, timers, focus and bedtime it builds the list of records, and a diff against
// what is already stored. Honest limit: this is a notification, not an alarm (silent mode and Focus can hide it); the native app is the real alarm (native/ios).
import { addDays, toZone, zonedToEpoch, deviceZone, weekday } from '../time/civil.js';
import { CFG } from './config.js';
import { occursOn, isOnce, nextOccurrence } from './alarms.js';
import { toMin, fromMin } from './time.js';

export const offsetMin = (ms, tz) => { const z = toZone(ms, tz), [y, m, d] = z.date.split('-').map(Number); return Math.round((Date.UTC(y, m - 1, d, z.hour, z.minute) - Math.floor(ms / 60000) * 60000) / 60000); };
export const dstSoon = (now, tz, days = 14) => offsetMin(now, tz) !== offsetMin(now + days * 86400000, tz) || offsetMin(now, tz) !== offsetMin(now + 7 * 86400000, tz);
const rec = (id, kind, sourceId, fireAt, title, body, extra = {}) => ({ id, door: CFG.reminders.door, link: CFG.reminders.link, sourceKind: kind, sourceId, fireAt, title, body, state: 'pending', urgent: true, ...extra });
const first = (a, dow, now, tz) => { const today = toZone(now, tz).date; for (let k = 0; k < 8; k++) { const d = addDays(today, k), ms = zonedToEpoch(d, a.time, tz); if (ms > now && weekday(d) === dow) return { ms, date: d }; } return null; };

// -> records for one alarm
export function forAlarm(a, now, zone = deviceZone(), o = {}) {
  if (!a.on || a.deleted) return [];
  const tz = a.tz || zone, title = a.label || 'Reminder', body = 'It is ' + a.time + '.', extra = { tz, snoozeMin: o.snoozeMin || CFG.snooze.fallback, ...(o.actions === false ? {} : { actions: ['stop', 'snooze'] }) };
  const horizon = Array.from({ length: CFG.reminders.horizonDays }, (_, k) => addDays(toZone(now, tz).date, k));
  const simple = tz === zone && !dstSoon(now, tz) && !horizon.some((d) => (a.skip || []).includes(d));
  if (!simple) return horizon.filter((d) => occursOn(a, d) && zonedToEpoch(d, a.time, tz) > now).map((d) => rec(`alm-${a.id}-${d}`, 'alarms', a.id, zonedToEpoch(d, a.time, tz), title, body, extra));
  if (isOnce(a) || a.days.length === 7) { const n = nextOccurrence(a, now, zone); return n ? [rec(`alm-${a.id}-${isOnce(a) ? 'o' : 'd'}`, 'alarms', a.id, n.ms, title, body, isOnce(a) ? extra : { ...extra, repeat: { freq: 'daily', interval: 1 } })] : []; }
  return a.days.map((dw) => { const n = first(a, dw, now, tz); return n ? rec(`alm-${a.id}-${dw}`, 'alarms', a.id, n.ms, title, body, { ...extra, repeat: { freq: 'weekly', interval: 1 } }) : null; }).filter(Boolean);
}
export function planReminders({ alarms = [], timers = [], focus = null, bed = null, now, zone = deviceZone(), snoozeMin, actions = true }) {
  const out = [];
  for (const a of alarms) { out.push(...forAlarm(a, now, zone, { snoozeMin, actions })); if (a.on && !a.deleted && a.snoozedUntil > now) out.push(rec(`snz-${a.id}`, 'alarms', a.id, a.snoozedUntil, a.label || 'Reminder', 'Reminder snoozed.', { snoozeMin })); }
  for (const t of timers) if (t.run && t.endAt > now) out.push(rec(`tmr-${t.id}`, 'timers', t.id, t.endAt, t.name + ' is done', ''));
  if (focus && focus.phase !== 'idle' && !focus.paused && focus.endAt > now) out.push(rec('foc-live', 'focus', 'live', focus.endAt, focus.phase === 'work' ? 'Focus session done' : 'Break over', focus.phase === 'work' ? (focus.brk ? 'Time for a ' + focus.brk + '-minute break.' : 'Nice work.') : 'Ready for another round?'));
  if (bed && bed.on) { const n = (() => { const tz = zone, today = toZone(now, tz).date; for (let k = 0; k < 2; k++) { const ms = zonedToEpoch(addDays(today, k), bed.nudge, tz); if (ms > now) return ms; } return null; })(); if (n) out.push(rec('bed-d', 'sleep', 'bed', n, 'Bedtime soon', 'Time to wind down.', { repeat: { freq: 'daily', interval: 1 }, urgent: false })); }
  return out;
}
const same = (a, b) => a.fireAt === b.fireAt && a.title === b.title && a.body === b.body && JSON.stringify(a.repeat || null) === JSON.stringify(b.repeat || null) && a.state === 'pending';
// what to write and what to cancel, given the clock reminders that are stored
export function diff(existing, plan) {
  const have = new Map((existing || []).filter((r) => r.door === CFG.reminders.door && !r.deleted).map((r) => [r.id, r])), want = new Map(plan.map((r) => [r.id, r]));
  return { put: plan.filter((r) => !have.has(r.id) || !same(have.get(r.id), r)), cancel: [...have.values()].filter((r) => r.state === 'pending' && !want.has(r.id)).map((r) => r.id) };
}
// the lock-screen buttons (AUT-060): Stop turns the alarm's ring off, Snooze rings again in N minutes; both are plain data for the service worker
export const actionFor = (kind, sourceId, action, now, snoozeMin = CFG.snooze.fallback) => (action === 'snooze' ? { type: 'snooze', id: sourceId, until: now + snoozeMin * 60000, minutes: snoozeMin } : { type: 'stop', id: sourceId });
export { fromMin, toMin };
