// The one shared store the apps run on in the dev build and in tests: the memory backend behind the real Data store, one signed-in dev person.
// Real Firebase replaces `createDevStore` at the door; nothing else in features/integration changes.
import { createStore } from '../../data/store/store.js';
import { createMemoryServer, createMemoryBackend } from '../../data/store/memory-backend.js';

export function createDevStore({ bus, uid = 'alex', hid = 'home', now = Date.now, permit = () => false, historyEntry, household } = {}) {
  const server = createMemoryServer({ clock: now }), backend = createMemoryBackend({ server, clock: now });
  let n = 0; const store = createStore({ backend, bus, ids: () => 'h' + (++n).toString(36) + Math.random().toString(36).slice(2, 5) });
  store.plug({ session: () => ({ uid, hid }), permit, ...(historyEntry ? { historyEntry } : {}), ...(household ? { household } : {}) });
  return { store, server, backend };
}
