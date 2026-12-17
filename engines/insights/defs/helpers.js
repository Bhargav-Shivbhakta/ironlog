import { weekStartOf, daysBetween } from '../../time/civil.js';
import { tableOf } from '../card.js';

export const thisMonday = (today) => weekStartOf(today, 'mon');
// label of a week row: "This week" or the number of weeks ago
export function weekLabel(key, today) {
  const n = Math.round(daysBetween(key, thisMonday(today)) / 7);
  return n <= 0 ? 'This week' : String(n);
}
export const lineChart = (name, points, cols) => ({ form: 'line', series: [{ name, points: points.map((p) => ({ x: p.label, y: p.value })) }], table: tableOf(points, cols) });
