// Browser stand-ins for sign-in, the household and purchases, so a door runs offline before Firebase is wired (the real adapters are
// core/identity/firebase-adapters.js). Same shapes as core/identity/fakes.js (which needs node:crypto and so is node-only).
// Made-up people only: Alex and Sam. PLACEHOLDER: replaced by Firebase Auth + the household functions.
// ?partneredit=0: the other person started the household and only lets this one look (what the screens then offer)
const looks = () => /[?&]partneredit=0/.test(globalThis.location?.search || '');
export function devIdentityBackends({ me = { displayName: 'Alex', color: 'blue' }, partner = { displayName: 'Sam', color: 'green' } } = {}) {
  const user = { uid: 'dev-me', claims: {} };
  let hid = 'dev-home', name = 'Home', code = '', profile = { ...me }, members = [{ uid: 'dev-me', ...me }, { uid: 'dev-partner', ...partner }];
  const watchers = { profile: new Set(), members: new Set() };
  const tell = () => { watchers.profile.forEach((cb) => cb({ ...profile, householdId: hid })); watchers.members.forEach((cb) => cb(members.map((m) => ({ ...m })))); };
  const no = (c) => { throw Object.assign(new Error(c), { code: c }); };
  const auth = { onChange(cb) { queueMicrotask(() => cb(user)); return () => {}; }, async signIn() { return user; }, async signUp() { return user; }, async reauth(password) { if (!password || password === 'wrong') no('auth/wrong-password'); }, async signOut() {}, async refresh() { tell(); } };
  // the household functions (functions/sharing/household.js), kept in memory: enough to try create, invite, join, leave and remove
  const functions = { async call(fn, data = {}) {
    if (fn === 'createHousehold') { if (hid) no('already-exists'); hid = 'dev-home'; name = data.name || 'Home'; members = [{ uid: 'dev-me', ...profile }]; return { householdId: hid }; }
    if (fn === 'createInvite') { if (!hid) no('failed-precondition'); if (members.length >= 2) no('resource-exhausted'); code = 'DEMO1234'; return { code }; }
    if (fn === 'joinHousehold') { if (hid) no('already-exists'); if (String(data.code || '').toUpperCase() !== 'DEMO1234') no('not-found'); hid = 'dev-home'; members = [{ uid: 'dev-me', ...profile }, { uid: 'dev-partner', ...partner }]; return { householdId: hid }; }
    if (fn === 'requestDeletion') return { status: 'pending', runAt: Date.now() + 14 * 864e5 };
    if (fn === 'cancelDeletion') return { status: 'cancelled' };
    if (fn === 'leaveHousehold') { if (!hid) no('failed-precondition'); hid = ''; members = []; return { left: true }; }
    if (fn === 'removeMember') { if (!members.some((m) => m.uid === data.uid)) no('not-found'); members = members.filter((m) => m.uid !== data.uid); return { removed: true }; }
    return {};
  } };
  const store = { system: {
    getDoc: async (p) => (p.startsWith('households/') ? { name, createdBy: looks() ? 'dev-partner' : 'dev-me' } : null),
    watchDoc(p, cb) { watchers.profile.add(cb); queueMicrotask(() => cb({ ...profile, householdId: hid })); return () => watchers.profile.delete(cb); },
    watchMembers(h, cb) { watchers.members.add(cb); queueMicrotask(() => cb(members.map((m) => ({ ...m })))); return () => watchers.members.delete(cb); },
    setProfile: async (f) => { profile = { ...profile, ...f }; members = members.map((m) => (m.uid === 'dev-me' ? { ...m, ...f } : m)); tell(); },
  } };
  return { auth, functions, store };
}
import { layoutKey } from '../features/today/layout-model.js';
import { createDevStore } from '../features/integration/dev-store.js';
import { householdShareKey, assigneeMay } from '../data/sharing-levels.js';

// development only: a few made-up records for Sam, so Switch person shows a different day
export async function seedPartner(store, today, createHubCore, core) {
  const o = { owner: 'sam' };
  const [{ viewStore }, { createBus }] = await Promise.all([import('../features/today/settings-switch.js'), import('../core/bus/bus.js')]);
  for (const [id, title, dueTime] of [['sam-1', 'Return the library books', '17:30'], ['sam-2', 'Book the dentist', null]]) await store.create('tasks', { title, due: today, dueTime, done: false, priority: 0 }, { id, ...o });
  const day = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][new Date(today + 'T12:00:00Z').getUTCDay()];
  await (await createHubCore({ ...core, me: 'sam', store: viewStore(store, 'sam'), bus: createBus({ strict: false }) }).engine('schedule')).saveWeek({ [day]: { blocks: [['sam-b1', 'Morning run', '06:30', '07:15'], ['sam-b2', 'Work', '09:00', '17:00'], ['sam-b3', 'Dinner', '19:00', '20:00']].map(([id, activity, start, end]) => ({ id, activity, start, end })) } });
}

// The whole development backend (doors/backends.js, mode 'dev').
export function devBackends({ bus }) {
  // the dev people may see and change each other's records (the made-up household granted edit), so Switch person can be tried
  let seeding = false;       // the made-up records go in whatever the sharing says
  const { store, backend } = createDevStore({ bus, permit: () => true, historyEntry: (e) => ({ ...e }), household: (kind, id, change) => seeding || !looks() || !householdShareKey(kind, id) || assigneeMay({ me: 'dev-me', kind, ...change }) }), parts = devIdentityBackends();
  const levelOf = () => (looks() ? 'view' : 'edit');
  return { community: async () => (await import('../features/skin/community-dev.js')).createDevCommunity(), mode: 'dev', identityParts: parts, dataStore: store, call: undefined, plug: () => {}, levelOf, devSeed: true, seeding: (v) => { seeding = v; } };
}

// development only: the made-up household's records
export async function seedDev({ bk, bus, viewing, createHubCore, createBus, core, today, win }) {
  const s = await import('../features/integration/seed.js');
  bk.seeding(true);
  await s.seedHub(createHubCore({ ...core, store: bk.dataStore, bus: viewing ? createBus({ strict: false }) : bus }), { training: true });
  await seedPartner(bk.dataStore, today, createHubCore, core);
  // the made-up partner switched on "Let Alex change my colour"
  if (!/[?&]partneredit=0/.test(win.location.search)) await bk.dataStore.create('settings', { color: '#1f7a44', partnerMay: true }, { id: 'colour-dev-partner', owner: null });
  // a partner who only lets me look also started a few household records, so their read-only rows can be seen
  else {
    const hh = (kind, id, data) => bk.dataStore.create(kind, data, { id, owner: null });
    await hh('tasks', 'dev-hh-task', { title: 'Call the plumber', due: today, done: false, priority: 0 });
    await hh('tasks', 'dev-hh-mine', { title: 'Water the plants', due: today, done: false, priority: 0, assignees: ['dev-me'], givenBy: 'dev-partner' });
    await hh('events', 'dev-hh-event', { title: 'Dinner with friends', start: { date: today, time: '19:30' }, end: { date: today, time: '21:00' } });
    await hh('lists', 'dev-hh-list', { title: 'Holiday packing', type: 'check' });
    await hh('listItems', 'dev-hh-item', { listId: 'dev-hh-list', t: 'Passports', done: false });
  }
  bk.seeding(false);
}

// Development and test hook (not a feature): ?widgets=training:L,water:S puts those widgets first on every size class of this device.
export async function seedLayout(store, win) {
  const q = new URLSearchParams(win.location.search).get('widgets'); if (!q) return;
  const want = q.split(',').map((x) => x.split(':')).filter((x) => x[0] && x[1]);
  for (const k of ['compact', 'medium', 'expanded']) {
    const cur = (await store.load(k)).layout.filter((w) => !want.some((x) => x[0] === w.type));
    await store.save(layoutKey(k), { layout: [...want.map(([type, size]) => ({ id: type + '-1', type, size })), ...cur], xpages: 0 });
  }
}
