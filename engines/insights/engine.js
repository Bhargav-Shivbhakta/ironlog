// The rule engine: each insight is a declarative definition; this runs them (analytics-ten.md §7).
//   def = { id, app, topic, question, cross?, inputs:[{key, kinds}], privacy:{partner:'view'|'never'},
//           measure(data, ctx) -> {needs} | facts,     // minimum data lives here, read from config.js
//           outcomes:[{id, when(f), headline, support, action, visual?}],   // first match wins; thresholds are in `when`
//           why(f) -> {numbers, tables, chart?, note}, basis(f), early(f) }
import { makeCard, needs } from './card.js';
import { mayView } from './privacy.js';
import { lint } from './wording.js';

export function runOne(def, data, ctx) {
  const facts = def.measure(data, ctx);
  if (facts.needs) return needs(def, facts.needs);                 // under the minimum: what is missing, never a verdict
  const outcome = def.outcomes.find((o) => o.when(facts));
  if (!outcome) return needs(def, 'Nothing to say yet');
  const card = makeCard(def, facts, outcome, ctx.today);
  const bad = lint(card);
  if (bad.length) throw new Error('insight ' + def.id + ' breaks the wording rules: ' + bad.join('; '));
  return card;
}

// ctx: {today, viewer, owner, levelOf, household (viewer is in the owner's household)}. Insights the viewer may not see are left out completely (not even "needs").
export function createInsights(defs, { bus } = {}) {
  const list = defs.slice();
  return {
    defs: list,
    run(data, ctx) {
      const c = Object.assign({ viewer: 'me', owner: 'me' }, ctx);
      return list.filter((d) => mayView(d, c)).map((d) => runOne(d, data, c));
    },
    cards(data, ctx) { return this.run(data, ctx).filter((r) => !r.needs); },
    publish(data, ctx) {                                              // owner's own run, then tell the Today widget
      const r = this.run(data, Object.assign({}, ctx, { viewer: ctx.owner || 'me', owner: ctx.owner || 'me' }));
      if (bus) bus.emit('insights.updated', { date: ctx.today });
      return r;
    },
  };
}
