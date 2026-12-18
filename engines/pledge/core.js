// The Pledge maths, ported from apps/pledge.html (`plen`, `pend`, `weekBlocks`, `weekTicks`, `calc`, `isDue`, `dueToday`), with today passed in
// (the live code read the device clock) and three additions that change nothing when they are not used:
//   rest days  p.rest = {date: 1}   the person (or an automation) rested that day: not due, not missed, the streak runs through it
//   pauses     p.pauses = [{from, to}]   illness or a holiday: not due; the pledge ends later by the paused days, so it never gets shorter
// A date key is 'YYYY-MM-DD'. Pure functions: no store, no clock.
import { addDays, daysBetween as between, weekday as dow } from '../time/civil.js';
export { addDays, between, dow };

// a day number <-> its key, remembered: walking a 1,800-day pledge must not parse a date for every day
const EPOCH = '1970-01-01', KEYS = new Map(), dn = (k) => between(EPOCH, k), keyOf = (n) => { let k = KEYS.get(n); if (k === undefined) { k = addDays(EPOCH, n); if (KEYS.size > 20000) KEYS.clear(); KEYS.set(n, k); } return k; }, wdOf = (n) => (((n + 4) % 7) + 7) % 7;
export const plen = (p) => p.length || (p.weeks || 4) * 7;
const pausedOn = (p, d) => (p.pauses || []).some((x) => x && d >= x.from && d <= (x.to || x.from));
export const isOff = (p, d) => !!((p.rest && p.rest[d]) || pausedOn(p, d));           // a day that is not due because of a rest day or a pause
// the last day: start + length - 1, pushed later by every paused day that falls inside (a pause never shortens a pledge)
export function pend(p) {
  let end = addDays(p.start, plen(p) - 1);
  if (!(p.pauses || []).length) return end;
  for (let guard = 0; guard < 400; guard++) {
    let n = 0; for (let d = p.start; d <= end; d = addDays(d, 1)) if (pausedOn(p, d)) n++;
    const next = addDays(p.start, plen(p) - 1 + n); if (next === end) break; end = next;
  }
  return end;
}
export function weekBlocks(p) {
  const out = [], end = pend(p);
  for (let s = p.start; s <= end; s = addDays(s, 7)) { const e = addDays(s, 6) > end ? end : addDays(s, 6); out.push({ s, e, n: between(s, e) + 1 }); }
  return out;
}
// this week of a "times a week" pledge: ticks so far and the target (the same numbers calc uses); null when T is outside the pledge
export function weekNow(p, T) {
  if (p.mode !== 'perweek') return null; const w = weekBlocks(p).find((x) => T >= x.s && T <= x.e); if (!w) return null;
  const q = Math.min(Math.max(1, p.perWeek || 1), w.n - offIn(p, w)), t = weekTicks(p, w); return { t, q, met: t >= q, left: between(T, w.e) + 1 };
}
export function weekTicks(p, w) { let t = 0; const log = p.log || {}, e = dn(w.e); for (let n = dn(w.s); n <= e; n++) if (log[keyOf(n)]) t++; return t; }
const offIn = (p, w) => { let c = 0; const log = p.log || {}, e = dn(w.e); for (let n = dn(w.s); n <= e; n++) { const d = keyOf(n); if (isOff(p, d) && !log[d]) c++; } return c; };

export function calc(p, T) {
  const end = pend(p), allowed = p.misses || 0, daysLeft = Math.max(0, between(T, end) + 1), log = p.log || {}, days = p.days || [];
  let totalDue = 0, done = 0, missed = 0, left = 0, streak = 0;
  if (p.mode === 'milestone') {
    const reached = Object.keys(log).length > 0;
    const status = p.claimed ? 'claimed' : reached ? 'earned' : T > end ? 'failed' : 'active';
    return { end, totalDue: 1, done: reached ? 1 : 0, missed: 0, left: reached ? 0 : 1, allowed: 0, status, streak: 0, daysLeft, need: reached ? 0 : 1, unit: 'day', milestone: true };
  }
  if (p.mode === 'perweek') {
    const need = Math.max(1, p.perWeek || 1); let run = 0;
    weekBlocks(p).forEach((w) => {
      const n = w.n - offIn(p, w), q = Math.min(need, n), t = weekTicks(p, w);
      totalDue += q; done += Math.min(q, t);
      if (w.e < T) { missed += Math.max(0, q - t); run = t >= q ? run + 1 : 0; }
      else if (w.s <= T) { const rem = between(T, w.e) + 1, gap = Math.max(0, q - t); if (gap > rem) missed += gap - rem; left += gap; if (t >= q) run++; }
      else left += q;
    });
    streak = run;
  } else {
    const n0 = dn(p.start), n1 = dn(end), hasOff = !!(p.rest || (p.pauses || []).length);
    for (let n = n0; n <= n1; n++) {
      if (!days.includes(wdOf(n))) continue; const d = keyOf(n);
      if (hasOff && isOff(p, d) && !log[d]) continue;
      totalDue++;
      if (log[d]) done++; else if (d < T) missed++; else left++;
    }
    for (let n = dn(T > end ? end : T); n >= n0; n--) {
      if (!days.includes(wdOf(n))) continue; const d = keyOf(n);
      if (hasOff && isOff(p, d) && !log[d]) continue;
      if (log[d]) streak++; else if (d === T) continue; else break;
    }
  }
  let status = 'active';
  if (p.claimed) status = 'claimed';
  else if (totalDue && done >= Math.max(1, totalDue - allowed)) status = 'earned';
  else if (missed > allowed) status = 'failed';
  return { end, totalDue, done, missed, left, allowed, status, streak, daysLeft, need: Math.max(0, Math.max(1, totalDue - allowed) - done), unit: p.mode === 'perweek' ? 'week' : 'day' };
}
export const inWindow = (p, d) => d >= p.start && d <= pend(p);
export function isDue(p, d) {
  if (!inWindow(p, d)) return false;
  if (p.mode === 'milestone') return false;
  if (isOff(p, d) && !(p.log || {})[d]) return false;
  if (p.mode === 'perweek') return true;
  return (p.days || []).includes(dow(d));
}
// counts toward "kept today": still has something to do (or did it) today
export function dueToday(p, T) {
  if (!isDue(p, T)) return false;
  if (p.mode === 'perweek') {
    if ((p.log || {})[T]) return true;
    const w = weekBlocks(p).find((x) => T >= x.s && T <= x.e);
    return !!w && weekTicks(p, w) < Math.min(Math.max(1, p.perWeek || 1), w.n - offIn(p, w));
  }
  return true;
}
// the longest run of kept due days ever (for "best streak"); same day rules as the streak
export function bestStreak(p, T) {
  if (p.mode === 'milestone' || p.mode === 'perweek') return calc(p, T).streak;
  const log = p.log || {}, days = p.days || [], end = pend(p); let best = 0, run = 0;
  for (let d = p.start; d <= (T > end ? end : T); d = addDays(d, 1)) {
    if (!days.includes(dow(d)) || (isOff(p, d) && !log[d])) continue;
    if (log[d]) { run++; if (run > best) best = run; } else if (d < T) run = 0;
  }
  return best;
}
