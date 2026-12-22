// The one entry point the Today door calls: registers the Budget widget in the registry.
//   const b = await registerBudget({ registry, bus, today, look?, engine?, members? (() => identity household members), services? (createServices) or call + openLink (the door's server calls and the provider window), ownerHousehold?, keys? (dev: pretend the server has its keys) })
// With no `engine` (the dev build) it makes an in-memory one with made-up data; with real data the door passes createBudget({store, bus, today, me, partner, ...}).
import { installBudget } from './widget.js';
import { createModel } from './model.js';
import { createBudget } from '../../engines/budget/engine.js';
import { makeOpenLink } from './open-link.js';
// The outside-service clients (bank, receipts, AI, links) are only needed when a Connections screen opens, so they are fetched then, not with the widget.
// A call on this object waits for the real one; the dev page's pretend server is fetched only when no real `call` was given.
async function lazyServices({ call, keys, today, openLink, eng, storage }) {
  let real = null; const get = () => (real = real || (async () => { const [{ createServices }, dev, gw] = await Promise.all([import('../../engines/budget/services/index.js'), call ? null : import('./dev-server.js'), call && eng.store ? import('../../engines/budget/services/bank-server.js') : null]);
    return createServices({ storage: storage || (dev && keys ? dev.fakeStorage() : null), call: gw ? gw.bankGateway(call, eng.store) : call || dev.fakeCall({ keys, today }), openLink: openLink || (dev ? dev.fakeOpenLink : async () => ({ failed: true })), today, now: eng.now, ids: eng.ids }); })());
  const ns = (name) => new Proxy({}, { get: (_, fn) => (...a) => get().then((s) => s[name][fn](...a)) });
  return { toggles: (...a) => get().then((s) => s.toggles(...a)), rates: (...a) => get().then((s) => s.rates(...a)), bank: ns('bank'), receipts: ns('receipts'), ai: ns('ai'), links: ns('links'), attach: ns('attach') };
}
export async function registerBudget({ registry, bus, today, look, engine = null, members = null, services = null, ownerHousehold = false, seed = true, keys = false, call = null, openLink = null, addTask = null, storage = null }) {
  const dev = engine ? null : await (await import('./dev.js')).createDevBudget({ bus, today, seed }), eng = engine || dev.engine;
  const model = dev ? dev.model : createModel({ engine: eng, members });
  const sv = services || await lazyServices({ call, keys, today, openLink, eng, storage });
  const widget = installBudget({ model, registry, look, services: sv, ownerHousehold, bus, addTask, call });
  return { widget, engine: eng, model, dev };
}

// The door's way in with real data: everyone in the household is a member (core/identity household().members), never one fixed partner.
//   registerBudgetFor({registry, bus, store, today, identity, call, addTask?, ownerHousehold?, storage?})   storage = the file store {put, get, remove} (receipts on a transaction stay off without it)   call = the server callables (README "Server contract")
export function registerBudgetFor({ registry, bus, store, today, identity, call, openLink = makeOpenLink(), addTask = null, ownerHousehold = false, look, storage = null }) {
  const me = identity.me(), list = () => { const h = identity.household(); return h && h.members && h.members.length ? h.members : [{ uid: me.uid, displayName: me.displayName }]; };
  const engine = createBudget({ store, bus, today, me: me.uid, partner: (list().find((x) => x.uid !== me.uid) || {}).uid || null, members: () => list().map((x) => x.uid) });
  return registerBudget({ registry, bus, today, engine, members: list, call, openLink, addTask, ownerHousehold, look, storage });
}
