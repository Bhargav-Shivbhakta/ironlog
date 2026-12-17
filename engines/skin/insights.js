// Skin's insight cards, all from the Insights engine (engines/insights): S1 improving, S2 new product, S3 routine, X4 sleep and breakouts, and the trigger finder: sleep, water,
// food and hard lifting days against flare-ups (and the cycle, only with consent). One card is shown per question, advice first, numbers behind Why? (U-10).
// Skin cards are PRIVATE: privacy.partner is 'never' for every one of them, so no partner, buddy or circle ever sees them.
import { createInsights, pairDef, CATALOG } from '../insights/index.js';
import { S1, S2, S3 } from '../insights/defs/home.js';
import { X4 } from '../insights/defs/cross2.js';
import { RULES } from '../insights/config.js';
import { skinInput, skinFlareSeries } from '../insights/adapters/day.js';

const Q = RULES.cross.skin;                       // {hint: 21, ok: 28, perSide: 5, flareDays: 5}: four weeks of days and five flare days before any claim
const CAT = { ...CATALOG, cycle: { id: 'cycle', app: 'skin', label: 'Cycle', short: 'cycle', topic: 'cycle', col: 'Luteal days', unit: '', grain: 'day', agg: 'sum', kinds: ['checkins'], advice: {} } };
const T = (id, spec) => pairDef({ id, cross: true, second: 'skinFlare', grain: 'day', weeks: 56, min: Q, minEvents: Q.flareDays, partner: 'never', ...spec }, CAT);
export const TRIGGERS = [
  X4,
  T('X4w', { first: 'water', cut: RULES.cross.water.cutMl, want: 'lower', text: { headline: 'Try drinking a little more water.', support: 'Flare-ups came more often on days with less water.', action: { id: 'water.addReminder', label: 'Add a water reminder' } } }),
  T('X4f', { first: 'calories', want: 'higher', text: { headline: 'Watch the days you eat a lot.', support: 'Flare-ups came more often after bigger eating days.', action: { id: 'diet.open', label: 'Open Diet' } } }),
  T('X4l', { first: 'volume', want: 'higher', lag: 'next', text: { headline: 'Keep your skin gentle after hard lifting days.', support: 'Flare-ups came more often the day after a lot of lifting.', action: { id: 'skin.gentle', label: 'Plan a gentle night' } } }),
];
export const CYCLE_DEF = T('X4c', { first: 'cycle', want: 'higher', cut: 1, text: { headline: 'Plan gentle days in the last part of your cycle.', support: 'Flare-ups came more often in those days.', action: { id: 'skin.gentle', label: 'Plan a gentle night' } } });
export const DEFS = [S1, S2, S3, ...TRIGGERS];

// rec = {skinCheckins: [{date, kind:'pimples', value}], skinProducts: [{name, startDate}], skinDone: [{date, steps}]}; external = what other apps know: {sleep:{nights:[{date,hours}]}, series:{water, calories, volume, cycle}}
export function dataFor(rec, external = {}, today) {
  const series = { ...(external.series || {}), skinFlare: skinFlareSeries(rec.skinCheckins) };
  return { skin: skinInput(rec, today), sleep: external.sleep || { nights: [] }, series };
}
export function run(rec, external, today, { cycle = false } = {}) {
  const eng = createInsights(cycle ? [...DEFS, CYCLE_DEF] : DEFS);
  return eng.run(dataFor(rec, external, today), { today, viewer: 'me', owner: 'me' });
}
// the strongest trigger (cards that found a link), or the one that is closest to enough data, in words ("2 more weeks of sleep records")
export function trigger(results) {
  const t = results.filter((r) => /^X4/.test(r.id)), cards = t.filter((r) => !r.needs);
  if (cards.length) return { card: cards.sort((a, b) => (b.strength || 0) - (a.strength || 0))[0] };
  const learning = t.filter((r) => r.needs && !/^No clear link/.test(r.needs));
  return { card: null, learning: learning[0] || t[0] || null };
}
