// Alarm records and "when does it ring next". Ported from apps/clock.html (nextUpcomingAlarm, checkAlarms, alarmRowHtml's rules) and made zone-safe:
// an alarm is a wall-clock time ("07:30") in a zone (the device's, or the one it follows when Travel mode is on) on chosen weekdays; no days = once.
import { addDays, weekday, zonedToEpoch, toZone, deviceZone } from '../time/civil.js';
import { CFG } from './config.js';
import { parseTime, daysText, presetOf, toMin, PRESETS, DAYN } from './time.js';
import { SOUND_IDS } from './sounds.js';

const clean = (s, n) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, n);
// form -> a stored alarm, or {error, message}. The live record is {id, time, label, days, sound, on}; the rest is optional and old records read the same.
export function normalise(f, old = {}) {
  const time = parseTime(f.time != null ? f.time : old.time); if (!time) return { error: 'time', message: 'Enter a time like 6:30 or 18:45' };
  const days = [...new Set((f.days != null ? f.days : old.days || []).map(Number).filter((d) => d >= 0 && d <= 6))].sort((a, b) => a - b);
  const sound = ['own', ...SOUND_IDS].includes(f.sound != null ? f.sound : old.sound) ? (f.sound != null ? f.sound : old.sound) : 'chime';
  const a = { ...old, id: old.id || f.id, time, label: clean(f.label != null ? f.label : old.label, CFG.alarm.labelMax), days, sound, on: f.on != null ? !!f.on : old.on != null ? !!old.on : true };
  if (f.snoozeMax !== undefined) f = { ...f, snoozeMax: SNOOZE_MAX.includes(+f.snoozeMax) ? +f.snoozeMax : null };
  if (f.pre !== undefined) f = { ...f, pre: CFG.alarm.pre.includes(+f.pre) ? +f.pre : null };
  if (f.code !== undefined && f.code != null) f = { ...f, code: String(f.code).replace(/\s+/g, '').slice(0, 64) || null };
  if (f.nag !== undefined) f = { ...f, nag: CFG.alarm.nag.includes(+f.nag) ? +f.nag : null };
  for (const k of ['tz', 'ramp', 'link', 'snooze', 'mission', 'snoozeMax', 'brief', 'pre', 'nag', 'code']) if (f[k] !== undefined) { if (f[k] == null || f[k] === false || f[k] === '') delete a[k]; else a[k] = f[k]; }
  if (a.tz && !/^[A-Za-z_]+(\/[A-Za-z0-9_+-]+)+$|^UTC$/.test(a.tz)) delete a.tz;
  return { alarm: a };
}
export const isOnce = (a) => !a.days || !a.days.length;
export const occursOn = (a, date) => (isOnce(a) || a.days.includes(weekday(date))) && !(a.skip || []).includes(date);

// The next time it rings after `now` (ms): the first of the next 8 days whose time is still ahead, on a chosen weekday (live: addDays 0..7).
export function nextOccurrence(a, now, zone = deviceZone()) {
  const tz = a.tz || zone, today = toZone(now, tz).date;
  for (let k = 0; k < 8; k++) {
    const date = addDays(today, k), ms = zonedToEpoch(date, a.time, tz);
    if (ms <= now || !occursOn(a, date)) continue;
    return { ms, date, tz };
  }
  return null;
}
// a snooze rings first when it is sooner
export function nextRing(a, now, zone) {
  const o = a.on ? nextOccurrence(a, now, zone) : null, s = a.on && a.snoozedUntil > now ? { ms: a.snoozedUntil, date: toZone(a.snoozedUntil, a.tz || zone || deviceZone()).date, snooze: true } : null;
  return s && (!o || s.ms < o.ms) ? s : o;
}
export function nextAlarm(alarms, now, zone) {
  let best = null;
  for (const a of alarms || []) { if (!a.on || a.deleted) continue; const o = nextRing(a, now, zone); if (o && (!best || o.ms - now < best.diff)) best = { alarm: a, ...o, diff: o.ms - now }; }
  return best;
}
export const byNext = (alarms, now, zone) => [...alarms].sort((a, b) => { if (!!a.on !== !!b.on) return a.on ? -1 : 1; const x = nextRing(a, now, zone), y = nextRing(b, now, zone); return (x ? x.ms : Infinity) - (y ? y.ms : Infinity); });
export const byTime = (alarms) => [...alarms].sort((a, b) => (a.time < b.time ? -1 : a.time > b.time ? 1 : 0));
// "today", "tomorrow" or a weekday short name, in the zone
export function whenWord(ms, now, zone = deviceZone()) {
  const a = toZone(ms, zone).date, t = toZone(now, zone).date;
  if (a === t) return 'today'; if (a === addDays(t, 1)) return 'tomorrow'; return DAYN[weekday(a)];
}
// "in 3h 5m": the live card text, with the minute that rounds up to 60 carried into the hour
export function relText(diff) { let h = Math.floor(diff / 3600000), m = Math.round((diff % 3600000) / 60000); if (m === 60) { h += 1; m = 0; } return 'in ' + h + 'h ' + m + 'm'; }
export const nextText = (n, now, zone, short = false) => (n ? (short ? '' : 'Alarm ') + whenWord(n.ms, now, zone) + ' ' + n.alarm.time : 'No alarms on');
export const rowText = (a) => (a.label || 'Alarm') + ' \u00b7 ' + daysText(a.days || []) + (a.skip && a.skip.length ? ' \u00b7 skips ' + a.skip.length : '');
// turn off a once-alarm after it rang (live: hubTurnOffOneTimeAlarm)
// Snooze limit (rating gap 7): no limit, or 1, 2 or 3 snoozes; the count starts again when it is stopped or rings fresh the next time
export const SNOOZE_MAX = [1, 2, 3];
export const snoozesLeft = (a) => (a && a.snoozeMax ? Math.max(0, a.snoozeMax - (a.snoozes || 0)) : Infinity);
export const canSnooze = (a) => snoozesLeft(a) > 0;
export const snoozeLeftText = (a) => { const n = snoozesLeft(a); return n === Infinity ? '' : n === 0 ? 'No snoozes left' : n === 1 ? '1 snooze left' : n + ' snoozes left'; };
// Ring again until stopped (rating gap 7): when it rings and nobody stops it, it rings again in `nag` minutes, at most CFG.alarm.nagTimes times
export const nagNext = (a, at) => (a && a.nag && (a.nags || 0) < CFG.alarm.nagTimes ? { ...a, on: true, snoozedUntil: at + a.nag * 60000, nags: (a.nags || 0) + 1 } : null);
export const clearNags = (a) => { if (!a || !a.nags) return a; const w = { ...a }; delete w.nags; return w; };
export const clearSnoozes = (a) => { if (!a || !a.snoozes) return a; const w = { ...a }; delete w.snoozes; return w; };
export const afterRing = (a) => (isOnce(a) ? { ...a, on: false, snoozedUntil: undefined } : { ...a, snoozedUntil: undefined });
export { presetOf, PRESETS, toMin };
