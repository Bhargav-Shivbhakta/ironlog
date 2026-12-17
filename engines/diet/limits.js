// The hard limits, in code (docs/legal/health-compliance.md 2.3 and 2.6.2). Every number comes from config.js.
// Nothing here is advice; these are the lines the app will not plan across, whatever a person or the AI asks for.
import { RULES } from './config.js';

const down2 = (x) => Math.floor(x * 100 + 1e-9) / 100;
export const bmiOf = (kg, cm) => kg / ((cm / 100) * (cm / 100));
export const sexKey = (sex) => (sex === 'female' || sex === 'male' ? sex : 'other');

// The lowest eating target: the sex floor, and never below resting energy. Never lowered for exercise.
export function calorieFloor(sex, bmr) {
  const f = RULES.floor[sexKey(sex)];
  return RULES.floorNeverBelowBmr && bmr ? Math.max(f, bmr) : f;
}
// Lowest goal weight: BMI 18.5 at this height, rounded up to a whole kg (the mockup's "57 kg" at 175 cm).
export const lowestGoalKg = (cm) => Math.ceil(RULES.bmi.underweight * (cm / 100) * (cm / 100) - 1e-9);

// Pace limits for a person. flags: any health flag. goalWeightKg: where they are heading (for the near-goal return).
// Returns {recommendedMax, fasterMax, fasterOffered, fasterReason}; fasterReason says why it is not offered.
export function paceLimits({ weightKg, heightCm, flags = false, goalWeightKg = null }) {
  const P = RULES.pace, bmi = bmiOf(weightKg, heightCm);
  const recommendedMax = down2(weightKg * P.recommendedPctPerWeek / 100);
  const fasterMax = down2(Math.min(weightKg * P.fasterPctPerWeek / 100, P.fasterAbsoluteKgPerWeek));
  let fasterReason = null;
  if (flags) fasterReason = 'flags';
  else if (bmi < P.fasterMinBmi) fasterReason = 'bmiUnder25';
  else if (goalWeightKg != null && weightKg - goalWeightKg <= P.fasterBackWithinKg) fasterReason = 'nearGoal';
  else if (fasterMax <= recommendedMax) fasterReason = 'noFasterZone';
  return { recommendedMax, fasterMax, fasterOffered: !fasterReason, fasterReason, bmi };
}
// The pace the plan uses. Faster than recommended only when offered AND confirmed; otherwise it falls back to the recommended pace.
// goal: 'lose' | 'keep' | 'gain'. Returns {pace, needsConfirm, clamped}.
export function choosePace({ goal, requested, limits, fasterConfirmed = false }) {
  if (goal === 'keep') return { pace: 0, needsConfirm: false, clamped: false };
  const P = RULES.pace; let want = Math.max(P.minKgPerWeek, Number(requested) || P.minKgPerWeek);
  if (goal === 'gain') { const m = P.gainMaxKgPerWeek; return { pace: Math.min(want, m), needsConfirm: false, clamped: want > m }; }
  if (want <= limits.recommendedMax) return { pace: want, needsConfirm: false, clamped: false };
  if (!limits.fasterOffered) return { pace: limits.recommendedMax, needsConfirm: false, clamped: true };
  if (!fasterConfirmed) return { pace: limits.recommendedMax, needsConfirm: true, clamped: false };
  return { pace: Math.min(want, limits.fasterMax), needsConfirm: false, clamped: want > limits.fasterMax };
}
// Protein rule: clamp a g/kg value into the rule's range. Custom is 0.8 to 2.2, nothing outside.
export function proteinGPerKg(rule, value) {
  const R = RULES.protein[rule] || RULES.protein[RULES.protein.defaultRule], v = value == null || isNaN(+value) ? R.dflt : +value;
  return Math.min(R.max, Math.max(R.min, v));
}
export const proteinNeedsAck = (gPerKg) => gPerKg > RULES.protein.ackAbove;
