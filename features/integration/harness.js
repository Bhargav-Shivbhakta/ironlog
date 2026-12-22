// A whole household on one store for tests: the hub with every engine real, seeded, the Automations engine listening.
import { createBus } from '../../core/bus/bus.js';
import { createDevStore } from './dev-store.js';
import { createHub } from './hub.js';
import { seedHub } from './seed.js';
import { memoryKv } from '../../data/sync/kv.js';
import { memoryChannel } from '../../engines/notify/index.js';
import { readFileSync } from 'node:fs';

const skinRefOnce = async () => JSON.parse(readFileSync(new URL('../../reference/skin-clash.json', import.meta.url), 'utf8'));

export async function makeHousehold({ today = '2026-12-17', hhmm = '10:00', seed = true, training = true, strict = false, hub = {} } = {}) {
  const bus = createBus({ strict }), { store } = createDevStore({ bus }), clock = { today, hhmm, ms: Date.parse(today + 'T10:00:00Z') };
  const h = createHub({ bus, store, kv: memoryKv(), today: () => clock.today, nowMin: () => +clock.hhmm.slice(0, 2) * 60 + +clock.hhmm.slice(3), hhmm: () => clock.hhmm, now: () => clock.ms++, notifyChannels: [memoryChannel()], skinRef: () => skinRefOnce(), ...hub });
  if (seed) await seedHub(h, { training });
  h.clock = clock; h.stop = h.start();
  h.settle = async () => { for (let i = 0; i < 6; i++) { await new Promise((r) => setTimeout(r, 4)); await h.automations.idle(); } };
  await h.loadPorts();       // the tests reach for h.ports and h.circles at once
  return h;
}
