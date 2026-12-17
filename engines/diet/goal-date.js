// The goal date is a range, never one date (D 2.1 step 6, mockup). Weeks to go = kg / pace; the range is weeks x 0.8 to weeks x 1.35.
import { RULES } from './config.js';
import { addDays, parseKey } from '../time/civil.js';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export function goalDateRange(kgToGo, paceKgWeek, fromDate) {
  if (!(kgToGo > 0)) return { atGoal: true, from: fromDate, to: fromDate, weeks: 0 };
  if (!(paceKgWeek > 0)) return null;
  const w = kgToGo / paceKgWeek, R = RULES.dateRange;
  return { atGoal: false, weeks: w, from: addDays(fromDate, Math.round(w * R.fastFactor * 7)), to: addDays(fromDate, Math.round(w * R.slowFactor * 7)) };
}
const part = (key) => { const { m, d } = parseKey(key); return (d <= 10 ? 'early ' : d <= 20 ? 'mid-' : 'late ') + MONTHS[m - 1]; };
// "Around late February to early April 2027" (the year of the first date is added when the two differ).
export function rangeLabel(r) {
  if (!r) return '';
  if (r.atGoal) return 'You are at your goal';
  const ya = parseKey(r.from).y, yb = parseKey(r.to).y;
  return 'Around ' + part(r.from) + (ya !== yb ? ' ' + ya : '') + ' to ' + part(r.to) + ' ' + yb;
}
