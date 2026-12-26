// The composition root WITHOUT the Automations engine (hub.js adds it; the shell adds it after the first screen, hub-rules.js): ONE shared store and bus, every app's engine made lazily (the first time something needs it), one adapter per app, and the Automations
// engine listening at the shell. An app's feature file is only loaded when its widget opens (lazy.js); its engine is made here, so an automation can reach an app
// that is closed. `deps` of each engine are the consumer shims of needs.js, built from the other apps' adapters.
import { adaptersFor } from './adapters/index.js';
import { shimsFor } from './needs.js';
import { createPlacePort, createAiPort, createStoragePort } from './ports.js';
import { createNotifyHost } from './notify-host.js';
import { helperTicksPort } from './helper-ticks.js';
import { accountKv } from '../../core/kv/snapshot.js';

// the clash table of Skin (reference/skin-clash.json), fetched by the shell; tests pass `skinRef`
const NODE_SCHEME = 'node:';       // a variable, so the bundler does not try to resolve node:fs for the browser
async function defaultSkinRef() { const built = globalThis.__assets && globalThis.__assets['reference/skin-clash.json'], u = built ? new URL(built, new URL('../', import.meta.url)) : new URL('../../reference/skin-clash.json', import.meta.url);       // built pages: the file the release build copied (tools/release/build.js)
  if (typeof fetch === 'function' && u.protocol !== 'file:') return (await fetch(u)).json(); const fs = await import(/* @vite-ignore */ NODE_SCHEME + 'fs'); return JSON.parse(fs.readFileSync(u, 'utf8')); }

export function createHubCore({ bus, store, kv, today, nowMin, hhmm, me = 'alex', people = ['alex', 'sam'], names = { alex: 'Alex', sam: 'Sam' }, now = Date.now, owns = () => true, levelOf = () => 'view', tz = 'UTC', call = null, circleRole = null, circleMembers = null, notifyChannels = null, skinRef = null, storage = null, reauth = null, community = null, household = () => null }) {
  const made = new Map(), adapters = new Map(); kv = accountKv(kv, me);       // peeks on the device store are keyed by account (review M4)
  storage = storage || createStoragePort(call);       // sealed photos go to the server's file calls unless the shell brought its own file store
  // h.uid() is the one way an app asks who is signed in (h.me() is the same value; peeks and per-account keys use h.uid)
  const h = { bus, store, kv, reauth, today, nowMin, hhmm, now, tz, uid: () => me, storage, me: () => me, people: () => people.slice(), nameOf: (id) => names[id] || id, owns };
  // may I change that person's records of this kind? (R-9: the partner's share level; view unless they gave edit)
  h.mayEdit = (uid, kind) => uid === me || (!!uid && levelOf(uid, kind) === 'edit');
  h.engine = (app) => { if (!made.has(app)) made.set(app, ['training', 'water', 'skin', 'pledge', 'notes'].includes(app) ? h.loadPorts().then(() => build(app)) : build(app)); return made.get(app); };
  h.adapter = async (app) => { if (!adapters.has(app)) adapters.set(app, adaptersFor(app, h)); return adapters.get(app); };
  // outside the apps: the server callables, the one circle port, the person's place, the one Notifications engine (every app's notices go there)
  h.call = call; h.circles = () => null; h.place = createPlacePort(store); h.ai = createAiPort(store, bus);
  Object.assign(h, createNotifyHost(h, { channels: notifyChannels }));
  h.helperTicks = helperTicksPort({ backend: () => store._backend, hid: household, me: () => me });          // parent approval of a helper's ticks (Chores)
  h.membersOf = async (cid) => (store._backend ? (await store._backend.query(`circles/${cid}/members`, {}, {})).map((d) => ({ uid: d.id, name: d.data.displayName || 'Someone', role: d.data.role })) : []);
  // the ports of single apps and the circle port arrive with the first app that uses one (h.circles() and h.ports are there from then on)
  let ports = null; h.loadPorts = () => (ports || (ports = import('./app-ports.js').then((m) => { h.circles = m.circlesFor(h, { roleOf: circleRole }); h.ports = { training: m.trainingPorts(h, { circleMembers, storage }), pledge: m.pledgePorts(h), skin: m.skinIo(h), notes: m.notesPorts(h) }; return h.ports; })));
  h.shims = shimsFor(h);
  h.engines = () => [...made.keys()];

  const MAKE = {
    async training() { const { createTraining } = await import('../../engines/training/index.js'); return createTraining({ store, bus, today, now, unit: 'kg', kv, profileId: me }); },
    async diet() { const { createDiet } = await import('../../engines/diet/index.js'); const { kcalForEntry, stepsForSegments, segmentsForEntry } = await import('../../engines/training/cardio.js');
      // cardio without watch calories is estimated as Training does it (MET by activity, weight and minutes), so both Energy cards count it
      return createDiet({ estimators: { cardio: (e, kg) => kcalForEntry(e, kg), cardioSteps: (e) => stepsForSegments(segmentsForEntry(e)) },  store, bus, today, now, kv, inventory: h.shims.dietInventory(), members: () => people, mayEdit: (uid) => h.mayEdit(uid, 'meals'), appVersion: 'hub', textVersion: 'draft-1', partnerUid: people.find((x) => x !== me) || null }); },
    async water() {
      const { createWater } = await import('../../engines/water/index.js'); await h.place.load();
      const w = createWater({ store, bus, today, nowMin, partnerUid: people.find((x) => x !== me) || null, members: () => people.filter((x) => x !== me).map((uid) => ({ uid, name: h.nameOf(uid) })), call, place: () => h.place.get() }); await w.load(); return w;
    },
    async grocery() { const { createGrocery } = await import('../../engines/grocery/index.js'); return createGrocery({ store, bus, today, now }); },
    async budget() { const { createBudget } = await import('../../engines/budget/engine.js'); return createBudget({ store, bus, today, now, me, partner: people.find((x) => x !== me) || null, members: () => people.slice() }); },
    async chores() { const { createChores } = await import('../../engines/chores/index.js'); return createChores({ store, bus, today, hhmm, now, helperTicks: h.helperTicks, me: () => me, people: () => people.slice(), nameOf: h.nameOf, kv, deps: h.shims.chores(), quietHours: async () => (await h.notify()).settings.get().quiet }); },
    async todo() { const { createTodo } = await import('../../engines/todo/index.js'); const t = createTodo({ store, bus, today, nowMin, nowMs: now, me, people: () => people.map((id) => ({ id, name: h.nameOf(id) })), partnerId: () => people.find((x) => x !== me) || null, tz, kv, ports: h.shims.todo(), quietHours: () => (h.notifyNow ? h.notifyNow.settings.get().quiet : null) }); await t.load(); Promise.resolve(h.notify?.()).then((n) => { if (n) h.notifyNow = n; }).catch(() => {}); return t; },          // quietHours: Settings › Notifications (fix 5)
    async calendar() { const { createCalendarApp } = await import('../../engines/calendar/index.js'); return createCalendarApp({ store, bus, today, nowMin, me, people: people.map((id) => ({ id, name: names[id] || id })), partnerId: people.find((x) => x !== me) || null, hasHousehold: people.length > 1, mayEditPartner: () => h.mayEdit(people.find((x) => x !== me), 'events'), ports: h.shims.calendar(), kv, call, tz }); },
    async skin() {
      const [{ createSkin, tableFrom }, ref, { createServices }, { serverTransport }] = await Promise.all([import('../../engines/skin/engine.js'), (skinRef || defaultSkinRef)(), import('../../engines/skin/services.js'), import('../../engines/skin/server-transport.js')]);
      const services = call ? createServices({ kv, transport: serverTransport({ call, flags: () => call('skinStatus', {}) }) }) : null;     // outside services (weather, barcode, AI notes, share links): each OFF until the server and the person say so
      return createSkin({ services, community: community ? await community() : null, store, bus, today, now, kv, uid: () => me, table: tableFrom(ref), io: { ...h.ports.skin, partner: () => { const u = people.find((p) => p !== me); return u ? { uid: u, name: names[u] || 'Partner' } : null; } }, storage, crop: async (b) => (await import('../skin/camera.js')).cropFace(b) });
    },
    async pledge() {
      const { createPledge } = await import('../../engines/pledge/index.js');
      const e = createPledge({ store, bus, today, nowMin, now, me: () => me, people: () => people.map((uid) => ({ uid, name: h.nameOf(uid) })), myName: h.nameOf(me), ports: h.ports.pledge, call }); await e.load(); return e;
    },
    async clock() { const [{ createClock }, { hour24 }] = await Promise.all([import('../../engines/clock/engine.js'), import('../../core/ui/time-text.js')]); const e = createClock({ store, bus, kv, now, zone: () => tz, me, use24: hour24, deps: h.shims.clock() }); await e.load(); return e; },
    async notes() {
      const { createNotes } = await import('../../engines/notes/index.js'), partner = people.find((x) => x !== me) || null;
      const n = createNotes({ store, bus, today, nowMin, nowMs: now, me, people: () => people.map((id) => ({ id, name: h.nameOf(id) })), partnerId: () => partner, hasHousehold: () => people.length > 1, ports: h.ports.notes, call, circles: h.circles(), circleMembers: h.membersOf, tz, partnerCanEdit: (uid) => uid !== me && h.mayEdit(uid, 'listItems') }); await n.load(); return n;
    },
    async schedule() { const { createScheduleApp } = await import('../../engines/schedule/index.js'); return createScheduleApp({ store, bus, today, hhmm, now, me: () => me, kv, wire: false, deps: h.shims.schedule() }); },
  };
  async function build(app) { if (!MAKE[app]) throw new Error('No engine for ' + app); return MAKE[app](); }

  return h;
}
