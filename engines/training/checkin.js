// Check-in and readiness. Port of gym/index.html: readinessFor, calcAdherence, estimateLiftKcal, and the save-today field parsing.
import { weekday } from '../time/civil.js';

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const dayName = (date) => DAY_NAMES[weekday(date)];

// 0–100 read of how ready you are, from sleep / energy / knee / hunger. No log -> "Check in first".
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

// profile: {habits:[{key}], waterTarget}; restDay/recoveryDay are weekday names that drop workout (and cardio) from the score.
export function adherence(date, habits, water, profile, { restDay = 'Tuesday', recoveryDay = 'Saturday' } = {}) {
  const dn = dayName(date);
  let applicable = profile.habits.map((h) => h.key);
  if (dn === restDay) applicable = applicable.filter((k) => k !== 'workout' && k !== 'cardio');
  if (dn === recoveryDay) applicable = applicable.filter((k) => k !== 'workout');
  let hit = applicable.filter((k) => habits[k]).length;
  applicable = [...applicable, 'water'];
  if ((water || 0) >= profile.waterTarget - 0.5) hit++;
  return applicable.length ? Math.round(100 * hit / applicable.length) : 0;
}
export function estimateLiftKcal(durationSec, weightKg) {
  if (!durationSec || !weightKg) return 0;
  return Math.round((5 - 1) * weightKg * (durationSec / 3600));
}

const num = (v) => parseFloat(v) || null;
// Raw form values (strings or numbers) -> the stored check-in record, exactly as the live Save Day built it.
export function buildCheckin(date, f, profile, opts) {
  const habits = f.habits || {}, water = parseFloat(f.water) || 0;
  return {
    date, day: dayName(date),
    weight: num(f.weight), sleep: num(f.sleep), knee: num(f.knee), energy: num(f.energy), hunger: num(f.hunger), waist: num(f.waist),
    steps: parseInt(f.steps) || null, period: f.period ?? '', water, notes: f.notes || '', habits,
    adherence: adherence(date, habits, water, profile, opts),
  };
}
