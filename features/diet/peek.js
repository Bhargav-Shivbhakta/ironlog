// The Diet peek: what Today draws first. The same views as the full widget (widget-views-core.js; Wide and Tall are imported when drawn) on a small read model
// (engines/diet/read.js: foods, recipes, meals, the diary window and three small records; no engine, no sheets, no Grocery, no automations, no writes). A day whose plan
// is not stored yet reads as the rows the engine will write (read.js withPlan); the engine writes them when the full widget loads.
// The full widget loads on idle or on the first tap (lazy.js `peeks`, then upgraded('diet')). Three lines come only with it: the low-stock line (Grocery's stock),
// the faster-pace line and the training-day offer (both need the pace and automation code).
// A tap before that is held and nothing is lost: the full widget is asked for (ctx.ensure), it loads the day and redraws, and the same tap is replayed on the same control
// (found by its kind and place, because the rows now carry their stored ids). The pressed state comes from core/ui/press.js at the shell, so it shows at once.
import { BODIES_CORE, headTools, fitDiet } from './widget-views-core.js';
import { readBase, readExtras, withPlan, dayView, pinView } from '../../engines/diet/read.js';

// the widget's stylesheet comes first: the body is not drawn until it is in (lazy.js c.styled, 2 s at most). Only diet-widget.css (the sheets' and pages' rules come with the full app).
const style = (c, f = 'diet-widget') => (c.styled ? c.styled(`features/diet/${f}.css`) : Promise.resolve());
// a control's kind: row controls carry ids that change once the plan is stored, so those are left out; its place is its number among the controls of that kind (lazy.js c.hold)
const kind = (a) => (/^d\.(eat|skip|unrow|habit)\|/.test(a) ? a.split('|')[0] : a.replace(/^(d\.sheet\|meal)\|.*/, '$1'));

// h: the hub (store, today, kv); reg: {register}; c: lazy.js's ctx ({look?, link?, ensure?: (app) => Promise}); returns the peek's handle
export async function peek(h, reg, c = {}) {      // lazy.js PEEKS: via('../diet/peek.js', 'peek')
  const css = style(c), look = c.look || (() => document.documentElement.dataset.look || 'precision'); let ready = null, day = null;
  const read = () => {                                           // one read: the base, the habits, the pin and the open proposal, today's training-day override
    const t = h.today(); if (ready && day === t) return ready; day = t;
    return (ready = Promise.all([readBase(h.store, { today: t }), readExtras(h.store), h.kv ? Promise.resolve(h.kv.get('diet.trainday.' + t)).catch(() => null) : null, css]).then(([b, ex, tr]) => ({ t, b, ex, tr, S: withPlan(b.S, b.me, t, t) })));
  };
  reg.register({ type: 'diet', app: 'diet', title: 'Diet', icon: 'apple', async load(size) {
    const x = await read(), wide = size === 'W' || size === 'T', X = wide ? (await Promise.all([import('./widget-views-wide.js'), style(c, 'diet-wide')]))[0] : null;
    await (x.ex.ring && x.ex.ring.mode === 'single' ? import('./widget-views-single.js') : import('./widget-views-ring.js'));
    const v = { ...dayView(x.S, x.b.me, { today: x.t, off: 0, targets: x.b.targets, habits: x.ex.habits, trainday: x.tr, ring: x.ex.ring }), ...pinView(x.S, x.ex.pinId), ref: wide ? (await import('./ref.js')).REF : null, openProposal: x.ex.openProposal, fasterLine: '', trainProposal: '', needed: [], lows: [] };
    requestAnimationFrame(() => requestAnimationFrame(() => fitDiet()));          // the same row fit as the full widget
    return { body: (BODIES_CORE[size] || (wide ? X.BODIES_WIDE[size] : BODIES_CORE.L))(v, look()), tools: headTools(v, size) }; } });
  const hold = c.hold && c.hold('diet', { widget: '.widget[data-type="diet"]', ctl: '[data-act^="d."]', kind });   // taps before the full widget are held and replayed once on the same control
  return { upgraded: () => hold && hold.done() };
}
// no `peekDiet` alias: lazy.js loads `peek`, and Diet's first paint sits on its 8 KB budget (each byte counts; tools/release/widget-budget.json)
