// The composition root: ONE shared store and bus, every app's engine made lazily (the first time something needs it), one adapter per app, and the Automations
// engine listening at the shell. An app's feature file is only loaded when its widget opens (lazy.js); its engine is made here, so an automation can reach an app
// that is closed. `deps` of each engine are the consumer shims of needs.js, built from the other apps' adapters.
import { createAutomations } from '../../engines/automations/engine.js';
import { adaptersFor } from './adapters/index.js';
import { shimsFor } from './needs.js';
import { allRules } from './packs/index.js';

export function createHub({ bus, store, kv, today, nowMin, hhmm, me = 'alex', people = ['alex', 'sam'], names = { alex: 'Alex', sam: 'Sam' }, now = Date.now, owns = () => true, levelOf = () => 'edit', tz = 'UTC' }) {
  const made = new Map(), adapters = new Map();
  const h = { bus, store, kv, today, nowMin, hhmm, now, tz, me: () => me, people: () => people.slice(), nameOf: (id) => names[id] || id, owns };
  h.engine = (app) => { if (!made.has(app)) made.set(app, build(app)); return made.get(app); };
  h.adapter = async (app) => { if (!adapters.has(app)) adapters.set(app, adaptersFor(app, h)); return adapters.get(app); };
  h.shims = shimsFor(h);
  h.engines = () => [...made.keys()];

  const MAKE = {
    async training() { const { createTraining } = await import('../../engines/training/index.js'); return createTraining({ store, bus, today, now, unit: 'kg', kv, profileId: me, startWeight: 80 }); },
    async diet() { const { createDiet } = await import('../../engines/diet/index.js'); return createDiet({ store, bus, today, now, kv, inventory: h.shims.dietInventory(), appVersion: 'hub', textVersion: 'draft-1', partnerUid: people.find((x) => x !== me) || null }); },
    async water() { const { createWater } = await import('../../engines/water/index.js'); const w = createWater({ store, bus, today, nowMin, partnerUid: people.find((x) => x !== me) || null }); await w.load(); return w; },
    async grocery() { const { createGrocery } = await import('../../engines/grocery/index.js'); return createGrocery({ store, bus, today, now }); },
    async budget() { const { createBudget } = await import('../../engines/budget/engine.js'); return createBudget({ store, bus, today, now, me, partner: people.find((x) => x !== me) || null, members: () => people.slice() }); },
    async chores() { const { createChores } = await import('../../engines/chores/index.js'); return createChores({ store, bus, today, hhmm, now, me: () => me, people: () => people.slice(), nameOf: h.nameOf, kv, deps: h.shims.chores() }); },
    async todo() { const { createTodo } = await import('../../engines/todo/index.js'); const t = createTodo({ store, bus, today, nowMin, nowMs: now, me, people: () => people.map((id) => ({ id, name: h.nameOf(id) })), partnerId: () => people.find((x) => x !== me) || null, tz, kv, ports: h.shims.todo() }); await t.load(); return t; },
    async calendar() { const { createCalendarApp } = await import('../../engines/calendar/index.js'); return createCalendarApp({ store, bus, today, nowMin, me, people: people.map((id) => ({ id, name: names[id] || id })), partnerId: people.find((x) => x !== me) || null, hasHousehold: people.length > 1, ports: h.shims.calendar(), kv, tz }); },
    async schedule() { const { createScheduleApp } = await import('../../engines/schedule/index.js'); return createScheduleApp({ store, bus, today, hhmm, now, me: () => me, kv, wire: false, deps: h.shims.schedule() }); },
  };
  async function build(app) { if (!MAKE[app]) throw new Error('No engine for ' + app); return MAKE[app](); }

  // the Automations engine: every app's rules, listening at the shell
  const auto = createAutomations({ bus, store, kv, today, now, owns, levelOf, adapter: (a) => h.adapter(a) });
  auto.register(allRules(h));
  h.automations = auto;
  h.start = () => { auto.start(); return auto.stop; };
  return h;
}
