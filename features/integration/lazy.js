// The lazy widget registry of the shell. Every Today kind starts as a light stand-in (the frame, sizes, edit, add and move all work). The first time a
// kind is drawn, its app's feature file is imported, its engine is made by the hub, its CSS is linked, and the real widget takes the stand-in's place.
// Nothing of an app is loaded before then; its engine and rules still run at the shell (hub.start), so automations work with the app closed.
import { createRegistry } from '../../core/widgets/registry.js';
import { KINDS } from '../today/catalog.js';

// which feature file draws which kinds, and the CSS it needs (paths from the site root)
export const APP_OF = { training: 'training', diet: 'diet', water: 'water', grocery: 'grocery', cook: 'grocery', budget: 'budget', chores: 'chores', todo: 'todo', upnext: 'todo', schedule: 'schedule', calendar: 'calendar', skin: 'skin', pledge: 'pledge', notes: 'notes' };
export const CSS = { training: ['training', 'insights'], diet: ['diet-widget', 'diet-wide', 'diet', 'extra'], water: ['water'], grocery: ['grocery', 'shared', 'cook'], budget: ['budget'], chores: ['chores'], todo: ['todo'], schedule: ['schedule'], calendar: ['calendar'], skin: ['skin', 'skin-app'], pledge: ['pledge'], notes: ['notes'] };

const rows = (n) => Array.from({ length: n }, (_, i) => `<div class="wrow h${100 + i * 30}"><span class="t">Sample row ${i + 1}</span><span class="tm">—</span></div>`).join('');
const stand = (line) => (size) => (size === 'S' ? `<p class="widget-big">—</p><p class="widget-sub">${line}</p>` : `<p class="widget-sub">${line}</p>${rows(size === 'M' ? 2 : 5)}`);

// loaders: app -> async (hub, registry, ctx) that calls the app's register with the hub's engine
export const LOADERS = {
  async training(h, registry, c) {
    const [{ registerTraining }, { createModel }, { sampleProfile }] = await Promise.all([import('../training/register.js'), import('../training/model.js'), import('../training/sample.js')]);
    const engine = await h.engine('training'), profile = sampleProfile(h.today());
    const model = createModel({ engine, store: h.store, today: h.today, now: h.now, kv: h.kv, profile, units: {}, profileId: h.me(), diet: h.shims.trainingDiet, partnerStreak: async () => null, ...h.ports.training, circles: h.circles() });
    return registerTraining({ model, registry, who: c.who(), engine, today: h.today });
  },
  async diet(h, registry, c) { const { registerDiet } = await import('../diet/register.js'); return registerDiet({ router: c.router, registry, bus: h.bus, today: h.today, kv: h.kv, engine: await h.engine('diet'), grocery: { read: h.shims.dietInventory().read, write: h.shims.dietInventory().write }, ports: h.shims.dietPorts(), transport: c.transport, look: c.look }); },
  async water(h, registry, c) { const { registerWater } = await import('../water/register.js'); return registerWater({ registry, bus: h.bus, today: h.today, nowMin: h.nowMin, kv: h.kv, engine: await h.engine('water'), call: c.call, look: c.look, notify: h.notifier('water') }); },
  async grocery(h, registry, c) {
    const [{ registerGrocery }, { createModel }, { createServices }, { createCook }, { createAutomations }] = await Promise.all([import('../grocery/register.js'), import('../grocery/model.js'), import('../../engines/grocery/services.js'), import('../../engines/grocery/cook-engine.js'), import('../../engines/grocery/automations.js')]);
    const engine = await h.engine('grocery'), services = createServices({ call: c.call, fetchJson: async (u) => (await fetch(u)).json(), kv: h.kv, flags: {}, online: () => (typeof navigator === 'undefined' ? true : navigator.onLine) });
    const automations = createAutomations({ grocery: engine, bus: h.bus, store: h.store, today: h.today }); await automations.load();     // no io: the shell's Automations engine runs the cross-app rules
    const people = () => h.people().map((id) => ({ id, name: h.nameOf(id), allergies: [] }));
    const model = createModel({ engine, services, automations, people, today: h.today }); await services.refresh();
    const cook = createCook({ bus: h.bus, diet: h.shims.cookDiet(), kv: h.kv, today: h.today, hour: () => Math.floor(h.nowMin() / 60), me: h.me(), canEditPartner: () => true });
    return registerGrocery({ registry, today: h.today, model, cook, look: c.look, router: c.router, uid: h.me() });
  },
  async budget(h, registry, c) { const { registerBudget } = await import('../budget/register.js'); const t = await h.adapter('todo'); return registerBudget({ registry, bus: h.bus, today: h.today, engine: await h.engine('budget'), members: () => h.people().map((id) => ({ uid: id, displayName: h.nameOf(id) })), call: c.call, addTask: (x) => t.add(x), look: c.look }); },
  async chores(h, registry, c) { const { registerChores } = await import('../chores/register.js'); const g = h.shims.chores().grocery; return registerChores({ registry, bus: h.bus, today: h.today, hhmm: h.hhmm, kv: h.kv, engine: await h.engine('chores'), who: h.me, people: h.people, nameOf: h.nameOf, grocery: g, schedule: { freeSlots: h.shims.chores().freeSlots }, router: c.router, look: c.look }); },
  async todo(h, registry, c) { const { registerTodo } = await import('../todo/register.js'); return registerTodo({ registry, bus: h.bus, today: h.today, nowMin: h.nowMin, kv: h.kv, engine: await h.engine('todo'), store: h.store, sources: undefined, call: c.call, router: c.router, look: c.look }); },
  async calendar(h, registry, c) { const { registerCalendar } = await import('../calendar/register.js'); return registerCalendar({ registry, bus: h.bus, today: h.today, nowMin: h.nowMin, kv: h.kv, engine: await h.engine('calendar'), call: c.call, onOpen: () => {} }); },
  async skin(h, registry, c) { const { registerSkin } = await import('../skin/register.js'); return registerSkin({ registry, bus: h.bus, today: h.today, hhmm: h.hhmm, kv: h.kv, engine: await h.engine('skin'), look: c.look }); },
  async pledge(h, registry, c) { const { registerPledge } = await import('../pledge/register.js'); return registerPledge({ registry, bus: h.bus, today: h.today, nowMin: h.nowMin, kv: h.kv, engine: await h.engine('pledge'), people: () => h.people().map((uid) => ({ uid, name: h.nameOf(uid) })), me: h.me, automations: h.automations || null, store: h.store, look: c.look }); },
  async notes(h, registry, c) { const { registerNotes } = await import('../notes/register.js'); return registerNotes({ registry, bus: h.bus, today: h.today, nowMin: h.nowMin, kv: h.kv, engine: await h.engine('notes'), look: c.look }); },
  async schedule(h, registry, c) { const { registerSchedule } = await import('../schedule/register.js'); return registerSchedule({ registry, bus: h.bus, today: h.today, hhmm: h.hhmm, kv: h.kv, engine: await h.engine('schedule'), deps: h.shims.schedule(), nameOf: h.nameOf, look: c.look }); },
};

// the part of an app's stylesheets its peek needs (the rest links with the full app); the first-paint budget charges the peek for this part only (tools/release/budget.js)
export const PEEK_CSS = { diet: ['diet-widget'] };

// first-paint peeks (docs/briefs/peek-brief.txt): app -> async (h, registry, c) from features/<app>/peek.js. Each is a dynamic import, so nothing loads before that app's widget is first drawn.
const via = (file, name) => async (h, registry, c) => (await import(file))[name](h, registry, c);
export const PEEKS = { budget: via('../budget/peek.js', 'peekBudget'), calendar: via('../calendar/peek.js', 'peek'), grocery: via('../grocery/peek.js', 'peekGrocery'), notes: via('../notes/peek.js', 'peek'),
  chores: via('../chores/peek.js', 'peek'), diet: via('../diet/peek.js', 'peek'), pledge: via('../pledge/peek.js', 'peek'), schedule: via('../schedule/peek.js', 'peek'), todo: via('../todo/peek.js', 'peek'), water: via('../water/peek.js', 'peekWater') };

// h: the hub, or a promise of it (the shell loads the hub while it draws the first screen). ctx: {who: () => name, look?, call?, transport?, link?: (cssHref) => void, loaders?}  link adds a stylesheet (browser); tests leave it out.
export function createLazyRegistry(h, ctx = {}) {
  const base = createRegistry(), handles = new Map(), real = new Map(), loading = new Map(), loaders = ctx.loaders || LOADERS, c = { who: () => 'You', ...ctx };
  const capture = { register(d) { real.set(d.type, { ...d, sizes: d.sizes || (base.get(d.type) || {}).sizes }); }, get: (t) => real.get(t) || base.get(t), list: () => base.list(), supports: (t, s) => base.supports(t, s) };
  // a peek asks for its real app with c.ensure(app) (a tap before the upgrade); the shell redraws when it is in
  if (!ctx.ensure) c.ensure = (app) => ensure(app).then((x) => { if (c.upgraded) c.upgraded(app); return x; });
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
