// Aisle order, learned per store (Must #6). A default map from category to shelf section; then the order you tick in is learned.
export const DEFAULT_SECTIONS = ['Produce', 'Bakery', 'Dairy', 'Meat and fish', 'Frozen', 'Pantry', 'Drinks', 'Household', 'Skin care'];
const MAP = { produce: 'Produce', fruit: 'Produce', veg: 'Produce', vegetable: 'Produce', bread: 'Bakery', bakery: 'Bakery', dairy: 'Dairy', meat: 'Meat and fish', fish: 'Meat and fish', frozen: 'Frozen',
  pantry: 'Pantry', food: 'Pantry', drinks: 'Drinks', water: 'Drinks', household: 'Household', skin: 'Skin care', 'skin care': 'Skin care' };
export const sectionOf = (cat) => MAP[String(cat || '').toLowerCase()] || 'Pantry';
// Each trip, the sections in the order the first tick of each happened. Learned order = average position over the last 6 trips.
export const MAX_TRIPS = 6;
export function learn(trips, ticks) {                    // ticks: [{section, ts}] for one trip; trips: earlier [[section...]]
  const order = []; for (const t of ticks.slice().sort((a, b) => a.ts - b.ts)) if (!order.includes(t.section)) order.push(t.section);
  return order.length ? trips.concat([order]).slice(-MAX_TRIPS) : trips;
}
// the order to show: learned when there is a trip, else the default; sections never seen keep their default place after those seen
export function orderFor(trips) {
  if (!trips || !trips.length) return DEFAULT_SECTIONS.slice();
  const score = {}, seen = {};
  for (const t of trips) t.forEach((s, i) => { score[s] = (score[s] || 0) + i / Math.max(1, t.length - 1 || 1); seen[s] = (seen[s] || 0) + 1; });
  const learned = Object.keys(score).sort((a, b) => score[a] / seen[a] - score[b] / seen[b] || DEFAULT_SECTIONS.indexOf(a) - DEFAULT_SECTIONS.indexOf(b));
  return learned.concat(DEFAULT_SECTIONS.filter((s) => !learned.includes(s)));
}
export const sortBySection = (lines, order, sectionFn) => lines.slice().sort((a, b) => order.indexOf(sectionFn(a)) - order.indexOf(sectionFn(b)));
