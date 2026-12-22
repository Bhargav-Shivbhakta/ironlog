// The Skin peek: what Today draws first. The same views as the full widget (widget-views-core.js; the sizes above Small are imported when drawn) on a small read model (engines/skin/read.js: the routine, the shelf, the last days of
// ticks, tonight, this week's review; no engine, no sheets, no vault, no photos, no writes). It keeps nothing on the device: every draw is read from the store.
// The full widget loads on idle or on the first tap (lazy.js `peeks`, then upgraded('skin')). A tap before that is held and nothing is lost: the full widget is asked for
// (ctx.ensure), it loads and redraws, and the same tap is replayed on the same control. The pressed state comes from core/ui/press.js at the shell, so it shows at once.
import { widgetBody, headTools } from './widget-views-core.js';
import { viewOf } from './model-read.js';
import { fit } from './fit.js';
import { readSkin } from '../../engines/skin/read.js';

// the widget's stylesheet comes first: the body is not drawn until it is in (lazy.js c.styled, 2 s at most). Only skin-widget.css; the sheets' and screens' rules come with the full app.
const style = (c, f = 'skin-widget') => (c.styled ? c.styled(`features/skin/${f}.css`) : Promise.resolve());

// h: the hub (store, today, hhmm); reg: {register}; c: lazy.js's ctx ({look?, link?, ensure?: (app) => Promise}); returns the peek's handle
export async function peek(h, reg, c = {}) {      // lazy.js PEEKS: via('../skin/peek.js', 'peek')
  const css = style(c), look = c.look || (() => document.documentElement.dataset.look || 'precision');
  const draw = async (size, kind) => {
    const wide = size === 'W' || size === 'T', [S, X, R] = await Promise.all([readSkin(h.store, { today: h.today() }), wide ? Promise.all([import('./widget-views-wide.js'), style(c, 'skin-wide')]).then((x) => x[0]) : null, size === 'S' ? null : import('./widget-views-rows.js'), css]);          // Wide and Tall bring their own file and rules
    const m = { S, ...viewOf(S, { today: h.today, hhmm: h.hhmm, now: Date.now }) }; S.sec = S.rsec = m.slotDefault();
    requestAnimationFrame(() => requestAnimationFrame(() => fit()));
    return { body: widgetBody(m, size, look(), kind, X, R), tools: kind === 'streak' ? '' : headTools(m, size) };
  };
  reg.register({ type: 'skin', app: 'skin', title: 'Skin', icon: 'sparkles', load: (size) => draw(size, 'next') });
  reg.register({ type: 'skin-streak', app: 'skin', title: 'Skin streak', icon: 'flame', sizes: ['S'], load: () => draw('S', 'streak') });
  const onResize = () => fit(), hold = c.hold && c.hold('skin', { widget: '.widget[data-app="skin"]', ctl: '[data-act^="k."]' });   // taps before the full widget are held and replayed on the same control once it is in
  window.addEventListener('resize', onResize);
  return { upgraded: () => { window.removeEventListener('resize', onResize); if (hold) hold.done(); } };
}
export { peek as peekSkin };
