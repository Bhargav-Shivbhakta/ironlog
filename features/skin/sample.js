// Made-up sample data for the dev page and the tests: a morning, shower and night routine, nine products, a month of history. No real person, product or health data.
// Names here are generic. (Alex is the sample person; nothing in the engine or the views knows a name.)
import { addDays } from '../../engines/time/civil.js';

const S = (id, name, kind, amount, how, o = {}) => ({ id, name, kind, amount, how, seconds: 30, ...o });
export const ROUTINES = (today) => [
  { id: 'morning', name: 'Morning', slot: 'am', time: '07:00', steps: [S('morning-cleanser', 'Cleanser', 'cleanser', '1 pump', 'Massage onto damp skin for 30 seconds, then rinse with lukewarm water and pat dry.', { seconds: 60, product: 'cleanser' }),
    S('morning-vitc', 'Vitamin C serum', 'serum', '3 drops', 'Press into dry skin. Give it a minute to sink in before the next layer.', { wait: 1, product: 'vitc', classes: ['vitc'] }), S('morning-moist', 'Moisturiser', 'moisturiser', 'Pea size', 'Warm between your fingertips and press over face and neck.', { product: 'moist' }),
    S('morning-spf', 'Sunscreen', 'sunscreen', 'Two finger lengths', 'Last step every morning. Reapply after two hours outdoors.', { product: 'spf' })] },
  { id: 'shower', name: 'Shower', slot: 'custom', time: '', steps: [S('shower-wash', 'Body wash', 'wash', '1 pump', 'Lather between your palms, rinse well.', { product: 'wash' }),
    S('shower-scrub', 'Body scrub', 'scrub', 'A palmful', 'Gentle circles on damp skin; skip any broken skin. Wednesdays and Saturdays.', { product: 'scrub', freq: { t: 'weekdays', days: [3, 6] }, classes: ['scrub'] }), S('shower-lotion', 'Body lotion', 'lotion', '2 pumps', 'On towel-dried skin, while it is still a little damp.', { product: 'lotion' })] },
  { id: 'night', name: 'Night', slot: 'pm', time: '21:30', steps: [S('night-cleanser', 'Cleanser', 'cleanser', '2 pumps', 'Two rounds: the first lifts sunscreen, the second cleans.', { seconds: 60, product: 'cleanser' }),
    S('night-retinol', 'Retinol serum', 'treatment', '3 drops', 'On fully dry skin. Keep away from the eyes and the corners of the nose. Wait two minutes before moisturiser.', { wait: 2, product: 'retinol', classes: ['retinoid'], freq: { t: 'alt', anchor: today } }),
    S('night-moist', 'Moisturiser', 'moisturiser', 'Pea size', 'A thin, even layer over face and neck.', { product: 'moist' }), S('night-balm', 'Lip balm', 'balm', 'Thin layer', 'Optional: it does not count towards a complete day.', { optional: true, product: 'balm' })] },
];
// key, name, size, percent left, opened (days ago), months after opening
export const PRODUCTS = [['cleanser', 'Gentle gel cleanser', '150 ml', 45, 40, 12], ['vitc', 'Vitamin C serum', '30 ml', 70, 168, 6], ['moist', 'Barrier moisturiser', '50 ml', 30, 60, 12], ['spf', 'Sunscreen SPF 50', '50 ml', 60, 30, 12], ['wash', 'Body wash', '400 ml', 55, 20, 24],
  ['scrub', 'Body scrub', '200 ml', 80, 20, 12], ['lotion', 'Body lotion', '250 ml', 25, 50, 12], ['retinol', 'Retinol serum', '30 ml', 12, 90, 6], ['balm', 'Lip balm', '10 g', 0, 120, 12], ['toner', 'Acid toner', '100 ml', 40, 250, 6]];

// deps: {engine, store}; returns the key -> product id map
// ?ing=1: printed ingredient lists on two products and two words on the avoid list (made up), for the ingredient check
const ING = { moist: ['aqua', 'glycerin', 'isopropyl myristate', 'cetearyl alcohol', 'butyrospermum parkii butter', 'polysorbate 60', 'parfum', 'phenoxyethanol'],
  lotion: ['aqua', 'glycerin', 'cocos nucifera oil', 'stearic acid', 'linalool', 'phenoxyethanol'], cleanser: ['aqua', 'sodium cocoyl glycinate', 'glycerin', 'panthenol', 'citric acid'] };
export async function seedSample({ engine: E, store }, today, { long = false, empty = false, ing = false } = {}) {
  if (empty) return {};
  const start = addDays(today, -40), plan = { v: 1, start, templateStart: start, goal: null, routines: ROUTINES(today), phases: [] }; await E.savePlan(plan, 'seed');
  const ids = {};
  for (const [key, name, size, pct, ago, pao] of PRODUCTS) { const r = await E.addProduct({ name: long ? name + ' with a very long descriptive name that keeps going for a while' : name, size, capacity: 100, opened: addDays(today, -ago), paoMonths: pao }); ids[key] = r.product.id; await E.updateProduct(r.product.id, { remaining: pct, ...(ing && ING[key] ? { ingredients: ING[key] } : {}) }); }
  if (ing) await E.setSettings({ avoid: ['parfum', 'coconut oil'] });
  // and the morning moisturiser before the serum, so the routine offers the usual order
  if (ing) { const pl = JSON.parse(JSON.stringify(await E.plan())), r = pl.routines.find((x) => x.id === 'morning'), i = r.steps.findIndex((x) => x.id === 'morning-moist'), [mv] = r.steps.splice(i, 1); r.steps.splice(r.steps.findIndex((x) => x.id === 'morning-vitc'), 0, mv); await E.savePlan(pl, 'seed'); }
  const p2 = JSON.parse(JSON.stringify(await E.plan())); for (const r of p2.routines) for (const s of r.steps) if (s.product) s.product = ids[s.product]; await E.savePlan(p2, 'seed');
  // last 21 days before the week: mostly complete; the week before today: complete except the alternate-night step and the scrub rule; today: the morning done and the cleanser tonight
  const seen = new Set(); for (let d = 1; d <= 27; d++) { const date = addDays(today, -d), secs = await E.sections(date), steps = {}, miss = d > 6 ? [1, 8, 15, 21].includes(d - 6) : false;
    for (const s of secs) for (const st of s.steps) if (st.due && !st.optional && !miss) steps[s.key + ':' + st.id] = { done: true, at: 1 };
    if (!seen.has(date)) { await store.create('skinDone', { date, steps }, { id: date }); seen.add(date); } }
  const todayDone = {}; for (const k of ['morning:morning-cleanser', 'morning:morning-vitc', 'morning:morning-moist', 'morning:morning-spf', 'shower:shower-wash', 'shower:shower-lotion', 'night:night-cleanser']) todayDone[k] = { done: true, at: 1 };
  await store.create('skinDone', { date: today, steps: todayDone }, { id: today });
  await E.patchNight(addDays(today, -1), { feel: 'same', react: ['No reaction'], spots: 2 });
  return ids;
}
