// The decision for one notice at one moment. Pure. Answer: pass, drop (and why), or hold until a later moment (and why).
// Order: already done > expired > switched off > paused today > quiet / focus / sleep > daily cap.
// An `exact` notice (alarm, timer) passes everything after the switches. Safety passes everything except "already done" and "expired" is ignored for it too. Due ignores the cap and waits out quiet time only if it can.
import { SOFT, CFG } from './config.js';
import { blocked } from './windows.js';
import { dayKey, kindKey } from './notice.js';

export function check(n, env) {
  const { now, tz, settings: s } = env;
  if (env.isDone && env.isDone(n)) return { drop: 'done' };
  if (n.priority !== 'safety' && n.deadline < now) return { drop: 'expired' };
  if (n.priority === 'safety') return { pass: true };
  if (!s.on || s.apps[n.app] === false || s.kinds[kindKey(n)] === false) return { drop: 'off' };
  if (n.exact) return { pass: true };
  if (s.pausedDay && s.pausedDay === dayKey(now, tz)) return { drop: 'paused' };
  const b = blocked(now, { quiet: s.quiet, focus: env.focus, sleep: env.sleep, tz });
  if (b) {
    if (b.until <= n.deadline) return { hold: b.until, by: b.by };
    if (n.priority !== 'due') return { drop: 'quiet' };          // a nudge or tip is not worth waking someone for; a due notice is
  }
  if (SOFT.includes(n.priority) && !n.again) {
    const day = env.day, cap = Math.min(CFG.cap.max, Math.max(CFG.cap.min, s.cap));
    if (day.sent.nudge + day.sent.tip >= cap) return { drop: 'cap' };
    if (n.priority === 'tip' && day.sent.tip >= CFG.cap.tipsPerDay) return { drop: 'cap' };
  }
  return { pass: true };
}
