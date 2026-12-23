// The dev wiring of the Skin feature: the in-memory store (data/store memory backend), the bus, the Skin engine and the model, seeded with made-up sample data.
// Real Firebase replaces the backend later; nothing else in features/skin changes. Outside services (weather, AI, barcode) are faked here and OFF unless ?services=1.
import { createStore } from '../../data/store/store.js';
import { createMemoryServer, createMemoryBackend } from '../../data/store/memory-backend.js';
import { createSkin, createServices, tableFrom, memoryStorage, memoryKeystore } from '../../engines/skin/index.js';
import { memoryKv } from '../../data/sync/kv.js';
import { createModel } from './model.js';
import { createApp } from './model-app.js';
import { seedSample } from './sample.js';
import { createDevCommunity } from './community-dev.js';

// deps: {bus, today, hhmm?, now?, kv?, long?, empty?, services?: bool, hard?: bool, ref: the clash reference json}
export async function createDevSkin({ bus, today, hhmm = () => '21:40', now = Date.now, kv = memoryKv(), long = false, empty = false, ing = false, services = false, hard = true, clash = false, ref, grocery = null }) {
  const server = createMemoryServer({ clock: now }), backend = createMemoryBackend({ server, clock: now }); let n = 0;
  const store = createStore({ backend, bus, ids: () => 'ds' + ++n }); store.plug({ session: () => ({ uid: 'alex', hid: 'home' }), permit: () => false });
  const groc = []; const g = grocery || { add: async (l) => { groc.push(l.name); return 'g' + groc.length; }, remove: async () => { groc.pop(); } };
  // fake transport: every service answers like a working server, so the screens can be shown; the switches stay off until asked
  const svc = createServices({ kv, transport: async (p) => {
    if (/capabilities/.test(p)) return { ai: true, weather: true, beauty: true, share: true };
    if (/weather/.test(p)) return { days: [{ date: today(), uvIndexMax: 9, maxC: 21, minC: 8, humidityPct: 28 }] };
    if (/face/.test(p)) return { result: { notes: ['Some redness on both cheeks.', 'A few small bumps on the chin.'] } };
    if (/shareCreate|share\/create/.test(p)) return { id: 'demo', url: 'https://example.invalid/skin/share/demo', expiresAt: null };
    if (/share\/revoke/.test(p)) return {};
    if (/share\/opens/.test(p)) return { opens: [] };
    if (/compare/.test(p)) return { result: { notes: ['Less redness on the left cheek.', 'Skin looks smoother.'] } };
    return { error: { code: 'not_found' } }; } });
  const engine = createSkin({ community: createDevCommunity({ now }), store, bus, today, now, kv, uid: () => 'alex', table: tableFrom(ref), keystore: memoryKeystore(), storage: memoryStorage(), services: svc, crop: typeof createImageBitmap === 'function' ? async (b) => (await import('./camera.js')).cropFace(b).catch(() => b) : null, io: { partner: () => ({ uid: 'sam', name: 'Sam' }), grocery: g, reauth: async (password) => { if (!password || password === 'wrong') throw new Error('wrong password'); } } });
  const ids = await seedSample({ engine, store }, today(), { long, empty, ing });
  if (clash && ids.toner) await engine.addStep('night', { name: 'Acid toner', kind: 'treatment', product: ids.toner, classes: ['bha'], amount: 'A few drops', freq: { t: 'weekdays', days: [1, 3, 5] } });
  if (services) { for (const k of ['weather', 'barcode', 'label', 'compare', 'face', 'clinician']) await svc.setFlag(k, true); await engine.setSettings({ place: { lat: 40, lon: -3, tz: 'UTC' } }); }
  const model = createModel({ engine, today, hhmm, now, kv, training: { weight: async () => 70.4 } });
  await model.load();
  const app = createApp({ model, services: svc, training: hard ? { state: async () => ({ sessions: [{ durationSec: 4500 }] }) } : { state: async () => ({ sessions: [] }) } });
  await app.load();
  return { model, app, engine, store, server, services: svc, groc };
}
