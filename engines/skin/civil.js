// Date helpers for Skin. All dates are civil 'YYYY-MM-DD' keys (the Time engine's); nothing here reads the device clock or zone.
import { addDays, daysBetween, weekday } from '../time/civil.js';
export { addDays, daysBetween, weekday };
export const monthKey = (d) => d.slice(0, 7);
export const weekStart = (d) => addDays(d, -weekday(d));              // Sunday, as the live weekly review does (weekStartFor)
export const inRange = (d, a, b) => d >= a && d <= b;
export const range = (a, b) => { const out = []; for (let d = a; d <= b; d = addDays(d, 1)) out.push(d); return out; };
