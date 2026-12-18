// The Diet peek: what Today draws first. The same views as the full widget (widget-views-core.js; Wide and Tall are imported when drawn) on a small read model
// (engines/diet/read.js: foods, recipes, meals, the diary window and three small records; no engine, no sheets, no Grocery, no automations, no writes). A day whose plan
// is not stored yet reads as the rows the engine will write (read.js withPlan); the engine writes them when the full widget loads.
// The full widget loads on idle or on the first tap (lazy.js `peeks`, then upgraded('diet')). Three lines come only with it: the low-stock line (Grocery's stock),
// the faster-pace line and the training-day offer (both need the pace and automation code).
// A tap before that is held and nothing is lost: the full widget is asked for (ctx.ensure), it loads the day and redraws, and the same tap is replayed on the same control
// (found by its kind and place, because the rows now carry their stored ids). The pressed state comes from core/ui/press.js at the shell, so it shows at once.
import { BODIES_CORE, headTools } from './widget-views-core.js';
import { readBase, readExtras, withPlan, dayView, pinView } from '../../engines/diet/read.js';

// the widget's stylesheet comes first: the body is not drawn until it is in (or 2 s have passed), so nothing is shown unstyled. Only diet-widget.css (the sheets' and pages' rules
// come with the full app). The shell's link() is used when there is one, so the full app finds the same file already in.
const style = (c, f = 'diet-widget') => new Promise((ok) => {
  if (c.link) c.link(`features/diet/${f}.css`); const l = [...document.querySelectorAll('link[rel="stylesheet"]')].find((x) => x.href.includes(f)) || document.head.appendChild(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: new URL(`./${f}.css`, import.meta.url).href }));
  if (l.sheet) ok(); else { l.onload = l.onerror = ok; setTimeout(ok, 2000); }
});
// a control's kind: row controls carry ids that change once the plan is stored, so those are left out; its place is its number among the controls of that kind
const kind = (a) => (/^d\.(eat|skip|unrow|habit)\|/.test(a) ? a.split('|')[0] : a.replace(/^(d\.sheet\|meal)\|.*/, '$1'));
const same = (w, k) => [...w.querySelectorAll('[data-act^="d."]')].filter((x) => kind(x.dataset.act) === k);

// h: the hub (store, today, kv); reg: {register}; c: lazy.js's ctx ({look?, link?, ensure?: (app) => Promise}); returns the peek's handle
export async function peek(h, reg, c = {}) {      // lazy.js PEEKS: via('../diet/peek.js', 'peek')
  const css = style(c), look = c.look || (() => document.documentElement.dataset.look || 'precision'); let full = false, ready = null, up = null, day = null; const queued = new WeakSet();
  const read = () => {                                           // one read: the base, the habits, the pin and the open proposal, today's training-day override
    const t = h.today(); if (ready && day === t) return ready; day = t;
    return (ready = Promise.all([readBase(h.store, { today: t }), readExtras(h.store), h.kv ? Promise.resolve(h.kv.get('diet.trainday.' + t)).catch(() => null) : null, css]).then(([b, ex, tr]) => ({ t, b, ex, tr, S: withPlan(b.S, b.me, t, t) })));
  };
  reg.register({ type: 'diet', app: 'diet', title: 'Diet', icon: 'apple', async load(size) {
    const x = await read(), wide = size === 'W' || size === 'T', X = wide ? (await Promise.all([import('./widget-views-wide.js'), style(c, 'diet-wide')]))[0] : null;
    const v = { ...dayView(x.S, x.b.me, { today: x.t, off: 0, targets: x.b.targets, habits: x.ex.habits, trainday: x.tr }), ...pinView(x.S, x.ex.pinId), ref: wide ? (await import('./ref.js')).REF : null, openProposal: x.ex.openProposal, fasterLine: '', trainProposal: '', needed: [], lows: [] };
    return { body: (BODIES_CORE[size] || (wide ? X.BODIES_WIDE[size] : BODIES_CORE.L))(v, look()), tools: headTools(v, size) }; } });
  // taps before the full widget: hold, ask for it, let it load the day, replay on the same control
  const done = () => { full = true; document.removeEventListener('click', held, true); document.removeEventListener('hub:upgraded', gone); }, gone = (u) => { if (u.detail === 'diet') done(); };
  const upgrade = () => (up = up || Promise.resolve(c.ensure && c.ensure('diet')).then(async (x) => { const w = (x && x.widget) || x; if (w && w.refresh) await w.refresh(); done(); }).catch((e) => { up = null; throw e; }));
  function held(e) {
    const t = !full && e.target.closest('[data-act^="d."]'), w = t && t.closest('.widget[data-type="diet"]'); if (!w) return;
    e.stopPropagation(); e.preventDefault(); if (queued.has(t)) return; queued.add(t);          // the same control tapped again before the app is in: one tap, done once
    const k = kind(t.dataset.act), n = same(w, k).indexOf(t), id = w.dataset.id, at = { clientX: e.clientX, clientY: e.clientY };
    upgrade().then(() => {
      const w2 = document.querySelector(`.widget[data-id="${CSS.escape(id || '')}"]`) || document.querySelector('.widget[data-type="diet"]'), el = same(w2, k)[Math.max(0, n)];
      if (el) el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, ...at }));
    }).catch(() => {});
  }
  document.addEventListener('click', held, true); document.addEventListener('hub:upgraded', gone);
  return { upgraded: done };
}
export { peek as peekDiet };
