// "Is something due?": the watcher that rings alarms, ported from the Hub watcher in assets/app.js (hubCheckAlarms) and Clock's own checkAlarms.
// Browsers slow timers in a background tab, so it looks at every minute since the last check (at most the last 10), never rings the same alarm+day+minute twice,
// and rings one alarm per call (the next call finds the next). Pure: the caller keeps `fired` and `lastCheck` and does the ringing.
import { toZone, deviceZone } from '../time/civil.js';
import { CFG } from './config.js';

export const fireKey = (a, date, time) => a.id + ':' + date + ':' + time;
export const snoozeKey = (a) => a.id + ':snooze:' + a.snoozedUntil;
// -> {fire: alarm|null, at: ms, key, lastCheck, snooze?}. `busy`: a ring is already showing: nothing new stacks on it (live), lastCheck stays.
export function checkDue(alarms, { now, lastCheck, fired = {}, zone = deviceZone(), busy = false }) {
  if (!(alarms || []).some((a) => !a.deleted)) return { fire: null, lastCheck: now };
  if (busy) return { fire: null, lastCheck };
  const from = Math.max(lastCheck, now - CFG.ring.catchUpMin * CFG.ring.minuteMs), start = Math.floor(from / CFG.ring.minuteMs) * CFG.ring.minuteMs;
  let best = null;
  for (let t = start; t <= now; t += CFG.ring.minuteMs) {
    for (const a of alarms) {
      if (!a.on || a.deleted) continue;
      const z = toZone(t, a.tz || zone), dow = z.weekday;
      if (a.days && a.days.length && !a.days.includes(dow)) continue;
      if (a.time !== z.time) continue;
      if ((a.skip || []).includes(z.date)) continue;
      const key = fireKey(a, z.date, a.time); if (fired[key]) continue;
      best = { fire: a, at: t, key, lastCheck: t }; break;
    }
    if (best) break;
  }
  for (const a of alarms) {                                                        // a snooze rings when its time comes, even if it falls between two minutes
    if (!a.on || a.deleted || !a.snoozedUntil || a.snoozedUntil > now || fired[snoozeKey(a)]) continue;
    if (!best || a.snoozedUntil < best.at) best = { fire: a, at: a.snoozedUntil, key: snoozeKey(a), lastCheck: Math.max(lastCheck, a.snoozedUntil), snooze: true };
  }
  return best || { fire: null, lastCheck: now };
}
// timers that have run out (live tickTimers); a timer rings once (`rang`)
export const dueTimers = (timers, now) => (timers || []).filter((t) => t.run && !t.rang && t.endAt <= now);
// keep the fired map small: drop keys older than two days
export function trimFired(fired, now) { const out = {}; for (const [k, v] of Object.entries(fired || {})) if (v && (v === true || now - v < 2 * 86400000)) out[k] = v === true ? now : v; return out; }

// The early nudge (rating gap 7): a quiet "in 10 min" before a reminder with `pre` minutes, once per alarm+day. Same look-back as checkDue.
export const preKey = (a, date) => a.id + ':pre:' + date;
export function preDue(alarms, { now, lastCheck, fired = {}, zone = deviceZone() }) {
  const from = Math.max(lastCheck, now - CFG.ring.catchUpMin * CFG.ring.minuteMs), start = Math.floor(from / CFG.ring.minuteMs) * CFG.ring.minuteMs;
  for (let t = start; t <= now; t += CFG.ring.minuteMs) for (const a of alarms || []) {
    if (!a.on || a.deleted || !a.pre) continue;
    const z = toZone(t + a.pre * 60000, a.tz || zone);
    if (a.time !== z.time || (a.days && a.days.length && !a.days.includes(z.weekday)) || (a.skip || []).includes(z.date)) continue;
    const key = preKey(a, z.date); if (!fired[key]) return { alarm: a, key, minutes: a.pre };
  }
  return null;
}
