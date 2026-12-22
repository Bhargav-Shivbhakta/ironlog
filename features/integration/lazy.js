// The lazy widget registry of the shell. Every Today kind starts as a light stand-in (the frame, sizes, edit, add and move all work). The first time a
// kind is drawn, its app's feature file is imported, its engine is made by the hub, its CSS is linked, and the real widget takes the stand-in's place.
// Nothing of an app is loaded before then; its engine and rules still run at the shell (hub.start), so automations work with the app closed.
import { createRegistry } from '../../core/widgets/registry.js';
import { KINDS, CARDS } from '../today/catalog.js';

// which feature file draws which kinds, and the CSS it needs (paths from the site root)
export const APP_OF = { training: 'training', diet: 'diet', water: 'water', grocery: 'grocery', cook: 'grocery', budget: 'budget', chores: 'chores', todo: 'todo', upnext: 'todo', schedule: 'schedule', calendar: 'calendar', skin: 'skin', pledge: 'pledge', notes: 'notes', clock: 'clock' };
export const CSS = { training: ['training-widget', 'training-wide', 'training', 'insights', 'pages'], diet: ['diet-widget', 'diet-wide', 'diet', 'extra'], water: ['water-widget', 'water'], grocery: ['grocery', 'shared', 'cook'], budget: ['budget'], chores: ['chores-widget', 'chores'], todo: ['todo'], schedule: ['schedule'], calendar: ['calendar'], skin: ['skin-widget', 'skin-wide', 'skin', 'skin-app', 'skin-progress', 'skin-lap'], pledge: ['pledge'], notes: ['notes'], clock: ['clock'] };

const stand = (line) => (size) => (size === 'S' ? `<p class="widget-big">—</p><p class="widget-sub">${line}</p>` : `<p class="widget-sub">${line}</p><p class="wsub">Nothing to show yet.</p>`);

// the part of an app's stylesheets its peek needs (the rest links with the full app); the first-paint budget charges the peek for this part only (tools/release/budget.js)
export const PEEK_CSS = { diet: ['diet-widget'], skin: ['skin-widget'], training: ['training-widget'], water: ['water-widget'], chores: ['chores-widget'] };

// first-paint peeks (docs/briefs/peek-brief.txt): app -> async (h, registry, c) from features/<app>/peek.js. Each is a dynamic import, so nothing loads before that app's widget is first drawn.
// literal import() paths: the release build (esbuild) can only split and ship a file whose path it can read; a path built at run time (a `via(file)` helper) became a 404 in dist/
const pk = (load, name = 'peek') => async (h, r, c) => (await load())[name](h, r, c);
export const PEEKS = { clock: pk(() => import('../clock/peek.js')), diet: pk(() => import('../diet/peek.js')), skin: pk(() => import('../skin/peek.js')), training: pk(() => import('../training/peek.js')), budget: pk(() => import('../budget/peek.js'), 'peekBudget'), calendar: pk(() => import('../calendar/peek.js')), chores: pk(() => import('../chores/peek.js')), grocery: pk(() => import('../grocery/peek.js'), 'peekGrocery'),
  notes: pk(() => import('../notes/peek.js')), pledge: pk(() => import('../pledge/peek.js')), schedule: pk(() => import('../schedule/peek.js')), todo: pk(() => import('../todo/peek.js')), water: pk(() => import('../water/peek.js'), 'peekWater') };

// h: the hub, or a promise of it (the shell loads the hub while it draws the first screen). ctx: {who: () => name, look?, call?, transport?, link?: (cssHref) => void, loaders?}  link adds a stylesheet (browser); tests leave it out.
export function createLazyRegistry(h, ctx = {}) {
  const base = createRegistry(), handles = new Map(), real = new Map(), loading = new Map(), loaders = ctx.loaders, c = { who: () => 'You', ...ctx };
  const capture = { register(d) { real.set(d.type, { ...d, sizes: d.sizes || (base.get(d.type) || {}).sizes }); }, get: (t) => real.get(t) || base.get(t), list: () => base.list(), supports: (t, s) => base.supports(t, s) };
  // a peek asks for its real app with c.ensure(app) (a tap before the upgrade); the shell redraws when it is in
  if (!ctx.ensure) c.ensure = (app) => ensure(app).then((x) => { if (c.upgraded) c.upgraded(app); return x; });
  // helpers every peek shares (kept here so the peeks stay small): styled(rel) resolves when a stylesheet is in (link() adds it; 2 s at most), and hold(app, {widget, ctl, kind}) holds taps
  // on a peek's controls until the full app is in, then replays each once on the same control (found by kind(act) and its place among controls of that kind); returns {done}
  c.styled = c.styled || ((rel) => new Promise((ok) => { c.link?.(rel);       // the release build ships the sheet under a hashed name: wait for that one, never ask for the source name
    const l = [...(globalThis.document?.querySelectorAll('link') || [])].find((x) => x.href.endsWith('/' + (globalThis.window?.__assets?.[rel] || rel)));
    if (!l || l.sheet) ok(); else { l.onload = l.onerror = ok; setTimeout(ok, 2000); } }));
  c.hold = c.hold || ((app, { widget, ctl, kind = (a) => a, chg = null }) => {
    let full = false, up = null; const queued = new WeakSet(), same = (w, k) => [...w.querySelectorAll(ctl)].filter((x) => kind(x.dataset.act) === k);
    const done = () => { full = true; document.removeEventListener('change', heldChange, true); document.removeEventListener('click', held, true); document.removeEventListener('hub:upgraded', gone); }, gone = (u) => { if (u.detail === app) done(); };
    const upgrade = () => (up = up || Promise.resolve(c.ensure && c.ensure(app)).then(async (x) => { const w = (x && x.widget) || x; if (w && w.refresh) await w.refresh(); done(); }).catch((e) => { up = null; throw e; }));
    function held(e) {
      const t = !full && e.target.closest(ctl), w = t && t.closest(widget); if (!w) return;
      e.stopPropagation(); e.preventDefault(); if (queued.has(t)) return; queued.add(t);          // the same control tapped again before the app is in: one tap, done once
      const k = kind(t.dataset.act), n = same(w, k).indexOf(t), id = w.dataset.id, at = { clientX: e.clientX, clientY: e.clientY };
      upgrade().then(() => { const w2 = document.querySelector(`.widget[data-id="${globalThis.CSS.escape(id || '')}"]`) || document.querySelector(widget), el = same(w2, k)[Math.max(0, n)]; if (el) el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, ...at })); }).catch(() => {});
    }
    // typed fields (chg: a selector): a change before the app is in is held the same way and put back in the field, with its change event, once the app has redrawn
    function heldChange(e) {
      const t = !full && chg && e.target.closest(chg), w = t && t.closest(widget); if (!w) return;
      e.stopPropagation(); const k = t.dataset.chg, v = t.value, id = w.dataset.id;
      upgrade().then(() => { const w2 = document.querySelector(`.widget[data-id="${globalThis.CSS.escape(id || '')}"]`) || document.querySelector(widget), el = w2 && [...w2.querySelectorAll(chg)].find((x) => x.dataset.chg === k); if (el) { el.value = v; el.dispatchEvent(new Event('change', { bubbles: true })); } }).catch(() => {});
    }
    if (chg) document.addEventListener('change', heldChange, true);
    document.addEventListener('click', held, true); document.addEventListener('hub:upgraded', gone); return { done };
  });
  const peeks = ctx.peeks || {}, peekDefs = new Map(), peeking = new Map(), afterIdle = ctx.idle || ((f) => setTimeout(f, 1500));
  const peeked = async (app, type) => {
    if (!peeking.has(app)) peeking.set(app, Promise.resolve(h).then((hh) => peeks[app](hh, { register: (d) => peekDefs.set(d.type, d) }, c)).catch(() => {}));
    await peeking.get(app); return peekDefs.get(type);
  };
  const ensure = (app) => {
    if (!loading.has(app)) {
      for (const f of CSS[app] || []) c.link && c.link(`features/${app}/${f}.css`);
      loading.set(app, Promise.all([h, loaders || import('./loaders.js').then((m) => m.LOADERS)]).then(([hh, l]) => l[app](hh, capture, c)).then((x) => { handles.set(app, x); const w = (x && x.widget) || x; if (w && typeof w.route === 'function' && c.router && c.router.current()) Promise.resolve(w.route(c.router.current())).catch(() => {}); return x; }).catch((e) => { loading.delete(app); throw e; }));
    }
    return loading.get(app);
  };
  for (const [type, [title, app, icon, line]] of Object.entries(KINDS)) {
    const owner = APP_OF[type];
    if (CARDS.includes(type)) { base.register({ type, app, title, icon, lazy: true, load: async (size) => { const m = await import('../today/cards.js'); m.wire(); return m.body(type, size, () => Promise.resolve(h)); } }); continue; }
    if (type === 'photos') { base.register({ type, app, title, icon, lazy: true, private: true, load: async () => { c.link?.('features/today/today-settings.css'); const m = await import('../today/photos-widget.js'); m.wire(() => Promise.resolve(h)); return m.bodyHTML(); } }); continue; }
    if (type === 'insights') { base.register({ type, app, title, icon, lazy: true, load: async (size) => { c.link?.('features/today/today-settings.css'); const [d, p] = await Promise.all([import('../today/insights-data.js'), import('../today/insights-page.js')]); return p.widgetBody(size, await d.readInsights(await h)); } }); continue; }
    if (type === 'quicklinks' || type === 'ticks') { base.register({ type, app, title, icon, lazy: true, load: async (size) => (await import('../today/own-widgets.js')).body(type, size, () => Promise.resolve(h)) }); continue; }
    if (!owner) { base.register({ type, app, title, icon, placeholder: true, load: async (s) => stand(line)(s) }); continue; }
    base.register({ type, app, title, icon, lazy: true, async load(size) {
      // peek: an app that ships a small view + read model (ctx.peeks[app]) draws its first screen from that; its engine, sheets and automations load on idle (or the first tap, which calls ensure)
      if (peeks[owner] && !handles.has(owner)) { const d = await peeked(owner, type); if (d) { afterIdle(() => ensure(owner).then(() => c.upgraded && c.upgraded(owner))); return d.load(size); } }
      await ensure(owner); const d = real.get(type); if (!d) throw new Error(`${owner} did not register ${type}`); return d.load(size); } });
  }
  // the shell router tells every opened app that has a `route` (Diet's pages) where we are now
  const routed = (r) => Promise.all([...handles.values()].map((x) => { const w = (x && x.widget) || x; return w && typeof w.route === 'function' ? Promise.resolve(w.route(r)).catch(() => {}) : null; }));
  return { ...base, routed, get: (t) => { const r = real.get(t); return r ? { ...base.get(t), ...r } : base.get(t); }, load: (t, s) => base.load(t, s), ensure, upgrade: (app) => c.ensure(app), loaded: () => [...real.keys()],
    // redraw every opened app's widgets (after a rule changed something, or an Undo): each widget re-reads its data
    refreshAll: () => Promise.all([...handles.values()].map((x) => { const w = (x && x.widget) || x; return w && w.refresh ? Promise.resolve(w.refresh()).catch(() => {}) : null; })) };
}
