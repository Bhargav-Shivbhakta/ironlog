// The Pledge engine on the store and the bus: one `pledges` record per pledge (the old whole-state document is gone), ticks written key by key
// (`log.<date>`), so two devices never overwrite each other's ticks. Pure maths is in core.js, sources in sources.js; this file reads, writes and emits.
// Events: pledge.dayMarked {pledgeId, date}, pledge.completed {pledgeId, date} (when a pledge becomes kept), pledge.failed {pledgeId, date} (the day it was lost, once),
// pledge.claimed {pledgeId, date} (the prize was taken), pledge.restDay {pledgeId, date} (a rest day was used). Everything undoable returns an `undo` closure
// for the toast, and a deleted pledge stays 30 days in "recently deleted".
import { calc, dueToday, isDue, addDays, pend, plen } from './core.js';
import { evaluate, checkSource } from './sources.js';
import { loadFacts, needsOf, earliest } from './readers.js';
import { claimStep, confirmStep, rejectStep } from './share.js';
import { createMore } from './engine-more.js';
import { cleanSave } from './quit.js';
import { cleanMood } from './mood.js';
import { createProofs, isProofImg } from './proofs.js';

const clone = (x) => JSON.parse(JSON.stringify(x));
const NEW = { why: '', kind: 'own', mode: 'days', days: [0, 1, 2, 3, 4, 5, 6], perWeek: 3, length: 28, misses: 0, log: {}, claimed: null, remind: { on: true, onlyIfNotDone: true, early: true } };
export const BIN_DAYS = 30;
export const PIECES = ['log', 'notes', 'vals', 'at', 'rest', 'slips'];

// deps: {store, bus?, today: () => 'YYYY-MM-DD', nowMin?: () => minutes, now?: () => ms, me?: () => uid, people?: () => [{uid, name}], ports?, call?, storage?, ids?}
export function createPledge(deps) {
  const { store, bus = null, today, now = Date.now, ports = {} } = deps, nowMin = deps.nowMin || (() => { const d = new Date(now()); return d.getHours() * 60 + d.getMinutes(); });
  const S = { rows: new Map(), loaded: false, busy: Promise.resolve(), nightFrom: 22 * 60 };
  const T = () => today(), emit = (t, d) => { try { bus && bus.emit(t, d); } catch { /* an event the catalogue does not know is never fatal */ } };
  const me = () => (deps.me ? deps.me() : store.me && store.me());
  const ref = (id) => ({ kind: 'pledges', id });
  const row = (id) => S.rows.get(id) || null;
  const proofs = createProofs({ store, T: () => today() });   // photos in their own records (proofs.js; review M3, M4); `proofs` on a row is in memory only
  const withProofs = (id) => { const p = S.rows.get(id); if (p) S.rows.set(id, { ...p, proofs: proofs.of(id) }); };
  // a pledge as the maths sees it: quit pledges are kept every day that has no slip (once the day is over, or late in the evening)
  function view(p) {
    if (!p) return null; if (!p.quit || p.claimed) return p;
    const t = T(), log = { ...(p.log || {}) }, last = nowMin() >= S.nightFrom ? t : addDays(t, -1), end = pend(p);
    for (let d = p.start; d <= last && d <= end; d = addDays(d, 1)) if (!(p.slips && p.slips[d]) && !(p.rest && p.rest[d]) && isDue(p, d)) log[d] = 1;
    return { ...p, log };
  }
  const CALC = new WeakMap();   // a record is replaced (never changed in place) on every write, so its answer can wait for the next write
  const calcOf = (p) => { if (!p || typeof p !== 'object') return calc(view(p), T()); const key = T() + (p.quit ? (nowMin() >= S.nightFrom ? 'n' : 'd') : ''), hit = CALC.get(p); if (hit && hit.key === key) return hit.v; const v = calc(view(p), T()); CALC.set(p, { key, v }); return v; };
  async function load() { const rs = await store.query('pledges', [], { source: 'server' }).catch(() => store.query('pledges', [])); S.rows = new Map(rs.filter((r) => !r.deleted).map((r) => [r.id, r])); S.loaded = true;
    await proofs.load().catch(() => {}); for (const p of [...S.rows.values()]) { if (p.proofs) await proofs.migrate(p, (patch) => store.update(ref(p.id), patch)).catch(() => {}); withProofs(p.id); }
    await more.api.checkFailed().catch(() => {}); await more.api.syncShares().catch(() => {}); return list(); }
  const list = () => [...S.rows.values()].sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0) || (a.id < b.id ? -1 : 1));
  const set = (id, patch) => { const p = S.rows.get(id); if (!p) return null; const q = clone(p); for (const [k, v] of Object.entries(patch)) { if (v === undefined || (v && v.__fv === 'delete')) { const [a, b] = k.split('.'); if (b) delete (q[a] || {})[b]; else delete q[k]; } else if (k.includes('.')) { const [a, b] = k.split('.'); q[a] = q[a] || {}; q[a][b] = v; } else q[k] = v; } S.rows.set(id, q); return q; };
  // write: local copy first (the screen can draw at once), then the store; a refusal puts the old copy back
  async function write(id, patch) {
    const before = S.rows.get(id); if (!before) return { error: 'missing' }; const snap = clone(before); set(id, patch);
    try { await store.update(ref(id), Object.fromEntries(Object.entries(patch).map(([k, v]) => [k, v === undefined ? store.fv.del() : v]))); await more.api.publish(id); return { ok: true }; }
    catch (e) { S.rows.set(id, snap); return { error: 'refused', message: 'Could not save that. Try again.' }; }
  }
  const back = (id, keys) => { const p = row(id); const o = {}; for (const k of keys) o[k] = p && p[k] !== undefined ? clone(p[k]) : undefined; return o; };

  function clean(f, base = {}) {
    const p = { ...clone(NEW), ...base, ...clone(f) }; p.title = String(p.title || '').trim().slice(0, 120); p.why = String(p.why || '').slice(0, 300);
    p.length = Math.max(1, Math.min(365, Math.round(+p.length || plen(p)))); delete p.weeks; p.misses = Math.max(0, Math.min(30, Math.round(+p.misses || 0))); p.perWeek = Math.max(1, Math.min(7, Math.round(+p.perWeek || 3)));
    if (p.mode === 'milestone') p.days = [0, 1, 2, 3, 4, 5, 6]; if (p.kind === 'own') { p.src = null; if (p.mode === 'milestone') p.mode = 'days'; }
    const pr = p.prize || {}, url = String(pr.url || '').trim(), link = url && !/^https?:\/\//i.test(url) ? 'https://' + url : url;
    p.prize = { name: String(pr.name || '').trim().slice(0, 80), url: /^https?:\/\//i.test(link) ? link : '', image: /^(data:image\/(jpeg|png|webp);base64,|https:\/\/)/i.test(pr.image || '') ? pr.image : '', imageRef: pr.imageRef || null, ...(+pr.amount > 0 ? { amount: Math.round(+pr.amount * 100) / 100 } : {}) };
    const sv = p.quit ? cleanSave(p.save) : null; if (sv) p.save = sv; else if (base.save) p.save = null; else delete p.save;   // quit pledges: what the habit cost a day
    if (p.kind === 'own' && !p.quit && p.timer && Number.isFinite(+p.timer.min)) p.timer = { min: Math.max(0, Math.min(600, Math.round(+p.timer.min))) }; else if (base.timer) p.timer = null; else delete p.timer;   // a countdown (min) or a stopwatch (0)
    return p;
  }
  function check(p, edit) {
    if (!p.title) return 'Give the pledge a name'; if (p.mode === 'days' && !p.days.length) return 'Pick at least one day'; if (!/^\d{4}-\d\d-\d\d$/.test(p.start || '')) return 'Pick a start date';
    if (p.kind === 'linked') { const m = checkSource(p.src); if (m) return m; }
    return null;
  }
  async function add(fields) {
    const p = clean({ start: T(), ...fields }); const bad = check(p); if (bad) return { error: 'invalid', message: bad };
    const r = await store.create('pledges', p, deps.ids ? { id: deps.ids() } : {}); S.rows.set(r.id, { id: r.id, ...p, createdAt: now() });
    if (p.kind === 'linked') await more.syncLinked();
    await more.api.publish(r.id); const made = row(r.id); return { id: r.id, pledge: made, undo: () => remove(r.id, { silent: true }) };
  }
  async function edit(id, fields) {
    const old = row(id); if (!old) return { error: 'missing' }; const p = clean(fields, old); const bad = check(p, true); if (bad) return { error: 'invalid', message: bad };
    const patch = {}; for (const k of Object.keys(p)) if (k !== 'log' && JSON.stringify(p[k]) !== JSON.stringify(old[k])) patch[k] = p[k];
    const snap = back(id, Object.keys(patch)); if (!Object.keys(patch).length) return { id, undo: async () => {} };
    const r = await write(id, patch); if (r.error) return r; if (p.kind === 'linked') await more.syncLinked();
    return { id, undo: () => write(id, snap) };
  }
  async function remove(id, o = {}) { const p = row(id); if (!p) return { error: 'missing' }; const snap = clone(p); S.rows.delete(id); await store.softDelete(ref(id)); await more.api.publish(id); if (p.forfeit && p.forfeit.ref && ports.forfeit) await ports.forfeit.remove(p.forfeit.ref).catch(() => {}); return { ok: true, undo: async () => { await store.restore(ref(id)); S.rows.set(id, snap); } }; }
  async function bin() { const from = now() - BIN_DAYS * 864e5; return (await store.query('pledges', [['deleted', '==', true]], { includeDeleted: true })).filter((r) => (r.updatedAt ? (r.updatedAt.toMillis ? r.updatedAt.toMillis() : +r.updatedAt) : now()) >= from); }
  async function recover(id) { await store.restore(ref(id)); await load(); return { ok: true }; }

  // ---- ticking ----
  async function tick(id, date, o = {}) {
    const p = row(id); if (!p) return { error: 'missing' }; const d = date || T(); if (p.claimed) return { error: 'claimed' };
    if (p.kind === 'linked' && !o.force) return { error: 'linked', message: 'Ticks itself from ' + (p.src && p.src.type) };
    if (d > T() || d < p.start || d > pend(p)) return { error: 'out', message: 'That day is outside the pledge.' };
    const v = view(p), was = !!(v.log && v.log[d]);
    if (p.quit) return slipToggle(id, d, was);
    if (!was && !isDue(v, d)) return { error: 'rest', message: 'Nothing due that day.' };
    const before = calc(v, T()), keys = ['log', 'notes', 'vals', 'at', 'rest'], snap = back(id, keys), patch = {};
    if (was) { patch['log.' + d] = undefined; patch['notes.' + d] = undefined; patch['vals.' + d] = undefined; patch['at.' + d] = undefined; }
    else {
      const t = p.target, val = o.value != null ? Math.max(0, +o.value || 0) : null;
      if (t && val != null) { patch['vals.' + d] = val; if (!(t.dir === 'down' ? val <= t.value : val >= t.value)) { const r = await write(id, patch); return r.error ? r : { on: false, short: true, value: val, need: t.value, unit: t.unit, undo: () => write(id, snap) }; } }
      patch['log.' + d] = 1; if (d === T()) patch['at.' + d] = nowMin(); if (o.note) patch['notes.' + d] = String(o.note).slice(0, 200);
      if (p.rest && p.rest[d]) patch['rest.' + d] = undefined;
    }
    const r = await write(id, patch); if (r.error) return r; const after = calcOf(row(id));
    if (!was) { emit('pledge.dayMarked', { pledgeId: id, date: d }); if (after.status === 'earned' && before.status !== 'earned') emit('pledge.completed', { pledgeId: id, date: d }); }
    return { on: !was, date: d, calc: after, earned: !was && after.status === 'earned' && before.status !== 'earned', undo: () => write(id, snap) };
  }
  async function slipToggle(id, d, was) { const p = row(id), snap = back(id, ['slips', 'log']); const r = await write(id, { ['slips.' + d]: was ? 1 : undefined }); return r.error ? r : { on: !was, slip: was, date: d, calc: calcOf(row(id)), undo: () => write(id, snap) }; }
  async function note(id, date, text) { const snap = back(id, ['notes']); const r = await write(id, { ['notes.' + date]: String(text || '').slice(0, 200) || undefined }); return r.error ? r : { undo: () => write(id, snap) }; }
  // rating gap 7: one mood word a day (mood.js); the same value again clears it
  async function mood(id, date, v) { const p = row(id); if (!p) return { error: 'missing' }; const snap = back(id, ['moods']), n = cleanMood(v), was = (p.moods || {})[date]; const r = await write(id, { ['moods.' + date]: n && n !== was ? n : undefined }); return r.error ? r : { on: !!(n && n !== was), undo: () => write(id, snap) }; }
  // rating gap 6: a proof photo for a day (shrunk on the device to a small JPEG); null removes it; Undo puts it back
  // each photo is its own record (proofs.js), the last 7 days kept; the pledge itself never holds one (review M4)
  async function proof(id, date, img) {
    const p = row(id); if (!p) return { error: 'missing' }; if (img && !isProofImg(img)) return { error: 'too-big', message: 'That photo is too big. Try another.' };
    const was = proofs.of(id)[date] || null, wasKept = proofs.isKept(id, date), put = async (v, kept = false) => { await proofs.set(id, date, v, { kept }); withProofs(id); await more.api.publish(id); };
    try { await put(img || null); } catch { withProofs(id); return { error: 'refused', message: 'Could not save that. Try again.' }; }
    return { undo: async () => { await put(was, wasKept).catch(() => {}); } };   // a replaced photo comes back as it was (kept or not)
  }
  async function claim(id) {
    const p = row(id); if (!p) return { error: 'missing' }; const c = calcOf(p); if (c.status !== 'earned') return { error: 'not-earned', message: 'Not kept yet.' };
    const s = claimStep(p, now()), snap = back(id, ['claimed', 'claim']), r = await write(id, { claimed: s.claimed || undefined, claim: s.claim || undefined }); if (r.error) return r;
    if (!s.waiting) { await more.release(id); emit('pledge.claimed', { pledgeId: id, date: T() }); }
    return { claimed: !s.waiting, waiting: s.waiting, undo: () => write(id, snap) };
  }
  // the owner confirms (or turns down) their own claim; a referee answers through the share record and the owner's app applies it on its next load
  async function confirm(id, ok, owner) {
    if (owner && owner !== (deps.me ? deps.me() : store.me && store.me())) { const r = await store.get({ kind: 'pledgeShares', id, owner }).catch(() => null); if (!r || !r.active || !r.claim || r.claim !== 'awaiting' || !r.supporter || r.supporter.uid !== me()) return { error: 'nothing' }; await store.update({ kind: 'pledgeShares', id, owner }, { claimReply: ok ? 'ok' : 'no', claimReplyBy: r.supporter.uid }); return { ok: true, undo: () => store.update({ kind: 'pledgeShares', id, owner }, { claimReply: null, claimReplyBy: null }) }; }
    const p = row(id); if (!p || !p.claim || p.claim.state !== 'awaiting') return { error: 'nothing' }; const step = ok ? confirmStep(p, now()) : rejectStep(p, now()), r = await write(id, { claim: step.claim, claimed: step.claimed || undefined }); if (r.error) return r; if (ok) { await more.release(id); emit('pledge.claimed', { pledgeId: id, date: T() }); } return { ok: true };
  }
  async function restart(id) {
    const p = row(id); if (!p) return { error: 'missing' }; const snap = back(id, ['start', 'log', 'notes', 'vals', 'at', 'rest', 'slips', 'pauses', 'claimed', 'claim', 'failedAt']);
    const r = await write(id, { start: T(), log: {}, notes: {}, vals: {}, at: {}, rest: {}, slips: {}, pauses: [], claimed: null, claim: null, failedAt: undefined }); if (r.error) return r; if (p.kind === 'linked') await more.syncLinked();
    return { calc: calcOf(row(id)), undo: () => write(id, snap) };
  }
  const more = createMore({ deps, S, T, nowMin, now, ports, row, view, calcOf, write, set, back, emit, clone, load, list, loadFacts, needsOf, earliest, evaluate, tickBase: tick, proofs });
  const api = { load, list, get: (id) => view(row(id)), raw: row, view, calc: calcOf, due: (p) => dueToday(view(p), T()), add, edit, remove, bin, recover, tick, note, mood, proof, claim, confirm, restart, today: T, ...more.api };
  return api;
}
