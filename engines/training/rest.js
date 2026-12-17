// Rest timers. suggestedRestFor is a port of the live function; the timer is pure state (the clock is passed in),
// so any UI, the lock screen or a watch can show it, and it survives a reload by storing {endAt, total}.
export function suggestedRestFor(base, effort) {
  if (!effort) return null;
  let f = 1;
  if (effort >= 10) f = 1.6; else if (effort >= 9) f = 1.4; else if (effort >= 8) f = 1.25;
  else if (effort <= 4) f = 0.7; else if (effort <= 5) f = 0.8;
  return Math.max(30, Math.round(base * f / 5) * 5);
}
export function fmtSec(s) { s = Math.max(0, Math.round(s || 0)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }
export const restReason = (effort) => (effort >= 8 ? 'hard set, longer rest' : effort <= 5 ? 'easy set, shorter rest' : 'standard rest');

export const startRest = (now, seconds) => ({ endAt: now + seconds * 1000, total: seconds });
export const remainingSec = (t, now) => Math.max(0, Math.round((t.endAt - now) / 1000));
export const isDone = (t, now) => remainingSec(t, now) <= 0;
export const addRest = (t, seconds) => ({ endAt: t.endAt + seconds * 1000, total: Math.max(0, t.total + seconds) }); // ±15 s buttons
// Timers saved before a reload: keep running ones, drop the finished (no stale alert on reopening). map: {exerciseId: {endAt,total}}
export function restoreRests(map, now) {
  const out = {}; for (const [id, t] of Object.entries(map || {})) if (t && t.endAt > now) out[id] = t;
  return out;
}

// What a running timer shows at `now`: "m:ss", then "Rest done ✓" (the live display text) when it reaches 0.
export function restTick(t, now) {
  const remaining = remainingSec(t, now);
  return { remaining, text: remaining > 0 ? Math.floor(remaining / 60) + ':' + String(remaining % 60).padStart(2, '0') : 'Rest done ✓', done: remaining <= 0 };
}
