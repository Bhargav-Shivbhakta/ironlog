// The Water peek: what Today draws first. The same views as the full widget (views.js; the sizes above Small are imported when drawn) on a small read model (engines/water/read.js: three reads, no engine,
// no sheets, no automations, no services). The Wide and Tall bodies (laptop only) are a second small file, imported when one of those sizes is drawn). The full widget (widget.js + the engine) loads on idle or on the first tap (lazy.js `peeks`, then upgraded('water')).
// A tap before the engine is in is not lost: it is held, the full widget is asked for (ctx.ensure), and the same tap is replayed on the same control once it is in.
// The pressed state comes from core/ui/press.js at the shell, so it shows at once.
import { BODIES_CORE } from './views-core.js';
import { streak } from '../../engines/water/totals.js';
import { RULES } from '../../engines/water/config.js';
import { stateFrom, windowFrom, readView } from '../../engines/water/read.js';

const cssOnce = () => { if (!document.querySelector('link[data-water-peek-css]')) { const l = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: new URL('./water-widget.css', import.meta.url).href }); l.setAttribute('data-water-peek-css', ''); document.head.append(l); } };

// h: the hub (store, today, nowMin); reg: {register}; c: lazy.js's ctx ({look?, ensure?: (app) => Promise}); returns the peek's handle
export async function peek(h, reg, c = {}) {      // lazy.js PEEKS: via('../water/peek.js', 'peekWater')
  cssOnce();
  const look = c.look || (() => document.documentElement.dataset.look || 'precision'); let full = false, loadedFor = null, ready = null;
  const ensure = () => {                                         // one read of the settings, the plan template and the 120-day window (what the engine's load reads, minus the pantry ledger)
    if (ready && loadedFor === h.today()) return ready; const t = loadedFor = h.today();
    return (ready = Promise.all([h.store.get({ kind: 'waterPlan', id: 'settings' }), h.store.get({ kind: 'waterPlan', id: 'template' }), h.store.query('water', [['date', '>=', windowFrom(t)]])]).then(async ([set, tpl, days]) => { const w = stateFrom({ set, tpl, days, today: t });
      return streak(w, t) < RULES.windowDays - 1 ? w : (await import('../../engines/water/older.js')).loadOlder(h.store, w, t); }));
  };
  reg.register({ type: 'water', app: 'water', title: 'Water', icon: 'droplet', async load(size) { const wide = size === 'W' || size === 'T', small = size === 'S', [w, X] = await Promise.all([ensure(), wide ? import('./views-wide.js') : small ? null : import('./views-l.js')]);
    if (wide) X.fitWhenSized();            // S, M and L have no rows that wait for room; Wide and Tall do (fit.js), and the frame sets their final size after the body is in
    return { body: (BODIES_CORE[size] || (wide ? X.BODIES_WIDE[size] : size === 'M' ? X.bodyM : X.bodyL))(readView(w, { today: h.today(), now: h.nowMin() }), look()) }; } });
  // taps before the full widget: hold, ask for it, replay on the same control
  const waiting = [], done = () => { full = true; document.removeEventListener('click', held, true); document.removeEventListener('hub:upgraded', up); waiting.splice(0).forEach((f) => f()); }, up = (u) => { if (u.detail === 'water') done(); };
  const held = (e) => {
    if (full) return; const t = e.target.closest('[data-act^="wt."],[data-scrub]'); if (!t) return;
    e.stopPropagation(); e.preventDefault(); const act = t.dataset.act, at = { clientX: e.clientX, clientY: e.clientY };
    (c.ensure ? Promise.resolve(c.ensure('water')).then(done) : new Promise((ok) => waiting.push(ok))).then(() => {
      const el = t.isConnected ? t : [...document.querySelectorAll(act ? '[data-act]' : '[data-scrub]')].find((x) => !act || x.dataset.act === act);
      if (el) el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, ...at }));
    }).catch(() => {});
  };
  document.addEventListener('click', held, true); document.addEventListener('hub:upgraded', up);
  return { upgraded: done };
}
export { peek as peekWater };
