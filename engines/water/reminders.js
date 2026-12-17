// A planned drink is due: reminders are on, the drink is in its 15-minute window, and it is not snoozed. Ported from assets/app.js waterDue.
import { planList, status } from './plan.js';
// snoozed: {planId: minute until which it stays quiet}
export function due(w, ctx, snoozed = {}) {
  if (!w || !w.rem) return null;
  return planList(w, ctx.today, ctx).slice().sort((a, b) => a.time - b.time).find((p) => p.remind !== false && status(w, p, ctx.today, ctx).s === 'due' && !(snoozed[p.id] > ctx.now)) || null;
}
// Mockup "snooze": the next drink moves later by `w.snooze` minutes (design/widgets/water.html w.snooze)
export function snoozeNext(p, w) { p.time += w.snooze; p.snoozed = (p.snoozed || 0) + 1; return p.time; }
