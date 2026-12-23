// The Chores peek: what Today draws first. The same views and model as the full widget (widget-views-core.js, model-read.js; Wide and Tall are imported when drawn) on a small read model: the engine's board
// without its extras (engines/chores/board.js; no stats, workload, rooms, plan or fair-share), from four reads. The full widget (widget.js, host.js, the engine)
// loads on idle or on the first tap (lazy.js `peeks`, then upgraded('chores')). A tap before that is held, the full widget is asked for (ctx.ensure), and the same tap
// is replayed on the same control once it is in. The pressed state comes from core/ui/press.js at the shell, so it shows at once.
import { createRead } from './model-read.js';
import { stateFrom, boardCore } from '../../engines/chores/board.js';
import { addDays } from '../../engines/time/civil.js';

// the peek links only the S/M/L rules (chores-widget.css, made by css-split.py from chores.css); the Wide and Tall bodies, and a missing file, load the whole chores.css
const link = (file, attr, bad) => { if (typeof document === 'undefined' || document.querySelector(`link[${attr}]`)) return; const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = new URL(file, import.meta.url).href; l.setAttribute(attr, '1'); if (bad) l.onerror = bad; document.head.append(l); };
const fullCss = () => link('./chores.css', 'data-chores-css'), cssOnce = () => link('./chores-widget.css', 'data-chores-wcss', fullCss);
// the frame sets the widget's final size after the body is in: fit again whenever a body changes size (once per body)
let fit = () => {}, ro = null; const watch = () => ro && document.querySelectorAll('.widget[data-type="chores"] .widget-body').forEach((b) => ro.observe(b));      // observing a body twice does nothing

// h: the hub (store, today, hhmm, me, people, nameOf); reg: {register}; c: lazy.js's ctx ({ensure?: (app) => Promise})
export async function peek(h, reg, c = {}) {      // lazy.js PEEKS: via('../chores/peek.js', 'peek')
  cssOnce();
  const store = h.store, none = async () => null;
  const E = { d: { me: h.me, people: h.people, today: h.today }, nameOf: h.nameOf, fair: { view: none }, setup: { done: async () => true }, points: { get: none },
    async board(who) {       // load() of the engine: the chores, the last 90 days of the log, the two settings records; then the board core
      const t = h.today(), [rows, history, hh, my] = await Promise.all([store.query('chores', []), store.query('choreLog', [['date', '>=', addDays(t, -90)]]), store.get({ kind: 'settings', id: 'chores', owner: null }), store.get({ kind: 'settings', id: 'chores' })]);
      return boardCore(stateFrom({ rows, history, h: hh || {}, my: my || {}, syncOf: () => ({}), today: t }), { who, today: t, people: h.people(), nowHM: h.hhmm() });
    } };
  const m = createRead({ engine: E, who: h.me, people: h.people, nameOf: h.nameOf, today: h.today, kv: h.kv });
  let loading = null, full = false; const ensure = () => (m.b ? Promise.resolve() : (loading = loading || m.load()));
  reg.register({ type: 'chores', app: 'chores', title: 'Chores', icon: 'spray-can',
    async load(size) { const [, V, { decorate }, F] = await Promise.all([ensure(), import('./widget-views-core.js'), import('./decorate.js'), import('./fit.js')]);      // the views of one widget load beside the data: they are not part of the first script
      fit = F.fit; if (!ro && typeof ResizeObserver !== 'undefined') ro = new ResizeObserver(() => fit());
      if (!V.BODIES_CORE[size]) fullCss(); const draw = V.BODIES_CORE[size] || (await import('./widget-views-wide.js')).BODIES_WIDE[size]; const settle = () => { decorate(m); fit(); watch(); }; requestAnimationFrame(() => requestAnimationFrame(() => settle()));      // the frame has put the body in place and the stylesheet is in: decorate and fit
      return { body: m.b.all.length ? draw(m) : V.emptyBody(m, size), tools: V.headTools(m, size), meta: size === 'M' ? V.headMeta(m, 'M') : '' }; } });
  window.addEventListener('resize', () => fit());
  const waiting = [], done = () => { full = true; document.removeEventListener('click', held, true); document.removeEventListener('hub:upgraded', up); waiting.splice(0).forEach((f) => f()); }, up = (u) => { if (u.detail === 'chores') done(); };
  const held = (e) => {
    if (full) return; const t = e.target.closest('[data-act^="c."]'); if (!t || t.closest('[data-type="cook"],[data-type="grocery"],[data-own="shell"]')) return;      // Cook together's controls are c.* too
    e.stopImmediatePropagation(); e.preventDefault();      // Immediate: the full widget listens on the document too, and would act on this tap before the replay does const act = t.dataset.act;
    (c.ensure ? Promise.resolve(c.ensure('chores')).then(done) : new Promise((ok) => waiting.push(ok))).then(() => {
      const el = t.isConnected ? t : [...document.querySelectorAll('[data-act]')].find((x) => x.dataset.act === act);
      if (el) el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, clientX: e.clientX, clientY: e.clientY }));
    }).catch(() => {});
  };
  document.addEventListener('click', held, true); document.addEventListener('hub:upgraded', up);
  return { upgraded: done };
}
export { peek as peekChores };
