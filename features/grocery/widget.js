// The Grocery and Cook widgets on Today (first paint): registers S / M / L / Wide / Tall into the widget registry and draws the bodies from the model.
// Everything else (sheets, pages, camera, insights, every control's action) is in controller.js, which loads on the first tap or when the phone is idle,
// so the first screen costs only the views (peek brief, DONE §3). A tap before it is in is held, the controller loads, and the same tap is repeated.
import { groceryBody, headTools, todayLine } from './widget-views.js';
import { cookBody } from './cook-views.js';
import { fit } from './fit.js';
import { setCurrency, regionSymbol } from './html.js';
import { savePeek } from './peek.js';
import { viewOf } from './pages.js';

// deps: {model, cook (createCook), registry, today, uid?, router?, ...}
export function installGrocery(opts) {
  const { model: m, cook, registry, look = () => document.documentElement.dataset.look || 'precision', uid = null } = opts;
  let C = null, loaded = false, cooked = false, ctl = null, off = false;
  const keep = (type, size, body) => { try { const u = typeof uid === 'function' ? uid() : uid; savePeek(type, u, size, look(), body); } catch { /* no cache */ } return body; };
  const ensure = async () => { if (loaded) return; await m.load(); setCurrency(regionSymbol()); loaded = true; };   // Grocery draws without waiting for Diet
  const ensureCook = async () => { await ensure(); if (cooked || !cook) return; C = await cook.model(); cooked = true; };
  const wake = () => (ctl = ctl || import('./controller.js').then((x) => x.installController(opts)));
  registry.register({ type: 'grocery', app: 'grocery', title: 'Grocery', icon: 'shopping-basket',
    async load(size) { await ensure(); requestAnimationFrame(() => requestAnimationFrame(() => fit())); return { body: keep('grocery', size, groceryBody(m.D, size, m.ui)), tools: headTools(m.D, size), meta: m.D.wk !== m.D.active ? m.D.cur.label : '' }; } });
  if (cook) registry.register({ type: 'cook', app: 'diet', title: 'Cook together', icon: 'cooking-pot',
    async load(size) { await ensureCook(); requestAnimationFrame(() => requestAnimationFrame(() => fit())); if (!C || !C.people.some((p) => p.has)) return { empty: { text: 'Nothing planned to cook' } }; return { body: keep('cook', size, cookBody(C, size)) }; } });
  const first = (e) => { const t = e.target.closest && e.target.closest('[data-act^="g."],[data-act^="c."]'); if (!t || ctl || t.closest('[data-own="shell"]')) return;
    e.stopPropagation(); e.preventDefault(); wake().then(() => setTimeout(() => t.click(), 0)); };
  document.addEventListener('click', first, true);
  // the controller loads once the first screen is drawn and the shell is quiet (not while the apps wake up together)
  if (typeof setTimeout === 'function') setTimeout(() => { if (typeof requestIdleCallback === 'function') requestIdleCallback(() => wake().catch(() => {}), { timeout: 4000 }); else wake().catch(() => {}); }, 3000);
  const call = (k) => async (...a) => { const c = await wake(); return c[k](...a); };
  return { refresh: async () => { if (ctl) return (await ctl).refresh(); loaded = false; cooked = false; await ensureCook();   // not loaded yet: redraw the bodies here, the sheets are not needed
      for (const el of document.querySelectorAll('.widget[data-type="grocery"],.widget[data-type="cook"]')) { const size = el.dataset.size, body = el.querySelector('.widget-body'); if (!body) continue; if (el.dataset.type === 'grocery') body.innerHTML = keep('grocery', size, groceryBody(m.D, size, m.ui)); else if (C && C.people.some((p) => p.has)) body.innerHTML = keep('cook', size, cookBody(C, size)); }
      fit(); }, show: call('show'), open: call('show'), ready: async () => { await wake(); }, route: async (r) => { if (viewOf(r && r.name) || ctl) { const c = await wake(); return c.route(r); } }, todayLine: () => todayLine(m.D),   // any other route needs nothing loaded
    get acts() { return []; }, dispose() { off = true; document.removeEventListener('click', first, true); if (ctl) ctl.then((c) => c.dispose()); void off; } };
}
