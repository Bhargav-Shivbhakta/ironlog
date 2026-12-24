// Wake and bedtime from tomorrow's first block. Plain arithmetic, no medical wording: a goal is the person's own number, never advice about health.
import { CFG } from './config.js';
import { toMin, fromMin, DAYL } from './time.js';
import { addDays, weekday } from '../time/civil.js';

export const clampSleep = (s = {}) => { const S = CFG.sleep, n = (v, lo, hi, d) => { const x = +v; return Number.isFinite(x) && x >= lo && x <= hi ? x : d; }; return { goalHours: n(s.goalHours, S.minHours, S.maxHours, S.goalHours), getReadyMin: Math.round(n(s.getReadyMin, 0, 240, S.getReadyMin)), windDownMin: Math.round(n(s.windDownMin, 5, 120, S.windDownMin)), warmupMin: Math.round(n(s.warmupMin, 0, 120, 0)) }; };
// the first block of a day that is not a sleep block, from the Schedule port: [{id, start 'HH:MM', end, activity, category}]
export function firstBlock(blocks) {
  const ok = (blocks || []).filter((b) => b.start && !(b.category === 'sleep' || /^sleep$/i.test(b.activity || '')) && toMin(b.start) >= 270).sort((a, b) => toMin(a.start) - toMin(b.start));
  return ok[0] ? { id: ok[0].id, start: ok[0].start, title: ok[0].activity || ok[0].title || '' } : null;
}
// wake = first start - time to get ready - warm-up (a workout day starts earlier). Never the day before: a start at 00:30 gives no plan.
export function suggestWake({ first, workout = null, sleep = {} }) {
  if (!first) return null; const s = clampSleep(sleep), warm = workout ? Math.max(workout.warmupMin || 0, s.warmupMin) : 0, start = toMin(first.start), at = start - s.getReadyMin - warm;
  if (at < 0) return null; const time = fromMin(at);
  return { time, start: first.start, title: first.title, workout: workout ? workout.title || 'workout' : null, warmupMin: warm, why: 'Tomorrow starts at ' + first.start + (first.title ? ' with ' + first.title : '') + (warm ? '. A ' + warm + ' min warm-up comes first.' : '.') };
}
// bedtime = wake - the sleep goal (the person's own number); the nudge comes wind-down minutes earlier
export function bedtimeFor(wake, sleep = {}) { const s = clampSleep(sleep), bed = fromMin(toMin(wake) - Math.round(s.goalHours * 60)), nudge = fromMin(toMin(bed) - s.windDownMin); return { bed, nudge, goalHours: s.goalHours }; }
export function plan({ date, first, workout, sleep }) {
  const w = suggestWake({ first, workout, sleep }); if (!w) return null; const b = bedtimeFor(w.time, sleep);
  return { date, wake: w.time, bed: b.bed, nudge: b.nudge, goalHours: b.goalHours, why: w.why, title: w.title, workout: w.workout, text: 'Bedtime in ' + clampSleep(sleep).windDownMin + ' minutes. ' + w.why.replace(/^Tomorrow starts/, 'Tomorrow starts') };
}
// hours between a bedtime and a wake time, across midnight
export const hoursBetween = (bed, wake) => { const d = toMin(wake) - toMin(bed); return Math.round(((d <= 0 ? d + 1440 : d) / 60) * 10) / 10; };
// a night: from a "going to bed" tap and the alarm stopped (or a time typed, or the Health bridge)
export function night(date, { bed, wake, hours, source = 'manual' }) { const h = hours != null ? +hours : bed && wake ? hoursBetween(bed, wake) : null; return h != null && h >= 1 && h <= 16 ? { date, bed: bed || null, wake: wake || null, hours: Math.round(h * 10) / 10, source } : null; }
export const mergeNight = (log, n, cap = 120) => (n ? { ...Object.fromEntries(Object.entries(log || {}).sort().slice(-(cap - 1))), [n.date]: n } : log || {});
export function recent(log, today, n = 14) { const out = []; for (let i = n - 1; i >= 0; i--) { const d = addDays(today, -i), x = (log || {})[d]; out.push({ date: d, weekday: weekday(d), hours: x ? x.hours : null, source: x ? x.source : null }); } return out; }
export const average = (log, today, n = 7) => { const v = recent(log, today, n).filter((x) => x.hours != null); return v.length ? { hours: Math.round((v.reduce((s, x) => s + x.hours, 0) / v.length) * 10) / 10, n: v.length } : null; };
export const dayName = (date) => DAYL[weekday(date)];

// Bedtime mode (rating gap 6): a dim screen kept awake and a sound that stops by itself. Pure: the screen keeps {sound, until}; nothing is stored.
export const NIGHT_LENGTHS = [15, 30, 60, 0];                       // minutes; 0 = until the next reminder (at most 10 hours)
export function nightPlan({ sound = '', minutes = 30, now, nextMs = null }) {
  if (!sound) return { sound: '', until: 0 };
  const cap = now + 10 * 3600000, until = minutes ? now + minutes * 60000 : Math.min(nextMs && nextMs > now ? nextMs : cap, cap);
  return { sound, until, minutes };
}
export const nightOn = (n, now) => !!(n && n.sound && n.until > now);
export const nightLeftMin = (n, now) => (nightOn(n, now) ? Math.ceil((n.until - now) / 60000) : 0);
