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

// minutes east of UTC at an instant in a zone (the Time engine knows the zone; no Date local methods)
export const offsetMin = (ms, tz) => { const t = toZone(ms, tz), [y, m, d] = t.date.split('-').map(Number); return Math.round((Date.UTC(y, m - 1, d, t.hour, t.minute) - Math.floor(ms / 60000) * 60000) / 60000); };

// ---- Training: who the circle views may show (the partner, plus the circle members the door knows), the Health reader, Diet's menus ----
export function trainingPorts(h, { circleMembers = null, storage = null } = {}) {
  const others = () => h.people().filter((id) => id !== h.me());
  let reader = null, aiOn = false; const kvOn = async () => { aiOn = !!(await h.kv.get('ai.on')); };
  const health = async () => reader || (reader = (await import('../training/health.js')).createHealthReader({ store: h.store, offMin: () => offsetMin(h.now(), h.tz) }));
  return {
    sharing: { people: async () => [...others().map((uid) => ({ uid, name: h.nameOf(uid), role: 'partner' })), ...(circleMembers ? await circleMembers().catch(() => []) : [])] },
    health: { day: async (d) => (await health()).day(d), workouts: async (d) => (await health()).workouts(d) },
    dietMenus: { attach: async (prog) => (await h.engine('diet')).library.menus.attach(prog) },
    // progress photos are the Skin vault's (encrypted on the device, never shared). Only there when the shell has a file store for the ciphertext (`storage`: {put,get,remove,list}); else Training says the vault is not available.
    photos: storage ? ['list', 'add', 'image', 'thumbnail', 'remove'].reduce((o, k) => { o[k] = async (...a) => { const p = (await h.engine('skin')).photos; if (!p) throw Object.assign(new Error('The photo vault is not available.'), { code: 'unavailable' }); return p[k](...a); }; return o; }, {}) : null,
    // AI is on when the person turned it on (kv `ai.on`) and the server can be called; the voice screen is the only place Training asks
    ai: { enabled: () => { kvOn().catch(() => {}); return !!(h.call && aiOn); } },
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
    // a message to a person: to me it goes through the one Notifications engine; to someone else it needs a server callable that does not exist yet (functions/README.md), so nothing is sent
    send: async (uid, msg = {}) => { if (uid !== h.me()) return; const text = PLEDGE_TEXT[msg.type]; if (text) await h.notifier('pledge')(text[0], text[1], { kind: 'reminder', ref: msg.pledgeId, key: 'pledge:' + msg.type + ':' + msg.pledgeId }); },
    // the goals Pledge may offer as pledges: the last known answer comes at once, a fresh read starts (same way as the water and diet goals above)
    goals: () => { gRead().catch(() => {}); return goals; },
    // no `budget` port: the Budget engine has no way to set money aside yet, so Pledge says "Budget is not available here" (add budget.reserve/cancel/release to the Budget adapter when it has one)
  };
}

// ---- Skin: what its engine asks (Grocery for a bottle that ran low) ----
export function skinIo(h) { const G = () => h.adapter('grocery'); return { grocery: { add: async (l) => (await G()).add(l), remove: async (t) => (await G()).remove(t) } }; }

// ---- Notes: To-Do for "make a task", Schedule for "put this list in my day". Calendar trips, Grocery stock-in and Diet recipe lines have no adapter method yet: those ports stay out and Notes says "not connected". ----
export function notesPorts(h) {
  const A = (app) => h.adapter(app);
  return {
    todo: { add: async ({ title, notes, from }) => { const r = await (await A('todo')).add({ title, notes, from }); return { id: r.id, undo: r.undo }; } },
    schedule: { addBlock: async ({ label, steps }) => { const s = await A('schedule'), id = await s.addBlock({ label, steps }); return { id, undo: async () => s.removeBlock(id) }; } },
  };
}
