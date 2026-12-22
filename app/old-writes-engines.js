// The old Hub's voice commands for Water, Schedule, Pledge, Diet and Skin when that app is released: run the NEW app's own engine
// (features/integration/hub-core.js, the same wiring the doors use) on the old Hub's signed-in database, so what is written is what
// the app itself would write. Loaded with import() by app/old-writes.js only when such a command is spoken.
// io = the same as app/old-writes-core.js: { db (compat Firestore), uid (signed in), FieldValue, today(), now() }.
// The person is the Hub's open profile. When that is not the signed-in account, the write is a household partner's: it carries the
// edit-history entry the rules ask for, and the rules refuse it unless that person allows edits for the app.
import { createStore } from '../data/store/store.js';
import { createBus } from '../core/bus/bus.js';
import { createHubCore } from '../features/integration/hub-core.js';
import { whoIs } from './old-writes-core.js';

const isFv = (v) => v && typeof v === 'object' && typeof v.__fv === 'string';
const denied = (e) => /permission[-_ ]denied|insufficient permissions/i.test(String((e && (e.code || '')) + ' ' + (e && e.message)));

// data/store's backend interface on the compat SDK the old Hub already holds
export function compatBackend(io, who) {
  const F = io.FieldValue, partner = who.uid !== io.uid, mine = 'users/' + who.uid + '/';
  const toSdk = (v) => {
    if (isFv(v)) return v.__fv === 'serverTime' ? F.serverTimestamp() : v.__fv === 'increment' ? F.increment(v.n) : v.__fv === 'arrayUnion' ? F.arrayUnion(...v.items) : v.__fv === 'arrayRemove' ? F.arrayRemove(...v.items) : F.delete();
    if (Array.isArray(v)) return v.map(toSdk);
    if (v && Object.getPrototypeOf(v) && Object.getPrototypeOf(Object.getPrototypeOf(v)) === null) return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, toSdk(x)]));
    return v;
  };
  const plain = (v) => {
    if (v && typeof v.toMillis === 'function') return v.toMillis();
    if (Array.isArray(v)) return v.map(plain);
    if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, plain(x)]));
    return v;
  };
  // a partner may not read the owner-only records (their settings, private health facts): the engine then works on its defaults
  const soft = async (p, none) => { try { return await p(); } catch (e) { if (partner && denied(e)) return none; throw e; } };
  return {
    stats: () => ({ reads: 0, writes: 0 }), online: () => true, onOnline: () => () => {}, pendingCount: () => 0,
    get: (path) => soft(async () => { const d = await io.db.doc(path).get(); return { exists: d.exists, id: d.id || path.split('/').pop(), path, data: d.exists ? plain(d.data()) : undefined }; }, { exists: false, id: path.split('/').pop(), path }),
    query: (coll, q = {}) => soft(async () => {
      let r = io.db.collection(coll);
      for (const [f, op, v] of q.where || []) r = r.where(f, op, v);
      for (const [f, d] of q.orderBy || []) r = r.orderBy(f, d);
      if (q.limit) r = r.limit(q.limit);
      const out = []; (await r.get()).forEach((d) => out.push({ id: d.id, path: coll + '/' + d.id, data: plain(d.data()) })); return out;
    }, []),
    watch: () => () => {}, watchDoc: () => () => {},
    commit(ops) {
      const batches = []; let shared = null;
      for (const o of ops) {
        const data = o.data && { ...o.data };
        if (data && partner) { for (const k of ['createdBy', 'updatedBy']) if (data[k] !== undefined) data[k] = io.uid; }
        const ref = io.db.doc(o.path), own = partner && o.path.startsWith(mine);
        const b = own ? io.db.batch() : (shared || (shared = io.db.batch()));
        if (own) {                                           // the record and its history entry, alone in one batch (the rules' limit)
          const [, , kind, id] = o.path.split('/'), cid = 'hub' + io.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36);
          data.lastChangeId = cid; batches.push(b);
          b.set(io.db.doc(mine + 'changes/' + cid), { owner: who.uid, createdBy: io.uid, createdAt: F.serverTimestamp(), updatedBy: io.uid, updatedAt: F.serverTimestamp(), deleted: false, v: 1, kind, docId: id, op: o.op === 'set' && !o.merge ? 'create' : 'update', before: null });
        }
        if (o.op === 'delete') b.delete(ref); else if (o.op === 'set') b.set(ref, toSdk(data), o.merge ? { merge: true } : {}); else b.update(ref, toSdk(data));
      }
      if (shared) batches.push(shared);
      const acked = (async () => { for (const b of batches) await b.commit(); })();
      acked.catch(() => {});
      return { accepted: acked, acked };                     // the caller learns of a refusal (the old Hub has no offline queue to retry it)
    },
  };
}

async function open(io, profile) {
  const who = await whoIs(io, profile); if (who.error) throw new Error(who.error);
  const backend = compatBackend(io, who), bus = createBus({ strict: false }), store = createStore({ backend, bus });
  store.plug({ session: () => ({ uid: who.uid, hid: who.hid }) });
  const mem = new Map(), kv = { get: async (k) => mem.get(k), set: async (k, v) => { mem.set(k, v); }, del: async (k) => { mem.delete(k); }, keys: async () => [...mem.keys()] };
  const clock = () => new Date(io.now()), nowMin = () => clock().getHours() * 60 + clock().getMinutes(), pad = (n) => String(n).padStart(2, '0');
  const names = Object.fromEntries(who.members.map((m) => [m.uid, m.name]));
  const hub = createHubCore({ bus, store, kv, today: io.today, nowMin, hhmm: () => pad(clock().getHours()) + ':' + pad(clock().getMinutes()), now: io.now, me: who.uid, people: who.members.map((m) => m.uid), names });
  return { who, hub };
}
const fail = (message) => ({ ok: false, message });
const refused = 'That person has not allowed edits from your account, so I left it. Change it in the new app on their phone.';
async function guard(fn) { try { return await fn(); } catch (e) { if (denied(e)) return fail(refused); throw e; } }

export const logWater = (io, { profile, ml }) => guard(async () => {
  const w = await (await open(io, profile)).hub.engine('water'); await w.load();
  const r = await w.add(ml, { src: 'voice' });
  return { ok: true, total: w.total(), undo: () => w.remove([r.s.id]) };
});

// today's blocks of the new Schedule ({id, name}) and the tick on one of them
export async function scheduleDay(io, { profile }) {
  const S = await (await open(io, profile)).hub.engine('schedule'), day = await S.day(io.today());
  return {
    blocks: day.blocks.map((b) => ({ id: b.id, name: String(b.title || '').trim() })).filter((b) => b.name),
    set: (id, done, source) => guard(async () => { const r = await S.tick(io.today(), id, done, source ? { source } : {}); return { ok: true, same: !!r.same, undo: r.undo || (async () => {}) }; }),
  };
}

// the pledges the person ticks themselves, live today, and the tick
export async function pledgeList(io, { profile }) {
  const { who, hub } = await open(io, profile);
  if (who.uid !== io.uid) return { error: 'Pledges are private, so only ' + (who.members.find((m) => m.uid === who.uid) || {}).name + "'s own sign-in can tick them. Open the new Pledge on their phone.", pledges: [] };
  const P = await hub.engine('pledge'), d = io.today();
  return {
    pledges: P.list().filter((p) => !p.claimed && p.kind !== 'linked' && !p.quit && p.start && d >= p.start),
    tick: (id) => guard(async () => {
      const cur = P.list().find((p) => p.id === id); if (cur && cur.log && cur.log[d]) return { ok: true, same: true, undo: async () => {} };
      const r = await P.tick(id, d); if (r.error) return fail(r.message || "I couldn't tick that pledge (" + r.error + ').');
      return { ok: true, undo: r.undo };
    }),
  };
}

// voice food commands: 'add' a quick entry, 'ate' / 'skip' a planned meal
export const diet = (io, { profile, kind, o }) => guard(async () => {
  const D = (await (await open(io, profile)).hub.engine('diet')).diary, date = io.today();
  if (kind === 'add') {
    const kc = Number(o.kcal) || 0; if (!(kc > 0)) return fail('How many calories?');
    const name = o.name || 'Food', r = await D.quickAdd(date, { name, kcal: kc, protein: Number(o.protein) || 0 });
    return { ok: true, message: 'Logged ' + name + ', ' + Math.round(kc) + ' calories.', label: 'logging ' + name, undo: () => D.remove(r.id) };
  }
  const q = String(o.name || '').toLowerCase().trim(), { rows } = await D.rows(date);
  const hit = rows.find((r) => r.slot && r.slot.toLowerCase() === q) || rows.find((r) => (r.name || '').toLowerCase().includes(q) || (r.slot || '').toLowerCase().includes(q));
  if (!hit) return fail("I couldn't find a planned " + q + ' in the new Diet.');
  if (hit.status === 'eaten') return fail(hit.name + ' is already logged.');
  if (kind === 'ate' && hit.choice) return fail(hit.name + ' has options. Tick it in the new Diet to pick.');
  const val = kind === 'skip' ? 'skipped' : 'eaten', was = hit.status, r = await D.setStatus(date, hit.key, val);
  if (!r || !r.changed) return fail("I couldn't update that.");
  return { ok: true, message: kind === 'skip' ? 'Skipped ' + hit.name + '.' : 'Logged ' + hit.name + ', ' + Math.round(hit.n.calories) + ' calories and ' + Math.round(hit.n.protein) + ' grams of protein.',
    label: (kind === 'skip' ? 'skipping ' : 'logging ') + hit.name, undo: () => D.setStatus(date, r.id, was) };
});

// voice "did my morning routine": every due, not optional step of the sections the words name
export const skin = (io, { profile, word }) => guard(async () => {
  const E = await (await open(io, profile)).hub.engine('skin'), date = io.today(), secs = (await E.day(date)).sections;
  if (!secs.length) return fail('There is no skin routine planned for today.');
  const w = String(word || '').toLowerCase();
  const pick = /morning|am\b/.test(w) ? secs.filter((s) => s.key === 'am') : /night|evening|pm\b|face/.test(w) ? secs.filter((s) => s.key !== 'am' && s.key !== 'body') : /body|shower/.test(w) ? secs.filter((s) => s.key === 'body') : /nizoral|scalp|hair/.test(w) ? secs.filter((s) => s.key === 'nizoral') : secs;
  if (!pick.length) return fail("There's no " + w + ' routine today.');
  const done = [];
  for (const s of pick) for (const st of s.steps) if (st.due !== false && !st.optional && !st.done) { const r = await E.tick(date, s.key, st.id, true); if (r.changed) done.push([s.key, st.id]); }
  if (!done.length) return fail('That routine is already done.');
  return { ok: true, message: 'Ticked ' + done.length + ' skin step' + (done.length === 1 ? '' : 's') + '.', label: 'ticking the skin routine', undo: async () => { for (const [k, id] of done) await E.tick(date, k, id, false); } };
});
