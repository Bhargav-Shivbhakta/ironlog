// The Training peek: what Today draws first. The same views as the full widget (one file per size, only the size on screen loads; Wide and Tall add peek-wide.js) on the same state builder as the
// full model (model-read.js) fed by the read engine (engines/training/read.js on plan-core.js and progression-core.js, the maths the first screen needs: the plan, the day, the check-in, last time and progression, the plan-settings docs, the live
// session and the rests of this device; reads only, no writes). Small, Medium and Large leave out the streak, goals and devices (model-extras.js), which only Wide and Tall draw, and each exercise's best, which only the sheets draw.
// The full widget loads on idle or on the first tap (lazy.js `peeks`, then upgraded('training')). A tap or a typed value before that is held and nothing is lost: the full
// widget is asked for (ctx.ensure), it loads and redraws, and the same tap or value is replayed on the same control. The pressed state comes from core/ui/press.js at the shell.
// Today's state comes first from the device (peek-snap.js: the last first screen the full widget drew today), so the first paint needs no reads; without one, the
// reads load (peek-read.js) and build it from the store as before.
import { viewOf } from './model-view.js';
import { readSnap } from './peek-snap.js';

// the views of the size on screen load beside the data (one file per size: widget-views-s.js, -m.js, -l.js; Wide and Tall add widget-views-wide.js); literal paths for the release build
const VIEWS = { S: () => import('./widget-views-s.js'), M: () => import('./widget-views-m.js') }, viewsFor = (size) => (VIEWS[size] || (() => import('./widget-views-l.js')))();
// the widget's stylesheet comes first: the body is not drawn until it is in (lazy.js c.styled, 2 s at most). Only training-widget.css; the rest comes with the full app.
const style = (c, f = 'training-widget') => (c.styled ? c.styled(`features/training/${f}.css`) : Promise.resolve());

// h: the hub (store, kv, today, now, me, ports, shims); reg: {register}; c: lazy.js's ctx ({look?, link?, ensure?, styled?, hold?}); returns the peek's handle
export async function peek(h, reg, c = {}) {      // lazy.js PEEKS: via('../training/peek.js', 'peek')
  let fit = null; const css = style(c), look = c.look || (() => document.documentElement.dataset.look || 'precision');
  reg.register({ type: 'training', app: 'training', title: 'Training logger', icon: 'dumbbell', async load(size) {
    const wide = size === 'W' || size === 'T', V = viewsFor(size), snap = await readSnap(h.kv, h.today());
    if (!snap && wide) { import('./peek-wide.js'); style(c, 'training-wide'); }          // without a kept state: the Wide and Tall part loads beside the reads, not after them
    const read = snap ? null : import('./peek-read.js').then((r) => r.readPeek(h, wide, c, style));
    const XW = wide ? (snap ? Promise.all([import('./widget-views-wide.js'), style(c, 'training-wide')]).then((a) => a[0]) : read.then((r) => r.X)) : null;     // Wide and Tall: their views
    const [S, B, X] = await Promise.all([snap || read.then((r) => r.S), V, XW, css]);
    const m = { get state() { return S; }, ...viewOf(() => S, { now: h.now }) };
    if (B.fit) { fit = B.fit; requestAnimationFrame(() => requestAnimationFrame(() => fit())); }      // L, Wide and Tall have rows that show only while they fit; S and M have none
    return { body: size === 'S' ? B.bodyS(m, look()) : size === 'M' ? B.bodyM(m) : wide ? X.bodyWT(m, size) : B.bodyL(m), tools: B.headTools(m, size) };
  } });
  const onResize = () => fit && fit(), hold = c.hold && c.hold('training', { widget: '.widget[data-type="training"]', ctl: '[data-act^="t."]', chg: '[data-chg]' });   // taps and typed values before the full widget are held and replayed
  window.addEventListener('resize', onResize);
  return { upgraded: () => { window.removeEventListener('resize', onResize); if (hold) hold.done(); } };
}
export { peek as peekTraining };
