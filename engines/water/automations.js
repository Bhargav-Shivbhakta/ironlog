// The Water automations (docs/architecture/17-automations-2.md). Each has a mode the person picks: Do it, Ask me, Off. Pure rules; the engine runs them and keeps one Undo.
//   follow  AUT-041  water slots follow wake and sleep (start = wake, finish = sleep - 2 h), then the rest of the day is re-spread. Default: Do.
//   replan  AUT-042a behind pace: re-spread what is left over the slots left. Default: Do.
//   goal    AUT-042b a hot day (30 C or more) or a workout: a higher goal for today, within the limits. Default: Ask.
import { RULES } from './config.js';
import { minutes, hhmm, fmt, clock } from './units.js';
import { total, goalFor } from './totals.js';
import { pace } from './pace.js';
import { planList, status, autoPlan } from './plan.js';
import { AUTOMATIONS, MODES, modeOf, replanProposal, eveningNudge } from './automations-read.js';
export { AUTOMATIONS, MODES, modeOf, replanProposal, eveningNudge } from './automations-read.js';

// follow: the person's wake and sleep ("06:30", "23:00") -> new day window; null when nothing changes or the window would be under two hours
export function followShape(w, { wake, sleep }) {
  const s = minutes(wake), e = minutes(sleep) - RULES.sleepGapMin; if (!(s >= 0 && s < 1440) || !(e - s >= 120) || e > 1439) return null;
  const start = hhmm(s), end = hhmm(e); if (start === w.start && end === w.end) return null;
  return { start, end, text: `Water follows your day: ${clock(s)} to ${clock(e)}` };
}
// replan: behind pace, a planned drink has passed unmet, and there is time left. Says what Do would do (the same plan runs in both modes).
// goal: the proposal text for a bonus (ml) that is higher than today's
export const goalProposal = (w, bonus, why) => (bonus > (w.bonusDate ? Number(w.bonus) || 0 : 0) ? { bonus, text: `${why}: +${fmt(w, bonus)}?` } : null);
// AUT-017 (read only, Nudges engine shows it with the other still-needs-you items): planned drinks that were missed, from 20:00 on