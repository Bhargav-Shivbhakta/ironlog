// The ports the hub hands to apps that are not another app's adapter: the circle port, the person's place, who Training may show, the Health reader,
// and the cross-app ports of Skin, Pledge and Notes (each one only renames: every call it makes is listed in contract.js NEEDS).
import { createCirclePort } from '../../data/store/circles.js';
import { toZone, addDays } from '../../engines/time/civil.js';

// ---- circles: one port for every app that shares into a circle (Notes lists, Training comments) ----
export function circlesFor(h, { roleOf = null } = {}) {
  let port = null;
  return () => { if (!port) { if (!h.store || !h.store._backend) return null; port = createCirclePort({ store: h.store, bus: h.bus, roleOf: roleOf || undefined }); } return port; };
}

// ---- the person's place (weather for Water, Chores, Skin): one `settings` record `place` {lat, lon, tz}; never required, never asked for by the client ----
export function createPlacePort(store) {
  let p = null, loaded = null;
  const ok = (r) => r && Number.isFinite(+r.lat) && Number.isFinite(+r.lon) && Math.abs(r.lat) <= 90 && Math.abs(r.lon) <= 180;
  return {
    load: () => (loaded || (loaded = store.get({ kind: 'settings', id: 'place' }).catch(() => null).then((r) => { p = ok(r) ? { lat: +r.lat, lon: +r.lon, tz: r.tz || null } : null; return p; }))),
    get: () => p,
    async set(x) { if (!ok(x)) return { ok: false, message: 'Latitude is -90 to 90, longitude -180 to 180' }; const q = { lat: Math.round(x.lat * 100) / 100, lon: Math.round(x.lon * 100) / 100, tz: x.tz || null }; await store.create('settings', q, { id: 'place' }); p = q; loaded = Promise.resolve(p); return { ok: true, place: p }; },
  };
}

// ---- the one "AI is on" setting: `settings/ai {on}` (the person's own record). Every app reads it here (h.ai.on() at once with the last answer, h.ai.load() for a fresh one);
// it only says the person wants AI. The server still checks the entitlement, the consent and the caps on every call, so on = true never gives access by itself. ----
export function createAiPort(store, bus = null) {
  let on = false, loaded = null;
  const read = () => store.get({ kind: 'settings', id: 'ai' }).catch(() => null).then((r) => { on = !!(r && r.on === true); return on; });
  return {
    on: () => on,
    load: (fresh = false) => (fresh || !loaded ? (loaded = read()) : loaded),
    async set(v) { on = v === true; await store.create('settings', { on }, { id: 'ai' }); loaded = Promise.resolve(on); if (bus) bus.emit('ai.changed', { on }); return { ok: true, on }; },
  };
}

// ---- the file store for sealed photos (Skin vault, Training progress photos): {put, get, remove, list} over the server's storagePut/storageGet/storageDrop (contract: functions/README.md round 5) ----
const b64 = (u8) => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); };
const sniffType = (u) => ({ 137: 'image/png', 255: 'image/jpeg', 37: 'application/pdf', 82: 'image/webp' })[u[0]] || 'application/octet-stream';
export function createStoragePort(call, { fetchBytes = async (url) => new Uint8Array(await (await fetch(url)).arrayBuffer()) } = {}) {
  if (!call) return null;
  return {
    // sealed photos (`skinPhotos/<uid>/<file>`) go as opaque bytes; a Budget receipt (`budget/receipts/<file>`) is a real image or PDF whose type is read from its first bytes
    put: async (path, bytes) => { const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes), p = String(path); await call('storagePut', p.startsWith('budget/receipts/') ? { receiptPath: p, type: sniffType(u8), file: b64(u8) } : { skinPath: p, type: 'application/octet-stream', file: b64(u8) }); return true; },
    get: async (path) => { const r = await call('storageGet', { path: String(path) }); if (!r || !r.url) throw Object.assign(new Error('not found'), { code: 'not_found' }); return fetchBytes(r.url); },
    remove: async (path) => { await call('storageDrop', { path: String(path) }); return true; },
    list: async () => [],                                   // no callable for it: Skin only uses the count to say how much room is left
  };
}

// minutes east of UTC at an instant in a zone (the Time engine knows the zone; no Date local methods)
export const offsetMin = (ms, tz) => { const t = toZone(ms, tz), [y, m, d] = t.date.split('-').map(Number); return Math.round((Date.UTC(y, m - 1, d, t.hour, t.minute) - Math.floor(ms / 60000) * 60000) / 60000); };

// ---- Training: who the circle views may show (the partner, plus the circle members the door knows), the Health reader, Diet's menus ----
export function trainingPorts(h, { circleMembers = null, storage = null } = {}) {
  const others = () => h.people().filter((id) => id !== h.me());
  let reader = null;
  const health = async () => reader || (reader = (await import('../training/health.js')).createHealthReader({ store: h.store, offMin: () => offsetMin(h.now(), h.tz) }));
  return {
    sharing: { people: async () => [...others().map((uid) => ({ uid, name: h.nameOf(uid), role: 'partner' })), ...(circleMembers ? await circleMembers().catch(() => []) : [])] },
    health: { day: async (d) => (await health()).day(d), workouts: async (d) => (await health()).workouts(d) },
    dietMenus: { attach: async (prog) => (await h.engine('diet')).library.menus.attach(prog) },
    // progress photos are the Skin vault's (encrypted on the device, never shared). Only there when the shell has a file store for the ciphertext (`storage`: {put,get,remove,list}); else Training says the vault is not available.
    photos: storage ? ['list', 'add', 'image', 'thumbnail', 'remove'].reduce((o, k) => { o[k] = async (...a) => { const p = (await h.engine('skin')).photos; if (!p) throw Object.assign(new Error('The photo vault is not available.'), { code: 'unavailable' }); return p[k](...a); }; return o; }, {}) : null,
    // AI is on when the person turned it on (the one setting `settings/ai`, h.ai) and the server can be called; the voice screen is the only place Training asks
    ai: { enabled: () => { h.ai.load().catch(() => {}); return !!(h.call && h.ai.on()); } },
    // Strava/Garmin: no sign-in service yet, so every provider reads "Waiting for keys"
    connect: { status: async () => null },
  };
}

// ---- Pledge: what its rules and engine ask of the other apps ----
export function pledgePorts(h) {
  const A = (app) => h.adapter(app), hm = (m) => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
  const ref = (app, id) => app + ':' + id, parse = (r) => { const s = String(r || ''), i = s.indexOf(':'); return [s.slice(0, i), s.slice(i + 1)]; };
  // Pledge reads these two without waiting: the last answer comes at once and a fresh read starts
  let goals = {}; const gRead = async () => { const [w, d] = await Promise.all([A('water').then((a) => a.goal()), A('diet').then((a) => a.targetsFor(h.today()))]); goals = { ...(w ? { waterMl: w } : {}), ...(d && d.protein ? { protein: d.protein } : {}) }; };
  const PLEDGE_TEXT = { 'pledge.invite.cancel': ['Pledge', 'A pledge you were backing was stopped.'], 'pledge.cheer': ['Pledge', 'Someone cheered you on.'], 'pledge.nudge': ['Pledge', 'A pledge needs a nudge.'] };
  let water = null, diet = {}; const wRead = async () => { water = await (await A('water')).goal(); };
  return {
    blocksOn: async (date) => (await (await A('schedule')).blocks(date)).map((b) => ({ name: b.label, start: b.start, done: !!b.done })),
    waterGoalMl: () => { wRead().catch(() => {}); return water; },
    dietGoal: (date) => { (async () => { const t = await (await A('diet')).targetsFor(date); if (t) diet[date] = { kcal: t.kcal, protein: t.protein }; })().catch(() => {}); return diet[date] || null; },
    weightGoal: () => null,                                            // Training keeps no weight goal Pledge may read yet
    notify: { submit: async (n) => (await h.notify()).submit(n), resolve: async (app, ref) => (await h.notify()).resolve(app, ref) },       // the one Notifications engine: a reminder the person asks for (the recap at 8 pm)
    schedule: {
      findGap: async (date, minutes, { after = 0 } = {}) => { const g = (await (await A('schedule')).freeSlots(date, { minutes, from: after }))[0]; return g ? { start: hm(g.start), end: hm(g.start + minutes) } : null; },
      addBlock: async ({ date, start, end, title }) => (await A('schedule')).addBlock({ date, start, end, title }),
      removeBlock: async (token) => (await A('schedule')).removeBlock(token),
    },
    training: { recoveryOn: async (date) => (await (await A('training')).day(addDays(date, -1))).sessions.some((s) => s.durationSec >= 3600) },
    // a miss costs a small task: only To-Do and Schedule take one here (Chores has no way to add a one-off job yet)
    forfeit: {
      create: async (app, { title, due, pledgeId }) => {
        if (app === 'todo') { const r = await (await A('todo')).add({ title, due, from: { app: 'pledge', ref: pledgeId } }); return ref('todo', r.id); }
        if (app === 'schedule') return ref('schedule', await (await A('schedule')).addBlock({ title, date: due, ref: pledgeId }));
        throw Object.assign(new Error('That app cannot take a task yet'), { code: 'unavailable' });
      },
      remove: async (r) => { const [app, id] = parse(r); if (app === 'todo') await (await A('todo')).remove(id); else if (app === 'schedule') await (await A('schedule')).removeBlock(id); },
    },
    // a message to a person: to me it goes through the one Notifications engine; to someone else (a supporter) the server callable notifyMember sends it (functions/README.md round 5).
    // Until the server has it the call answers `unavailable`: nothing is sent and Pledge carries on. Only the three fixed message types go, never free text.
    send: async (uid, msg = {}) => {
      if (uid === h.me()) { const text = PLEDGE_TEXT[msg.type]; if (text) await h.notifier('pledge')(text[0], text[1], { kind: 'reminder', ref: msg.pledgeId, key: 'pledge:' + msg.type + ':' + msg.pledgeId }); return; }
      if (!uid || !h.call || !PLEDGE_TEXT[msg.type]) return;
      try { await h.call('notifyMember', { toUid: uid, type: msg.type, pledgeId: msg.pledgeId, name: String(h.nameOf(h.me()) || '').slice(0, 40) }); } catch { /* not available or refused: the message is a nicety, never an error for the person */ }
    },
    // the goals Pledge may offer as pledges: the last known answer comes at once, a fresh read starts (same way as the water and diet goals above)
    goals: () => { gRead().catch(() => {}); return goals; },
    // no `budget` port: the Budget engine has no way to set money aside yet, so Pledge says "Budget is not available here" (add budget.reserve/cancel/release to the Budget adapter when it has one)
  };
}

// ---- Skin: what its engine asks (Grocery for a bottle that ran low) ----
export function skinIo(h) { const G = () => h.adapter('grocery'); return { ...(h.reauth ? { reauth: h.reauth } : {}), grocery: { add: async (l) => (await G()).add(l), remove: async (t) => (await G()).remove(t) } }; }

// ---- Notes: To-Do for "make a task", Schedule for "put this list in my day". Grocery stock-in goes to the Grocery engine's stockIn; Calendar trips and Diet recipes are read from those engines' own records. ----
export function notesPorts(h) {
  const A = (app) => h.adapter(app);
  return {
    // N-06: the Calendar's own events (a trip makes a packing list); N-25: the person's recipes, as ingredient names
    calendar: { trips: async (from, to) => (await h.engine('calendar')).events().filter((e) => e.start && e.start.date >= from && e.start.date <= to) },
    diet: { recipes: async () => (await (await A('diet')).state()).recipes.filter((r) => (r.items || []).length).map((r) => ({ id: r.id, name: r.name })),
      recipeLines: async (id) => { const s = await (await A('diet')).state(), r = s.recipes.find((x) => x.id === id), foods = new Map((s.foods || []).map((f) => [f.id, f.name])); return ((r && r.items) || []).map((i) => foods.get(i.foodId) || i.name).filter(Boolean); } },
    todo: { add: async ({ title, notes, from, due, priority, who, household }) => { const r = await (await A('todo')).add({ title, notes, from, due, priority, assignees: who ? [who] : [], household }); return { id: r.id, existed: r.existed, undo: r.undo }; } },
    grocery: { stockIn: async (lines) => (await A('grocery')).stockIn(lines) },
    schedule: { addBlock: async ({ label, steps }) => { const s = await A('schedule'), id = await s.addBlock({ label, steps }); return { id, undo: async () => s.removeBlock(id) }; } },
  };
}
