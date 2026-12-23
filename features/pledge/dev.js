// Dev wiring: an in-memory store and bus, the Pledge engine, the model, made-up data. Real Firebase replaces the backend later; nothing else here changes.
import { createStore } from '../../data/store/store.js';
import { createMemoryServer, createMemoryBackend } from '../../data/store/memory-backend.js';
import { createPledge } from '../../engines/pledge/index.js';
import { createAutomations } from '../../engines/automations/engine.js';
import { memoryKv } from '../../data/sync/kv.js';
import { automationRules } from '../../engines/pledge/index.js';
import { createModel } from './model.js';
import { seedSample, PEOPLE } from './sample.js';

// opts: {long, empty, many, uid, now, ports, call}
export async function createDevPledge({ bus, today, nowMin = () => 600, long = false, empty = false, many = 0, extra = false, uid = 'alex', now = Date.now, ports = {}, call = null, storage = null } = {}) {
  const dev = { sent: [] };   // reminders the dev page was asked to set (the real shell passes the Notifications engine)
  const server = createMemoryServer({ clock: now }), backend = createMemoryBackend({ server, clock: now });
  let n = 0; const store = createStore({ backend, bus, ids: () => 'dp' + ++n });
  store.plug({ session: () => ({ uid, hid: 'home' }), permit: () => false });
  const clock = () => Date.parse(today() + 'T12:00:00Z') + nowMin() * 60000;
  const engine = createPledge({ store, bus, today, nowMin, now: clock, me: () => uid, people: () => PEOPLE, myName: (PEOPLE.find((p) => p.uid === uid) || {}).name, ports: { waterGoalMl: () => 2000, notify: { submit: async (n) => { dev.sent.push(n); return { status: 'queued' }; }, resolve: async (a, r) => { dev.sent = dev.sent.filter((x) => x.ref !== r); return true; } }, ...ports }, call, storage, ids: () => 'pl' + ++n });
  await engine.load(); if (!empty) await seedSample({ engine, store }, today(), { long, many, extra });
  const model = createModel({ engine, today, people: () => PEOPLE, me: () => uid }); await model.load();
  const automations = createAutomations({ bus, kv: memoryKv(), today, adapter: async () => null }); automations.register(automationRules(engine, { notify: null }));
  return { sent: dev, model, engine, store, server, automations, ready: { ai: !!call, photo: !!storage } };
}
