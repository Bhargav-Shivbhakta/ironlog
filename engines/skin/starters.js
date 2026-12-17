// Starter routines: pick a goal and a working morning and night routine exists in under 90 seconds, then edit. Generic steps in plain words: no brands, no products.
// (The old fixed plans of the first two owners are gone: any user builds their own, or starts from one of these.) Wording is draft until the dermatologist review.
export const GOALS = [
  { id: 'simple', name: 'Keep it simple', line: 'Cleanse, moisturise, protect.' },
  { id: 'clear', name: 'Clearer skin', line: 'Adds a gentle exfoliating step at night.' },
  { id: 'hydrate', name: 'More moisture', line: 'Adds a layer of hydration.' },
];
const S = (id, name, kind, o = {}) => ({ id, name, kind, seconds: o.seconds || 30, amount: o.amount || '', how: o.how || '', ...o });
const AM = {
  simple: [S('cleanse', 'Cleanser', 'cleanser', { seconds: 60, amount: '1 pump', how: 'Massage onto damp skin for 30 seconds, then rinse with lukewarm water and pat dry.' }), S('moist', 'Moisturiser', 'moisturiser', { amount: 'Pea size', how: 'Warm between your fingertips and press over face and neck.' }), S('spf', 'Sunscreen', 'sunscreen', { amount: 'Two finger lengths', how: 'Last step every morning. Put more on after two hours outdoors.' })],
};
AM.clear = AM.simple; AM.hydrate = [AM.simple[0], S('hyd', 'Hydrating serum', 'serum', { amount: '2 drops', how: 'Press into damp skin.' }), AM.simple[1], AM.simple[2]];
const PM = {
  simple: [S('cleanse', 'Cleanser', 'cleanser', { seconds: 60, amount: '2 pumps', how: 'Two rounds: the first lifts sunscreen, the second cleans.' }), S('moist', 'Moisturiser', 'moisturiser', { amount: 'Pea size', how: 'A thin, even layer over face and neck.' })],
  clear: [S('cleanse', 'Cleanser', 'cleanser', { seconds: 60, amount: '2 pumps', how: 'Two rounds: the first lifts sunscreen, the second cleans.' }), S('acid', 'Salicylic acid treatment', 'treatment', { amount: 'Thin layer', wait: 2, classes: ['bha'], freq: { t: 'alt' }, how: 'On fully dry skin, on alternate nights. Wait two minutes before moisturiser.' }), S('moist', 'Moisturiser', 'moisturiser', { amount: 'Pea size', how: 'A thin, even layer over face and neck.' })],
  hydrate: [S('cleanse', 'Cleanser', 'cleanser', { seconds: 60, amount: '2 pumps', how: 'Two rounds: the first lifts sunscreen, the second cleans.' }), S('hyd', 'Hydrating serum', 'serum', { amount: '2 drops', how: 'Press into damp skin.' }), S('moist', 'Moisturiser', 'moisturiser', { amount: 'Pea size', how: 'A thin, even layer over face and neck.' })],
};
export function build(goal = 'simple', { start = null } = {}) {
  const g = GOALS.find((x) => x.id === goal) ? goal : 'simple';
  const mk = (id, name, slot, time, steps) => ({ id, name, slot, time, steps: steps.map((s) => ({ ...s, id: id + '-' + s.id })) });
  return { v: 1, start, templateStart: start, goal: g, routines: [mk('am', 'Morning routine', 'am', '07:00', AM[g]), mk('pm', 'Night routine', 'pm', '21:30', PM[g])], phases: [] };
}
export const blank = () => ({ v: 1, start: null, templateStart: null, goal: null, routines: [], phases: [] });
