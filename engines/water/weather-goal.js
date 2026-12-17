// Weather-adjusted goal: how many ml to add to today's goal for a hot or humid day. Pure. NEW rule (not in the live app), numbers in config.js.
import { RULES } from './config.js';
export function bonusFor({ tempMaxC, humidityPct, workoutMin }) {
  let ml = Number.isFinite(workoutMin) && workoutMin >= RULES.workoutMin ? RULES.workoutMl : 0;
  if (!Number.isFinite(tempMaxC)) return Math.min(RULES.heatMaxMl, ml);
  ml += Math.max(0, Math.floor((tempMaxC - RULES.heatFromC) / RULES.heatStepC)) * RULES.heatStepMl;
  if (tempMaxC >= RULES.humidFromC && Number.isFinite(humidityPct) && humidityPct >= RULES.humidPct) ml += RULES.humidMl;
  return Math.min(RULES.heatMaxMl, Math.round(ml / RULES.weatherRoundMl) * RULES.weatherRoundMl);
}
