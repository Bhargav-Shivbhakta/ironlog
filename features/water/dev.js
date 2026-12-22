// Dev wiring: an in-memory store and bus, the Water engine, made-up data. Real Firebase replaces the backend later; nothing else in features/water changes.
import { createStore } from '../../data/store/store.js';
import { createMemoryServer, createMemoryBackend } from '../../data/store/memory-backend.js';
import { createWater } from '../../engines/water/index.js';
import { seedSample } from './sample.js';
import { createCirclePort } from '../../data/store/circles.js';
import { weekStartOf, addDays } from '../../engines/time/civil.js';

export const MEMBERS = [{ uid: 'sam', name: 'Sam' }, { uid: 'kim', name: 'Kim' }];     // made up
async function seedMembers(server, backend, bus, date, now) {
  for (const [uid, ml] of [['sam', 1800], ['kim', 1200]]) { let n = 0; const s = createStore({ backend: createMemoryBackend({ server, clock: now }), bus, ids: () => uid + ++n }); s.plug({ session: () => ({ uid, hid: 'home' }), permit: () => false }); await s.create('water', { date, sips: [{ id: uid + '1', ml, at: 600, src: 'btn' }], plan: null, goalMl: 2000, bonusMl: 0, totalMl: ml }, { id: date }); }
}
export const DEV_PLACE = { lat: 51.5, lon: -0.1, tz: 'Europe/London' };       // made up
// deps: {bus, today: () => 'YYYY-MM-DD', nowMin: () => minutes, now?: () => ms, call?, seed?: true}
export async function createDevWater({ bus, today, nowMin, now = Date.now, call = null, seed = true }) {
  const server = createMemoryServer({ clock: now }), backend = createMemoryBackend({ server, clock: now });
  let n = 0; const store = createStore({ backend, bus, ids: () => 'dw' + ++n });
  store.plug({ session: () => ({ uid: 'alex', hid: 'home' }), permit: (action, kind, owner) => action === 'read' && kind === 'water' && MEMBERS.some((m) => m.uid === owner) });
  if (seed) { await seedSample({ store }, today()); await seedMembers(server, backend, bus, today(), now); }
  const pantry = { products: () => [{ id: 'sp', name: 'Spring water 12 x 1 L' }], apply: async () => {} };            // made up: Inventory feeds this later
  const engine = createWater({ store, bus, today, nowMin, call, place: () => DEV_PLACE, members: () => (seed ? MEMBERS : []), pantry });
  await engine.load();
  // a made-up water group with one friend; the group callables are pretended here
  const port = createCirclePort({ store }), groups = [{ cid: 'g1', app: 'water', name: 'Desk crew', role: 'owner' }];
  if (seed) for (const [i, pc] of [[0, 104], [1, 82]]) { const d = addDays(weekStartOf(today()), i); if (d <= today()) await port.write('g1', [{ op: 'create', kind: 'comments', id: 'wd-ria-' + d, data: { type: 'water-day', uid: 'ria', name: 'Ria', date: d, pct: pc, hit: pc >= 100 } }]); }
  const client = { mine: async () => ({ ok: true, circles: groups }), create: async ({ name }) => { groups.push({ cid: 'g' + (groups.length + 1), app: 'water', name, role: 'owner' }); return { ok: true }; }, invite: async () => ({ ok: true, code: 'DEMO1234' }), preview: async () => ({ ok: true }), accept: async ({ code }) => (code.toUpperCase() === 'DEMO1234' ? (groups.push({ cid: 'g9', app: 'water', name: 'Run club', role: 'editor' }), { ok: true }) : { ok: false, message: 'That code did not work.' }), leave: async ({ cid }) => { groups.splice(groups.findIndex((g) => g.cid === cid), 1); return { ok: true }; } };
  const social = { me: 'alex', meName: 'Alex', members: () => (seed ? MEMBERS : []), circles: () => port, client: seed ? client : null };
  return { engine, store, server, social };
}
