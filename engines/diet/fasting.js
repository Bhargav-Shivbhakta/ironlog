// The fasting timer (an eating window). Pure; times are epoch milliseconds. A plain clock: no advice, no streak pressure, no health claim.
export const PLANS = Object.freeze([12, 14, 16, 18]);       // hours fasting
export const MAX_FAST_H = 24;
export const emptyFasting = () => ({ hours: 14, start: null, history: [] });
export const cleanFasting = (f) => ({ hours: PLANS.includes(+(f && f.hours)) ? +f.hours : 14, start: f && +f.start > 0 ? +f.start : null,
  history: (Array.isArray(f && f.history) ? f.history : []).filter((h) => h && +h.end > +h.start).slice(-60).map((h) => ({ start: +h.start, end: +h.end, hours: +h.hours || 14 })) });
export const start = (f, now) => ({ ...cleanFasting(f), start: now });
export function stop(f, now) { const c = cleanFasting(f); if (!c.start) return c; const end = Math.min(Math.max(now, c.start), c.start + MAX_FAST_H * 36e5); return { ...c, start: null, history: end - c.start >= 36e5 ? c.history.concat({ start: c.start, end, hours: c.hours }).slice(-60) : c.history }; }
export const setHours = (f, h) => ({ ...cleanFasting(f), hours: PLANS.includes(+h) ? +h : cleanFasting(f).hours });
export function status(f, now) {
  const c = cleanFasting(f); if (!c.start) return { on: false, hours: c.hours };
  const elapsed = Math.max(0, now - c.start), goal = c.hours * 36e5;
  return { on: true, hours: c.hours, elapsed, left: Math.max(0, goal - elapsed), endsAt: c.start + goal, done: elapsed >= goal, part: Math.min(1, elapsed / goal), stale: elapsed > MAX_FAST_H * 36e5 };
}
export const hm = (ms) => { const m = Math.floor(ms / 60000); return `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')} min`; };
