// The lazy widget registry of the shell. Every Today kind starts as a light stand-in (the frame, sizes, edit, add and move all work). The first time a
// kind is drawn, its app's feature file is imported, its engine is made by the hub, its CSS is linked, and the real widget takes the stand-in's place.
// Nothing of an app is loaded before then; its engine and rules still run at the shell (hub.start), so automations work with the app closed.
import { createRegistry } from '../../core/widgets/registry.js';
import { KINDS, CARDS } from '../today/catalog.js';

// which feature file draws which kinds, and the CSS it needs (paths from the site root)
export const APP_OF = { training: 'training', diet: 'diet', water: 'water', grocery: 'grocery', cook: 'grocery', budget: 'budget', chores: 'chores', todo: 'todo', upnext: 'todo', schedule: 'schedule', calendar: 'calendar', skin: 'skin', pledge: 'pledge', notes: 'notes', clock: 'clock' };
export const CSS = { training: ['training-widget', 'training-wide', 'training', 'insights', 'pages'], diet: ['diet-widget', 'diet-wide', 'diet', 'extra'], water: ['water-widget', 'water'], grocery: ['grocery', 'shared', 'cook'], budget: ['budget'], chores: ['chores-widget', 'chores'], todo: ['todo'], schedule: ['schedule'], calendar: ['calendar'], skin: ['skin-widget', 'skin-wide', 'skin', 'skin-app', 'skin-progress', 'skin-lap'], pledge: ['pledge'], notes: ['notes'], clock: ['clock'] };

const stand = (line) => (size) => (size === 'S' ? `<p class="widget-big">—</p><p class="widget-sub">${line}</p>` : `<p class="widget-sub">${line}</p><p class="wsub">Nothing to show yet.</p>`);

// loaders: app -> async (hub, registry, ctx) that calls the app's register with the hub's engine
export const LOADERS = {
  async training(h, registry, c) {
    const [{ registerTraining }, { createModel }, { baseProfile }] = await Promise.all([import('../training/register.js'), import('../training/model.js'), import('../training/profile.js')]);
    const engine = await h.engine('training'), profile = baseProfile(h.today());
    const model = createModel({ engine, store: h.store, today: h.today, now: h.now, kv: h.kv, profile, units: {}, profileId: h.me(), diet: h.shims.trainingDiet, partnerStreak: async () => null, ...h.ports.training, circles: h.circles() });
    return registerTraining({ model, registry, who: c.who(), engine, today: h.today, dietEngine: () => h.engine('diet') });
  },
  async diet(h, registry, c) { const { registerDiet } = await import('../diet/register.js'); return registerDiet({ router: c.router, registry, bus: h.bus, today: h.today, kv: h.kv, engine: await h.engine('diet'), grocery: { read: h.shims.dietInventory().read, write: h.shims.dietInventory().write }, ports: h.shims.dietPorts(), transport: c.transport, look: c.look }); },
  async water(h, registry, c) { const { registerWater } = await import('../water/register.js'); return registerWater({ registry, bus: h.bus, today: h.today, nowMin: h.nowMin, kv: h.kv, engine: await h.engine('water'), store: h.store, social: { me: h.me(), meName: h.nameOf(h.me()), members: () => h.people().filter((x) => x !== h.me()).map((uid) => ({ uid, name: h.nameOf(uid) })), circles: h.circles, call: c.call }, call: c.call, look: c.look, notify: h.notifier('water') }); },
  async grocery(h, registry, c) {
    const [{ registerGrocery }, { createModel }, { createServices }, { createCook }, { groceryBusy, wireGrocery }] = await Promise.all([import('../grocery/register.js'), import('../grocery/model.js'), import('../../engines/grocery/services.js'), import('../../engines/grocery/cook-engine.js'), import('./grocery-wire.js')]);
    const engine = await h.engine('grocery'), services = createServices({ call: c.call, fetchJson: async (u) => (await fetch(u)).json(), kv: h.kv, flags: {}, online: () => (typeof navigator === 'undefined' ? true : navigator.onLine) });
    const automations = { live: false, modes: () => ({}), locked: () => ({}), proposals: [], log: [], load: async () => ({}), setMode: async () => ({ error: 'Automations are still loading' }), undo: async () => null };   // until family-plugin swaps in the shell's engine (asGroceryAutomations): no second engine, nothing proposed twice
    const people = () => h.people().map((id) => ({ id, name: h.nameOf(id), allergies: [] }));
    const model = createModel({ engine, services, automations, people, today: h.today, ports: { budgetLeft: async () => (await h.adapter('budget')).monthLeft(), busy: (x) => groceryBusy(h, x) } });
    services.refresh(); wireGrocery(h, c);       // neither holds up the first screen: the server's answer and the family set-up arrive when they arrive
    const cook = createCook({ bus: h.bus, diet: h.shims.cookDiet(), kv: h.kv, today: h.today, hour: () => Math.floor(h.nowMin() / 60), me: h.me(), canEditPartner: () => h.mayEdit(h.people().find((x) => x !== h.me()), 'meals'), timers: async (o) => (await h.engine('clock')).addTimer(o) });
    return registerGrocery({ registry, today: h.today, model, cook, look: c.look, router: c.router, uid: h.me() });
  },
  async budget(h, registry, c) { const { registerBudget } = await import('../budget/register.js'); const t = await h.adapter('todo'); return registerBudget({ registry, bus: h.bus, today: h.today, engine: await h.engine('budget'), members: () => h.people().map((id) => ({ uid: id, displayName: h.nameOf(id) })), call: c.call, addTask: (x) => t.add(x), storage: h.storage, look: c.look }); },
  async chores(h, registry, c) { const { registerChores } = await import('../chores/register.js'); const g = h.shims.chores().grocery; return registerChores({ registry, bus: h.bus, today: h.today, hhmm: h.hhmm, kv: h.kv, engine: await h.engine('chores'), who: h.me, people: h.people, nameOf: h.nameOf, grocery: g, schedule: { freeSlots: h.shims.chores().freeSlots }, router: c.router, look: c.look }); },
  async todo(h, registry, c) { const { registerTodo } = await import('../todo/register.js'); return registerTodo({ registry, bus: h.bus, today: h.today, nowMin: h.nowMin, kv: h.kv, engine: await h.engine('todo'), store: h.store, sources: undefined, call: c.call, router: c.router, look: c.look }); },
  async calendar(h, registry, c) { const { registerCalendar } = await import('../calendar/register.js'); return registerCalendar({ registry, bus: h.bus, today: h.today, nowMin: h.nowMin, kv: h.kv, engine: await h.engine('calendar'), call: c.call, onOpen: (app, ref) => { if (c.router) c.router.go(app, ref ? { id: ref } : undefined); } }); },   // "Open in To-Do / Chores"
  async skin(h, registry, c) { const { registerSkin } = await import('../skin/register.js'); const engine = await h.engine('skin'); return registerSkin({ registry, bus: h.bus, today: h.today, hhmm: h.hhmm, kv: h.kv, engine, services: engine.services, look: c.look }); },
  async pledge(h, registry, c) { const { registerPledge } = await import('../pledge/register.js'); return registerPledge({ registry, bus: h.bus, today: h.today, nowMin: h.nowMin, kv: h.kv, engine: await h.engine('pledge'), people: () => h.people().map((uid) => ({ uid, name: h.nameOf(uid) })), me: h.me, automations: h.automations || null, store: h.store, look: c.look }); },
  async notes(h, registry, c) { const { registerNotes } = await import('../notes/register.js'); return registerNotes({ registry, bus: h.bus, today: h.today, nowMin: h.nowMin, kv: h.kv, engine: await h.engine('notes'), look: c.look }); },
  async clock(h, registry, c) { const { registerClock } = await import('../clock/register.js'); const engine = await h.engine('clock'); return registerClock({ registry, bus: h.bus, today: h.today, hhmm: h.hhmm, kv: h.kv, engine, autoLoader: async () => (await import('../../engines/clock/rules.js')).createClockAutomations(engine, { kv: h.kv, bus: h.bus }), look: c.look }); },
  async schedule(h, registry, c) { const { registerSchedule } = await import('../schedule/register.js'); return registerSchedule({ registry, bus: h.bus, today: h.today, hhmm: h.hhmm, kv: h.kv, engine: await h.engine('schedule'), deps: { ...h.shims.schedule(), call: c.call, person: () => { const get = (k) => { try { return localStorage.getItem('hub.' + k); } catch { return null; } }, them = h.people().find((x) => x !== h.me()), viewing = !!get('viewAs'), uid = viewing ? h.me() : them; return { on: get('switchPerson') === '1' && !!them, viewing, name: uid ? h.nameOf(uid) : '' }; } }, nameOf: h.nameOf, look: c.look }); },
};

// the part of an app's stylesheets its peek needs (the rest links with the full app); the first-paint budget charges the peek for this part only (tools/release/budget.js)
export const PEEK_CSS = { diet: ['diet-widget'], skin: ['skin-widget'], training: ['training-widget'], water: ['water-widget'], chores: ['chores-widget'] };

// first-paint peeks (docs/briefs/peek-brief.txt): app -> async (h, registry, c) from features/<app>/peek.js. Each is a dynamic import, so nothing loads before that app's widget is first drawn.
// literal import() paths: the release build (esbuild) can only split and ship a file whose path it can read; a path built at run time (a `via(file)` helper) became a 404 in dist/
const pk = (load, name = 'peek') => async (h, r, c) => (await load())[name](h, r, c);
export const PEEKS = { clock: pk(() => import('../clock/peek.js')), diet: pk(() => import('../diet/peek.js')), skin: pk(() => import('../skin/peek.js')), training: pk(() => import('../training/peek.js')), budget: pk(() => import('../budget/peek.js'), 'peekBudget'), calendar: pk(() => import('../calendar/peek.js')), chores: pk(() => import('../chores/peek.js')), grocery: pk(() => import('../grocery/peek.js'), 'peekGrocery'),
  notes: pk(() => import('../notes/peek.js')), pledge: pk(() => import('../pledge/peek.js')), schedule: pk(() => import('../schedule/peek.js')), todo: pk(() => import('../todo/peek.js')), water: pk(() => import('../water/peek.js'), 'peekWater') };

// h: the hub, or a promise of it (the shell loads the hub while it draws the first screen). ctx: {who: () => name, look?, call?, transport?, link?: (cssHref) => void, loaders?}  link adds a stylesheet (browser); tests leave it out.
export function createLazyRegistry(h, ctx = {}) {
  const base = createRegistry(), handles = new Map(), real = new Map(), loading = new Map(), loaders = ctx.loaders || LOADERS, c = { who: () => 'You', ...ctx };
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
      loading.set(app, Promise.resolve(h).then((hh) => loaders[app](hh, capture, c)).then((x) => { handles.set(app, x); const w = (x && x.widget) || x; if (w && typeof w.route === 'function' && c.router && c.router.current()) Promise.resolve(w.route(c.router.current())).catch(() => {}); return x; }).catch((e) => { loading.delete(app); throw e; }));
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
