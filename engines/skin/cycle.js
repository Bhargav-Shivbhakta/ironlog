// Cycle link: OFF by default, explicit consent, and never used for fertility or contraception (health-compliance rule 11). It only marks the last days of a cycle as a
// series the trigger finder may compare with flare-ups. The cycle itself comes from Training's check-in "period" days (or the Health bridge); Skin never stores it.
import { addDays, daysBetween } from './civil.js';
export const CONSENT_TEXT = 'Use the days around your period to look for a pattern with breakouts. This stays on your device and account. It is not used to predict anything.';
// periodDays: ['YYYY-MM-DD'...] the days marked; returns {key, value: 1} for the `lutealDays` before each next start (default 7), only for starts we saw twice
export function lutealSeries(periodDays, today, lutealDays = 7) {
  const days = [...new Set(periodDays)].sort(), starts = days.filter((d, i) => i === 0 || daysBetween(days[i - 1], d) > 3), out = [];
  for (let i = 1; i < starts.length; i++) for (let k = 1; k <= lutealDays; k++) { const d = addDays(starts[i], -k); if (d <= today) out.push({ key: d, value: 1 }); }
  return out;
}
export const enabled = (settings) => settings && settings.cycle === true && !!settings.cycleConsentAt;
