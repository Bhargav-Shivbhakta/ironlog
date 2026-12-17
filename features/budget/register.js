// The one entry point the Today door calls: registers the Budget widget in the registry.
//   const b = await registerBudget({ registry, bus, today, look?, engine?, members? (() => identity household members), services? (createServices) or call + openLink (the door's server calls and the provider window), ownerHousehold?, keys? (dev: pretend the server has its keys) })
// With no `engine` (the dev build) it makes an in-memory one with made-up data; with real data the door passes createBudget({store, bus, today, me, partner, ...}).
import { installBudget } from './widget.js';
import { createDevBudget } from './dev.js';
import { createModel } from './model.js';
import { createBudget } from '../../engines/budget/engine.js';
import { makeOpenLink } from './open-link.js';
import { createServices } from '../../engines/budget/services/index.js';
import { fakeCall, fakeOpenLink } from './dev-server.js';
export async function registerBudget({ registry, bus, today, look, engine = null, members = null, sym = '$', services = null, ownerHousehold = false, seed = true, keys = false, call = null, openLink = null, addTask = null }) {
  const dev = engine ? null : await createDevBudget({ bus, today, seed }), eng = engine || dev.engine;
  const model = dev ? dev.model : createModel({ engine: eng, members, sym });
  const sv = services || createServices({ call: call || fakeCall({ keys, today }), openLink: openLink || fakeOpenLink, today, now: eng.now, ids: eng.ids });
  const widget = installBudget({ model, registry, look, services: sv, ownerHousehold, bus, addTask });
  return { widget, engine: eng, model, dev };
}

// The door's way in with real data: everyone in the household is a member (core/identity household().members), never one fixed partner.
//   registerBudgetFor({registry, bus, store, today, identity, call, addTask?, ownerHousehold?})   call = the server callables (README "Server contract")
export function registerBudgetFor({ registry, bus, store, today, identity, call, openLink = makeOpenLink(), addTask = null, ownerHousehold = false, look }) {
  const me = identity.me(), list = () => { const h = identity.household(); return h && h.members && h.members.length ? h.members : [{ uid: me.uid, displayName: me.displayName }]; };
  const engine = createBudget({ store, bus, today, me: me.uid, partner: (list().find((x) => x.uid !== me.uid) || {}).uid || null, members: () => list().map((x) => x.uid) });
  return registerBudget({ registry, bus, today, engine, members: list, call, openLink, addTask, ownerHousehold, look });
}
