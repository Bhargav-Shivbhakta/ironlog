// The Diet peek: what Today draws first. The same views as the full widget (widget-views-core.js; Wide and Tall are imported when drawn) on a small read model
// (engines/diet/read.js: foods, recipes, meals, the diary window and four small records; no engine, no sheets, no Grocery, no automations, no writes). A day whose plan
// is not stored yet reads as the rows the engine will write (read.js withPlan); the engine writes them when the full widget loads.
// The full widget loads on idle or on the first tap (lazy.js `peeks`, then upgraded('diet')). Three lines come only with it: the low-stock line (Grocery's stock),
// the faster-pace line and the training-day offer (both need the pace and automation code).
// A tap before that is held and nothing is lost: the full widget is asked for (ctx.ensure), it loads the day and redraws, and the same tap is replayed on the same control
// (found by its kind and place, because the rows now carry their stored ids). The pressed state comes from core/ui/press.js at the shell, so it shows at once.
import { BODIES_CORE, headTools } from './widget-views-core.js';
import { REF } from './ref.js';
import { readBase, readExtras, withPlan, dayView, pinView } from '../../engines/diet/read.js';

// the stylesheet comes first: the body is not drawn until it is in (or a moment has passed), so nothing is ever shown unstyled. Only the widget's own rules (diet-widget.css);
// the sheets' and pages' rules (diet.css, extra.css) come with the full app. The shell's link() is used when there is one, so the full app finds the same file already in.
const CSS_REL = 'features/diet/diet-widget.css', linked = () => [...document.querySelectorAll('link[rel="stylesheet"]')].find((x) => /diet-widget/.test(x.href));
let cssP = null;
const cssOnce = (c) => cssP || (cssP = new Promise((ok) => {
  if (c.link) c.link(CSS_REL); let l = linked(); if (!l) { l = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: new URL('./diet-widget.css', import.meta.url).href }); document.head.append(l); }
  if (l.sheet) return ok(); l.addEventListener('load', ok); l.addEventListener('error', ok); setTimeout(ok, 2000);
}));
// a control's kind and place: the same kind of control, the n-th of them in the widget. Row controls carry ids that change when the plan is stored, so those are left out.
const kind = (a) => { const p = a.split('|'); return p[0] === 'd.eat' || p[0] === 'd.skip' || p[0] === 'd.unrow' || p[0] === 'd.habit' ? p[0] : p[0] === 'd.sheet' && p[1] === 'meal' ? 'd.sheet|meal' : a; };
const same = (w, k) => [...w.querySelectorAll('[data-act^="d."]')].filter((x) => kind(x.dataset.act) === k);

// h: the hub (store, today, kv); reg: {register}; c: lazy.js's ctx ({look?, ensure?: (app) => Promise}); returns the peek's handle
export async function peek(h, reg, c = {}) {      // lazy.js PEEKS: via('../diet/peek.js', 'peek')
  const css = cssOnce(c);
  const look = c.look || (() => document.documentElement.dataset.look || 'precision'); let full = false, loadedFor = null, ready = null, up = null;
  const ensure = () => {                                         // one read: the base, the habits, the pin and the open proposal, today's training-day override
    if (ready && loadedFor === h.today()) return ready; const t = loadedFor = h.today();
    return (ready = Promise.all([readBase(h.store, { today: t }), readExtras(h.store), h.kv ? Promise.resolve(h.kv.get('diet.trainday.' + t)).catch(() => null) : null]).then(([b, ex, tr]) => ({ t, me: b.me, S: withPlan(b.S, b.me, t, t), targets: b.targets, ex, tr })));
  };
  reg.register({ type: 'diet', app: 'diet', title: 'Diet', icon: 'apple', async load(size) { const [x] = await Promise.all([ensure(), css]), wide = size === 'W' || size === 'T', X = wide ? await import('./widget-views-wide.js') : null;
    const v = { ...dayView(x.S, x.me, { today: x.t, off: 0, targets: x.targets, habits: x.ex.habits, trainday: x.tr }), ...pinView(x.S, x.ex.pinId), ref: REF, openProposal: x.ex.openProposal, fasterLine: '', trainProposal: '', needed: [], lows: [] };
    return { body: (BODIES_CORE[size] || (wide ? X.BODIES_WIDE[size] : BODIES_CORE.L))(v, look()), tools: headTools(v, size) }; } });
  // taps before the full widget: hold, ask for it, let it load the day, replay on the same control
  const waiting = [], done = () => { full = true; document.removeEventListener('click', held, true); document.removeEventListener('hub:upgraded', gone); waiting.splice(0).forEach((f) => f()); }, gone = (u) => { if (u.detail === 'diet') done(); };
  const upgrade = () => (up = up || (c.ensure ? Promise.resolve(c.ensure('diet')).then(async (x) => { const w = (x && x.widget) || x; if (w && w.refresh) await w.refresh(); done(); }) : new Promise((ok) => waiting.push(ok))));
  const held = (e) => {
    if (full) return; const t = e.target.closest('[data-act^="d."]'), w = t && t.closest('.widget[data-type="diet"]'); if (!t || !w) return;
    e.stopPropagation(); e.preventDefault(); const k = kind(t.dataset.act), n = same(w, k).indexOf(t), id = w.dataset.id, at = { clientX: e.clientX, clientY: e.clientY };
    upgrade().then(() => {
      const w2 = (id && document.querySelector(`.widget[data-id="${CSS.escape(id)}"]`)) || document.querySelector('.widget[data-type="diet"]'), el = w2 && same(w2, k)[Math.max(0, n)];
      if (el) el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, ...at }));
    }).catch(() => {});
  };
  document.addEventListener('click', held, true); document.addEventListener('hub:upgraded', gone);
  return { upgraded: done };
}
export { peek as peekDiet };
