// Pace by time of day. Ported from assets/app.js waterPaint (the pace pill): a straight line from the start of the day to the end.
import { RULES } from './config.js';
import { minutes } from './units.js';

// in: {total, goal, now (minutes), isToday, paceOn}; out: {kind: 'hit'|'short'|'off'|'dayStart'|'onPace'|'behind', ml, ahead}
export function pace(w, { total, goal, now, isToday = true, paceOn = true }) {
  const s0 = minutes(w.start), e0 = minutes(w.end), frac = Math.max(0, Math.min(1, (now - s0) / (e0 - s0))), exp = goal * frac, diff = total - exp;
  if (total >= goal) return { kind: 'hit', ml: 0, line: exp };
  if (!isToday) return { kind: 'short', ml: goal - total, line: exp };
  if (!paceOn) return { kind: 'off', ml: 0, line: exp };
  if (now < s0) return { kind: 'dayStart', ml: 0, line: exp };
  if (now >= e0) return { kind: 'short', ml: goal - total, line: exp };
  if (diff >= -goal * RULES.paceBehind) return { kind: 'onPace', ml: diff, ahead: diff > goal * RULES.paceAhead, line: exp };
  return { kind: 'behind', ml: -diff, line: exp };
}
