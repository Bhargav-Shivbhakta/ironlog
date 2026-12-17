// The eight-week cycle and the week calendar. Ported from apps/grocery.html (cycleWeek, cycle, weekLabel, addDays, dayNum, weekRange, currentWeek, shoppingWeek, nextSaturday, cycleBoundaryDate).
// Dates are "YYYY-MM-DD" keys; "today" is always passed in (the person's zone, from the Time engine), never read from the clock here.
import { addDays, daysBetween, weekday, parseKey } from '../time/civil.js';
export { addDays };

// The cycle length is the household's setting (1 to 12 weeks; the live app's 8 is the default). engine.settings() sets it; the date maths never depends on it.
let LEN = 8;
export const setCycleLength = (n) => { n = Math.round(+n); LEN = n >= 1 && n <= 12 ? n : 8; return LEN; };
export const cycleLength = () => LEN;
export const cycleWeek = (w) => ((w - 1) % LEN) + 1;
export const cycleOf = (w) => Math.floor((w - 1) / LEN) + 1;
export const weekLabel = (w) => (LEN === 1 ? 'Week ' + w : 'Cycle ' + cycleOf(w) + ' · Week ' + cycleWeek(w));
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const shortDate = (key) => { const { m, d } = parseKey(key); return MON[m - 1] + ' ' + d; };
export const weekStart = (startDate, w) => addDays(startDate, (w - 1) * 7);
export const weekRange = (startDate, w) => { const a = weekStart(startDate, w); return shortDate(a) + ' – ' + shortDate(addDays(a, 6)); };
export const currentWeek = (startDate, today) => Math.max(1, Math.floor(daysBetween(startDate, today) / 7) + 1);
// the week you are shopping for: this week, or the first one after it that is not yet completed
export function shoppingWeek(startDate, today, completed) {
  const cur = currentWeek(startDate, today); let w = cur;
  while (completed(w) && w < cur + 60) w++;
  return w;
}
// a new plan starts on the most recent Saturday (today when it is a Saturday)
export const nextSaturday = (today) => addDays(today, -((weekday(today) + 1) % 7));
export const cycleBoundaryDate = (startDate, activeWeek) => addDays(startDate, activeWeek * 7);
