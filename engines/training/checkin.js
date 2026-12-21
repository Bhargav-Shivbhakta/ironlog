// Check-in and readiness. Port of gym/index.html: readinessFor, calcAdherence, estimateLiftKcal, and the save-today field parsing.
import { weekday } from '../time/civil.js';
import { DAY_NAMES, dayName, readinessFor } from './checkin-core.js';
export { dayName, readinessFor } from './checkin-core.js';

// 0–100 read of how ready you are, from sleep / energy / knee / hunger. No log -> "Check in first".
export function estimateLiftKcal(durationSec, weightKg) {
  if (!durationSec || !weightKg) return 0;
  return Math.round((5 - 1) * weightKg * (durationSec / 3600));
}

const num = (v) => parseFloat(v) || null;
// Raw form values (strings or numbers) -> the stored check-in record, as the live Save Day built it, minus the dropped habit tick-list and adherence %.
// (profile and opts are accepted and ignored so older callers keep working.)
export function buildCheckin(date, f) {
  const water = parseFloat(f.water) || 0;
  return {
    date, day: dayName(date),
    weight: num(f.weight), sleep: num(f.sleep), knee: num(f.knee), energy: num(f.energy), hunger: num(f.hunger), waist: num(f.waist),
    steps: parseInt(f.steps) || null, period: f.period ?? '', water, notes: f.notes || '',
  };
}
