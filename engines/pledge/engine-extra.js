// The Pledge engine, part 3: what a miss costs (forfeit as a real task), the prize in Budget, a last-chance block in Schedule, the supporter and the squad,
// stats and the weekly recap, export / restore / the move from the old document, AI help, prize photos and the settings. Every outside step goes through a port
// (ports.forfeit, ports.budget, ports.schedule, ports.send, storage, call) and has a plain fallback; nothing here knows another app's code.
import { calc, addDays, isDue, pend } from './core.js';
import * as SH from './share.js';
import * as ST from './stats.js';
import * as IO from './portio.js';
import * as TP from './templates.js';
import { createAiClient, createPhotoStore } from './adapters.js';
import { restsLeft } from './remind.js';

export const FORFEIT_APPS = { chores: 'Chores', schedule: 'Schedule', todo: 'To-Do' };
export const DEFAULTS = { ai: false, photoStorage: false, health: true, remind: true, restPerMonth: 2, shareTitles: false };

export function createExtra(c) {
  const { deps, S, T, nowMin, now, ports, row, view, calcOf, write, back, emit, clone, load, list, mine, syncLinked, rest } = c;
  const store = deps.store, me = () => (deps.me ? deps.me() : store.me && store.me()), others = () => (deps.people ? deps.people() : []).filter((x) => x.uid !== me());
  let cfg = { ...DEFAULTS }; const ai = createAiClient({ call: deps.call, enabled: () => cfg.ai }), photos = createPhotoStore({ storage: deps.storage, enabled: () => cfg.photoStorage });
  async function settings() { const r = await store.get({ kind: 'settings', id: 'pledge' }).catch(() => null); cfg = { ...DEFAULTS, ...(r || {}) }; for (const k of ['id', 'owner', 'createdAt', 'createdBy', 'updatedAt', 'updatedBy', 'lastChangeId', 'deleted', 'v']) delete cfg[k]; return { ...cfg }; }
  async function setSettings(patch) { const old = { ...cfg }; cfg = { ...cfg, ...patch }; await store.create('settings', patch, { id: 'pledge' }); return { undo: async () => { cfg = old; await store.create('settings', Object.fromEntries(Object.keys(patch).map((k) => [k, old[k]])), { id: 'pledge' }); } }; }
  const ok = (r) => r && !r.error;
  // ---- forfeit: a small task instead of money, due the next day, in the app the person picked ----
  async function setForfeit(id, f) { const p = row(id); if (!p) return { error: 'missing' }; const snap = back(id, ['forfeit']), v = f && f.title && FORFEIT_APPS[f.app] ? { app: f.app, title: String(f.title).slice(0, 80), ref: null } : undefined; const r = await write(id, { forfeit: v }); return r.error ? r : { undo: () => write(id, snap) }; }
  async function runForfeit(id) {
    const p = row(id); if (!p || !p.forfeit || !p.forfeit.title || p.forfeit.ref) return { error: 'nothing' }; if (calcOf(p).status !== 'failed') return { error: 'not-failed' };
    if (!ports.forfeit) return { error: 'unavailable', message: FORFEIT_APPS[p.forfeit.app] + ' is not available here.' };
    let ref; try { ref = await ports.forfeit.create(p.forfeit.app, { title: p.forfeit.title, due: addDays(T(), 1), pledgeId: id, supporter: p.supporter && p.supporter.uid || null }); } catch { return { error: 'failed', message: 'Could not add the task. Try again.' }; }
    const snap = back(id, ['forfeit']); await write(id, { 'forfeit.ref': ref }); return { ref, undo: async () => { await ports.forfeit.remove(ref).catch(() => {}); await write(id, snap); } };
  }
  // ---- the prize in Budget: reserved when the pledge starts, released when it is claimed ----
  async function reserve(id) {
    const p = row(id); if (!p || !p.prize || !(p.prize.amount > 0) || (p.budget && p.budget.ref)) return { error: 'nothing' }; if (!ports.budget) return { error: 'unavailable', message: 'Budget is not available here.' };
    let ref; try { ref = await ports.budget.reserve({ name: p.prize.name || p.title, amount: p.prize.amount, pledgeId: id }); } catch { return { error: 'failed', message: 'Could not reserve it. Try again.' }; }
    const snap = back(id, ['budget']); await write(id, { budget: { ref, released: false } }); return { ref, undo: async () => { await ports.budget.cancel(ref).catch(() => {}); await write(id, snap); } };
  }
  async function release(id) {
    const p = row(id); if (!p || !p.budget || !p.budget.ref || p.budget.released || !ports.budget) return { error: 'nothing' };
    try { await ports.budget.release(p.budget.ref); } catch { return { error: 'failed' }; } const snap = back(id, ['budget']); await write(id, { 'budget.released': true }); return { undo: async () => { await ports.budget.reserve({ name: p.prize.name, amount: p.prize.amount, pledgeId: id, ref: p.budget.ref }).catch(() => {}); await write(id, snap); } };
  }
  // ---- a last-chance block in Schedule: the first free gap before dinner that fits (the port knows the day) ----
  async function lastChanceBlock(id, minutes = 40) {
    const p = row(id); if (!p) return { error: 'missing' }; if (!ports.schedule || !ports.schedule.findGap) return { error: 'unavailable', message: 'Schedule is not available here.' };
    const gap = await ports.schedule.findGap(T(), minutes, { after: nowMin() }).catch(() => null); if (!gap) return { error: 'no-gap', message: 'No free ' + minutes + ' minutes today.' };
    const ref = await ports.schedule.addBlock({ date: T(), start: gap.start, end: gap.end, title: p.title }); return { gap, ref, undo: () => ports.schedule.removeBlock(ref) };
  }
  // ---- supporter, referee and squad (pledge-next §4): both agree, either stops any time ----
  const send = (uid, msg) => (ports.send ? ports.send(uid, msg) : Promise.resolve());
  async function invite(id, uid, role = 'supporter') { const p = row(id); if (!p) return { error: 'missing' }; const r = SH.invite(p, uid, role, me()); if (r.error) return r; const snap = back(id, ['supporter']); await write(id, { supporter: r.supporter }); await send(uid, { type: 'pledge.invite', pledgeId: id, role }); return { undo: async () => { await write(id, snap); await send(uid, { type: 'pledge.invite.cancel', pledgeId: id }); } }; }
  async function agreed(id, uid, yes) { const p = row(id); if (!p || !p.supporter || p.supporter.uid !== uid) return { error: 'nothing' }; const snap = back(id, ['supporter']); await write(id, { supporter: yes ? SH.accept(p.supporter, now()) : undefined }); return { undo: () => write(id, snap) }; }
  async function setSupport(id, patch) { const p = row(id); if (!p || !p.supporter) return { error: 'nothing' }; const snap = back(id, ['supporter']); await write(id, { supporter: { ...p.supporter, ...patch } }); return { undo: () => write(id, snap) }; }
  async function stopSupport(id) { const p = row(id), snap = back(id, ['supporter']); if (p && p.supporter) await send(p.supporter.uid, { type: 'pledge.invite.cancel', pledgeId: id }); await write(id, { supporter: undefined }); return { undo: () => write(id, snap) }; }
  async function cheer(id, owner, text = SH.CHEERS[0]) { if (!SH.CHEERS.includes(text)) return { error: 'text' }; await send(owner, { type: 'pledge.cheer', pledgeId: id, text }); return { ok: true }; }
  async function nudge(id) { const p = row(id); if (!p || !p.supporter) return { error: 'nothing' }; await send(p.supporter.uid, { type: 'pledge.nudge', pledgeId: id, misses: 2 }); return { ok: true }; }
  // pledges where the person is the supporter, as the owner allows them to be seen
  async function supporting() { const out = []; for (const m of others()) { const rs = await store.query('pledges', [], { owner: m.uid, source: 'server' }).catch(() => store.query('pledges', [], { owner: m.uid })).catch(() => []); for (const p of rs) if (p.supporter && p.supporter.uid === me() && p.supporter.state === 'agreed') out.push({ owner: m, view: SH.view(p, T(), { level: p.supporter.role }) }); } return out; }
  // invitations to me (someone asked me to cheer them on or give the OK) and my answer; either side can stop at any time
  async function invites() { const out = []; for (const m of others()) { const rs = await store.query('pledges', [], { owner: m.uid, source: 'server' }).catch(() => store.query('pledges', [], { owner: m.uid })).catch(() => []); for (const p of rs) if (p.supporter && p.supporter.uid === me() && p.supporter.state !== 'agreed') out.push({ id: p.id, owner: m, role: p.supporter.role, title: p.hideTitle ? 'A pledge' : p.title }); } return out; }
  async function answer(id, owner, yes) {
    const p = await store.get({ kind: 'pledges', id, owner }).catch(() => null); if (!p || !p.supporter || p.supporter.uid !== me()) return { error: 'nothing' }; const before = p.supporter;
    await store.update({ kind: 'pledges', id, owner }, { supporter: yes ? SH.accept(before, now()) : store.fv.del() }); return { undo: () => store.update({ kind: 'pledges', id, owner }, { supporter: before }) };
  }
  async function squad() { const members = [{ uid: me(), name: 'You' }, ...others()], by = { [me()]: list().filter((p) => p.squad).map(view) }; for (const m of others()) by[m.uid] = (await store.query('pledges', [], { owner: m.uid, source: 'server' }).catch(() => store.query('pledges', [], { owner: m.uid })).catch(() => [])).map(view); return SH.squadRow(members, by, T()); }
  // ---- numbers and words ----
  const statsOf = (id) => { const p = view(row(id)); return p ? ST.stats(p, T()) : null; };
  const recap = (week) => ST.recap(list().map(view), T(), week);
  const insightInput = () => ST.insightInput(list().map(view), T());
  const todayInfo = () => ST.today(list().map(view), T());
  // quit pledges: write the kept days (the maths already counts them; this makes them visible to the supporter and to Insights)
  async function nightTick() {
    const done = [];
    for (const p of list().filter((x) => x.quit && !x.claimed)) { const v = view(p), add = Object.keys(v.log).filter((d) => !(p.log || {})[d]); if (!add.length) continue; const snap = back(p.id, ['log']); await write(p.id, { log: v.log }); done.push({ id: p.id, days: add, undo: () => write(p.id, snap) }); }
    return { changed: done };
  }
  // ---- export, restore, move ----
  const exportJson = () => IO.exportJson(list(), now()), exportCsv = () => IO.exportCsv(list(), T(), (p) => calcOf(p));
  async function restore(text) {
    const r = IO.parseBackup(text); if (!r.pledges.length) return { error: 'empty', message: r.errors[0] || 'Nothing to restore in that file.', errors: r.errors };
    const plan = IO.restorePlan(list(), r.pledges), made = [], merged = [];
    for (const rec of plan.create) { const { id, ...data } = rec; const x = await store.create('pledges', { ...TP_CLEAN(data), ...{} }, id ? { id } : {}); made.push(x.id); }
    for (const m of plan.merge) { const snap = back(m.id, ['log']); await write(m.id, { log: m.log }); merged.push(snap); }
    await load(); return { created: made.length, merged: merged.length, same: plan.same, errors: r.errors, undo: async () => { for (const id of made) await store.softDelete({ kind: 'pledges', id }); await load(); } };
  }
  const TP_CLEAN = (d) => { const o = { ...d }; for (const k of ['owner', 'createdBy', 'createdAt', 'updatedBy', 'updatedAt', 'lastChangeId', 'deleted', 'v', 'legacyId']) delete o[k]; return o; };
  async function migrateOld(state) {
    const m = IO.migrate(state, [...(deps.people ? deps.people() : []), { uid: me(), name: deps.myName || '' }].filter((x) => x.name)), mineRecs = m.records.filter((r) => r.uid === me()), made = [];
    for (const r of mineRecs) { const x = await store.create('pledges', TP_CLEAN(r.data), { id: r.id }); made.push(x.id); if (r.deleted) await store.softDelete({ kind: 'pledges', id: x.id }); }
    await load(); return { moved: made.length, forOthers: m.records.length - mineRecs.length, unmatched: m.unmatched, skipped: m.skipped, undo: async () => { for (const id of made) await store.softDelete({ kind: 'pledges', id }); await load(); } };
  }
  async function photo(id, dataUrl) {
    const p = row(id); if (!p) return { error: 'missing' }; const r = await photos.save({ uid: me(), id, dataUrl }); if (!r.ok) return { error: 'photo', message: r.message, code: r.code };
    const snap = back(id, ['prize']); await write(id, { prize: { ...(p.prize || {}), image: r.image, imageRef: r.imageRef } }); return { undo: async () => { await write(id, snap); if (r.imageRef && r.imageRef !== (p.prize || {}).imageRef) await photos.remove(r.imageRef); } };
  }
  async function clearPhoto(id) { const p = row(id), snap = back(id, ['prize']); if (!p) return { error: 'missing' }; await write(id, { prize: { ...(p.prize || {}), image: '', imageRef: null } }); return { undo: () => write(id, snap) }; }
  const goalProposals = () => TP.fromGoals(ports.goals ? ports.goals() : {}, list());
  return { release, api: { settings, setSettings, setForfeit, runForfeit, reserve, release, lastChanceBlock, invite, agreed, setSupport, stopSupport, cheer, nudge, supporting, invites, answer, squad, stats: statsOf, recap, insightInput, todayInfo, nightTick, exportJson, exportCsv, restore, migrateOld, photo, clearPhoto, suggestSource: (t) => ai.suggestSource(t), rewrite: (t) => ai.rewrite(t), aiRecap: (f) => ai.recap(f), templates: TP.TEMPLATES, goalProposals, restsLeft: (id, d = T()) => restsLeft(row(id), d) } };
}
