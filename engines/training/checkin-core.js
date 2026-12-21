// checkin.js: the part that first-paint code needs, kept in its own file so a first paint does not carry the rest of the module (the original re-exports it).
import { weekday } from '../time/civil.js';
export const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const dayName = (date) => DAY_NAMES[weekday(date)];

export function readinessFor(log) {
  if (!log) return { score: null, label: 'Check in first', copy: 'Log sleep, energy and recovery below to get today\'s training guidance.', tone: '#F3CF7A' };
  let score = 100; const reasons = [];
  if (log.sleep != null && log.sleep < 6) { score -= 35; reasons.push('short sleep'); } else if (log.sleep != null && log.sleep < 7) { score -= 18; reasons.push('sleep below 7h'); }
  if (log.energy != null && log.energy < 5) { score -= 28; reasons.push('low energy'); } else if (log.energy != null && log.energy < 7) { score -= 12; reasons.push('moderate energy'); }
  if (log.knee != null && log.knee > 6) { score -= 30; reasons.push('knee needs care'); } else if (log.knee != null && log.knee > 3) { score -= 14; reasons.push('knee sensitivity'); }
  if (log.hunger != null && log.hunger > 8) { score -= 8; reasons.push('high hunger'); }
  score = Math.max(25, Math.min(100, score));
  if (score >= 80) return { score, label: 'Ready', copy: reasons.length ? 'Train normally; keep an eye on ' + reasons.join(' and ') + '.' : 'You look ready for the planned session.', tone: '#8FE0B5' };
  if (score >= 60) return { score, label: 'Moderate', copy: 'Keep the session, but leave 1–2 reps in reserve because of ' + (reasons.join(' and ') || 'today\'s check-in') + '.', tone: '#F3CF7A' };
  return { score, label: 'Recovery focus', copy: 'Reduce load or volume today. Main flags: ' + (reasons.join(' and ') || 'recovery') + '.', tone: '#F4A29A' };
}

