// The Pledge engine, part 3: what a miss costs (forfeit as a real task), the prize in Budget, a last-chance block in Schedule, the supporter and the squad,
// stats and the weekly recap, export / restore / the move from the old document, AI help, prize photos and the settings. Every outside step goes through a port
// (ports.forfeit, ports.budget, ports.schedule, ports.send, storage, call) and has a plain fallback; nothing here knows another app's code.
import { calc, addDays, isDue, pend } from './core.js';
import * as SH from './share.js';
import * as ST from './stats.js';
import { restsLeft } from './remind.js';

export const FORFEIT_APPS = { chores: 'Chores', schedule: 'Schedule', todo: 'To-Do' };
export const DEFAULTS = { ai: false, photoStorage: false, health: false, remind: true, restPerMonth: 2, shareTitles: false, github: false, githubUser: '', strava: false };

export function createExtra(c) {
  const { deps, S, T, nowMin, now, ports, row, view, calcOf, write, back, emit, clone, load, list, mine, syncLinked, rest, proofs = null } = c;
  const store = deps.store, me = () => (deps.me ? deps.me() : store.me && store.me()), others = () => (deps.people ? deps.people() : []).filter((x) => x.uid !== me());
  let cfg = { ...DEFAULTS };
  // the AI client, the photo store, the templates and the backup code are loaded when first used, not when the door opens
  let adP = null; const ad = () => adP || (adP = import('./adapters.js').then((A) => ({ ai: A.createAiClient({ call: deps.call, enabled: () => cfg.ai }), photos: A.createPhotoStore({ storage: deps.storage, enabled: () => cfg.photoStorage }) })));
  const IOm = () => import('./portio.js'), TPm = () => import('./templates.js');
  async function settings() { const r = await store.get({ kind: 'settings', id: 'pledge' }).catch(() => null); cfg = { ...DEFAULTS, ...(r || {}) }; for (const k of ['id', 'owner', 'createdAt', 'createdBy', 'updatedAt', 'updatedBy', 'lastChangeId', 'deleted', 'v']) delete cfg[k]; return { ...cfg }; }
  async function setSettings(patch) { const old = { ...cfg }; cfg = { ...cfg, ...patch }; await store.create('settings', patch, { id: 'pledge' }); if ('shareTitles' in patch) await publishAll(); return { undo: async () => { cfg = old; await store.create('settings', Object.fromEntries(Object.keys(patch).map((k) => [k, old[k]])), { id: 'pledge' }); if ('shareTitles' in patch) await publishAll(); } }; }
  // ---- what partners may read: one redacted `pledgeShares` record per shared pledge (the pledge itself is owner-only) ----
  const pub = { last: new Map(), known: new Set(), cfg: null, err: null };
  const SHARE_ERR = 'Saved for you, but your partner can’t see the change yet. Check your connection and open Pledge again.';
  const cfgReady = () => pub.cfg || (pub.cfg = settings().catch(() => cfg));
  async function publish(id) {
    await cfgReady(); const p = row(id), want = !!(p && !p.deleted && (p.supporter || p.squad));
    if (proofs) await proofs.publish(id, want ? p : null);            // the referee's photo: its own record, only they read it (review M3)
    if (!want && !pub.known.has(id)) return;
    const rec = SH.shareRecord(want ? view(p) : null, T(), { titles: !!cfg.shareTitles }), key = JSON.stringify(rec); if (pub.last.get(id) === key) return;
    // proof: removed on every write. store.create merges a fixed id, so a record written by an older version would keep its photo, and the rules
    // refuse a shared record with a photo in it: without this every later write of it was refused (verifier, M3)
    try { await store.create('pledgeShares', { ...rec, proof: store.fv.del() }, { id }); pub.last.set(id, key); if (want) pub.known.add(id); else pub.known.delete(id); }
    catch { problem(SHARE_ERR); }   // tried again at the next change or load
  }
  // C-3: a refused Pledge write is never silent. The server's refusal comes after the write was accepted on the device (store onFailure), so the
  // screen registers one callback (onProblem) that shows it; with none registered it waits in shareProblem() for the next result.
  let onProb = null;
  function problem(msg) { if (onProb) { try { onProb(msg); return; } catch { /* the screen went away: keep it */ } } pub.err = msg; }
  const onProblem = (cb) => { onProb = typeof cb === 'function' ? cb : null; if (onProb && pub.err) { const e = pub.err; pub.err = null; problem(e); } };
  const shareProblem = () => { const e = pub.err; pub.err = null; return e; };
  const SAVE_ERR = 'That was not saved: the server refused it. Open Pledge again and retry.';
  if (store.onFailure) store.onFailure((w) => { if (w.code !== 'permission-denied' && w.code !== 'invalid-argument') return; if (w.kind === 'pledgeShares' || w.kind === 'pledgeProofShares') problem(SHARE_ERR); else if (w.kind === 'pledges' || w.kind === 'pledgeProofs') problem(SAVE_ERR); });
  async function publishAll() { await cfgReady(); const ids = new Set([...list().filter((p) => p.supporter || p.squad).map((p) => p.id), ...pub.known]); for (const id of ids) await publish(id); }
  // the partner's answers (written into the share record) come back into the pledge; this is also how a pledge that was shared before this record existed gets its record
  async function syncShares() {
    await cfgReady(); const rs = await store.query('pledgeShares', []).catch(() => []); pub.known = new Set(rs.filter((r) => r.active).map((r) => r.id));
    for (const r of rs) {
      const p = row(r.id); if (!p || !r.active) continue; let did = false;
      // only what the person the pledge names wrote counts; anything else is just cleared
      const named = (by) => !!p.supporter && by === p.supporter.uid;
      if (r.reply && named(r.replyBy) && p.supporter.state === 'invited') { await write(r.id, { supporter: r.reply === 'yes' ? SH.accept(p.supporter, now()) : undefined }); did = true; }
      if (r.claimReply && named(r.claimReplyBy) && p.claim && p.claim.state === 'awaiting' && p.supporter && p.supporter.role === 'referee' && p.supporter.state === 'agreed') { const st = r.claimReply === 'ok' ? SH.confirmStep(p, now()) : SH.rejectStep(p, now()); await write(r.id, { claim: st.claim, claimed: st.claimed || undefined }); if (r.claimReply === 'ok') { await release(r.id); emit('pledge.claimed', { pledgeId: r.id, date: T() }); } did = true; }
      if (did || r.reply || r.claimReply) { try { await store.create('pledgeShares', { reply: null, replyBy: null, claimReply: null, claimReplyBy: null, proof: store.fv.del() }, { id: r.id }); } catch { problem(SHARE_ERR); } pub.last.delete(r.id); }
    }
    await publishAll();
  }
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
  // hide this one pledge's name (and prize name) from partners, whatever the all-pledges switch says
  async function setHidden(id, on) { const p = row(id); if (!p) return { error: 'missing' }; const snap = back(id, ['hideTitle']); const r = await write(id, { hideTitle: !!on }); return r.error ? r : { undo: () => write(id, snap) }; }
  async function stopSupport(id) { const p = row(id), snap = back(id, ['supporter']); if (p && p.supporter) await send(p.supporter.uid, { type: 'pledge.invite.cancel', pledgeId: id }); await write(id, { supporter: undefined }); return { undo: () => write(id, snap) }; }
  async function cheer(id, owner, text = SH.CHEERS[0]) { if (!SH.CHEERS.includes(text)) return { error: 'text' }; await send(owner, { type: 'pledge.cheer', pledgeId: id, text }); return { ok: true }; }
  async function nudge(id) { const p = row(id); if (!p || !p.supporter) return { error: 'nothing' }; await send(p.supporter.uid, { type: 'pledge.nudge', pledgeId: id, misses: 2 }); return { ok: true }; }
  // pledges where the person is the supporter: only the redacted record the owner chose to share
  const theirs = async (uid) => (await store.query('pledgeShares', [], { owner: uid, source: 'server' }).catch(() => store.query('pledgeShares', [], { owner: uid })).catch(() => [])).filter((r) => r.active && r.supporter && r.supporter.uid === me());
  const signed = (answer, by) => (by === me() ? answer || null : null);   // an answer counts only when I wrote it
  async function supporting() { const out = []; for (const m of others()) for (const r of await theirs(m.uid)) if (r.supporter.state === 'agreed' || (signed(r.reply, r.replyBy) === 'yes')) out.push({ owner: m, view: { id: r.id, title: r.title, status: r.status, streak: r.streak, daysLeft: r.daysLeft, missed: r.missed, allowed: r.allowed, prize: r.prize, tickedToday: r.day === T() && !!r.tickedToday, dueToday: !!r.dueToday, claim: r.claim, level: r.supporter.role, cheers: r.supporter.cheer !== false, reply: signed(r.claimReply, r.claimReplyBy), since: r.supporter.since || null, day: r.day, proof: r.photo === true && r.supporter.role === 'referee' && proofs ? await proofs.theirs(m.uid, r.id) : null } }); return out; }   // the photo: only the referee reads it, from its own record (review M3)
  // invitations to me (someone asked me to cheer them on or give the OK) and my answer; either side can stop at any time
  async function invites() { const out = []; for (const m of others()) for (const r of await theirs(m.uid)) if (r.supporter.state !== 'agreed' && !signed(r.reply, r.replyBy)) out.push({ id: r.id, owner: m, role: r.supporter.role, title: r.title }); return out; }
  async function answer(id, owner, yes) {
    const r = (await store.get({ kind: 'pledgeShares', id, owner }).catch(() => null)); if (!r || !r.active || !r.supporter || r.supporter.uid !== me()) return { error: 'nothing' };
    await store.update({ kind: 'pledgeShares', id, owner }, { reply: yes ? 'yes' : 'no', replyBy: me() }); return { undo: () => store.update({ kind: 'pledgeShares', id, owner }, { reply: null, replyBy: null }) };
  }
  async function squad() { const members = [{ uid: me(), name: 'You' }, ...others()]; await cfgReady(); const by = { [me()]: list().map((p) => SH.shareRecord(view(p), T(), { titles: !!cfg.shareTitles })) }; for (const m of others()) by[m.uid] = (await store.query('pledgeShares', [], { owner: m.uid, source: 'server' }).catch(() => store.query('pledgeShares', [], { owner: m.uid })).catch(() => [])); return SH.squadRow(members, by, T()); }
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
  const exportJson = async () => (await IOm()).exportJson(list(), now()), exportCsv = async () => (await IOm()).exportCsv(list(), T(), (p) => calcOf(p));
  async function restore(text) {
    const IO = await IOm(), r = IO.parseBackup(text); if (!r.pledges.length) return { error: 'empty', message: r.errors[0] || 'Nothing to restore in that file.', errors: r.errors };
    const plan = IO.restorePlan(list(), r.pledges), made = [], merged = [];
    for (const rec of plan.create) { const { id, ...data } = rec; const x = await store.create('pledges', { ...TP_CLEAN(data), ...{} }, id ? { id } : {}); made.push(x.id); }
    for (const m of plan.merge) { const snap = back(m.id, ['log']); await write(m.id, { log: m.log }); merged.push(snap); }
    await load(); return { created: made.length, merged: merged.length, same: plan.same, errors: r.errors, undo: async () => { for (const id of made) await store.softDelete({ kind: 'pledges', id }); await load(); } };
  }
  const TP_CLEAN = (d) => { const o = { ...d }; for (const k of ['owner', 'createdBy', 'createdAt', 'updatedBy', 'updatedAt', 'lastChangeId', 'deleted', 'v', 'legacyId', 'proofs']) delete o[k]; return o; };   // proofs: never in a pledge again (review M4)
  async function migrateOld(state) {
    const IO = await IOm(), m = IO.migrate(state, [...(deps.people ? deps.people() : []), { uid: me(), name: deps.myName || '' }].filter((x) => x.name)), mineRecs = m.records.filter((r) => r.uid === me()), made = [];
    for (const r of mineRecs) { const x = await store.create('pledges', TP_CLEAN(r.data), { id: r.id }); made.push(x.id); if (r.deleted) await store.softDelete({ kind: 'pledges', id: x.id }); }
    await load(); return { moved: made.length, forOthers: m.records.length - mineRecs.length, unmatched: m.unmatched, skipped: m.skipped, undo: async () => { for (const id of made) await store.softDelete({ kind: 'pledges', id }); await load(); } };
  }
  async function photo(id, dataUrl) {
    const p = row(id); if (!p) return { error: 'missing' }; const r = await (await ad()).photos.save({ uid: me(), id, dataUrl }); if (!r.ok) return { error: 'photo', message: r.message, code: r.code };
    const snap = back(id, ['prize']); await write(id, { prize: { ...(p.prize || {}), image: r.image, imageRef: r.imageRef } }); return { undo: async () => { await write(id, snap); if (r.imageRef && r.imageRef !== (p.prize || {}).imageRef) await (await ad()).photos.remove(r.imageRef); } };
  }
  async function clearPhoto(id) { const p = row(id), snap = back(id, ['prize']); if (!p) return { error: 'missing' }; await write(id, { prize: { ...(p.prize || {}), image: '', imageRef: null } }); return { undo: () => write(id, snap) }; }
  // the chores a pledge can follow (the household's list, as the reader sees it)
  const chores = async () => (await store.query('chores', []).catch(() => [])).filter((c) => !c.deleted && c.active !== false && c.name).map((c) => ({ id: c.id, name: c.name }));
  // "Remind me at 8 pm" on the recap: one real reminder through the Notifications engine, with Undo
  const RECAP_AT = 20 * 60, canRemind = () => !!(ports.notify && ports.notify.submit) && nowMin() < RECAP_AT;
  async function remindRecap(at = RECAP_AT) {
    if (!ports.notify || !ports.notify.submit) return { error: 'unavailable', message: 'Reminders are not available here.' }; if (nowMin() >= at) return { error: 'late', message: 'That time has passed today.' };
    const t = T(), ref = { id: 'recap:' + t, date: t }, n = { app: 'pledge', kind: 'recap', priority: 'nudge', title: 'Your week', body: 'Take a minute to see how your pledges are going.', at, deadline: 23 * 60, key: 'pledge-recap:' + t, ref, link: '#pledge' };
    try { await ports.notify.submit(n); } catch { return { error: 'failed', message: 'Could not set the reminder. Try again.' }; }
    return { at, ref, undo: async () => { if (ports.notify.resolve) await ports.notify.resolve('pledge', ref); } };
  }
  const goalProposals = async () => (await TPm()).fromGoals(ports.goals ? ports.goals() : {}, list());
  // ---- money stakes: the server holds the card and does any charge; the app only asks. Off unless the server says it is ready. ----
  const ask = async (name, data) => { if (!deps.call) return { error: 'server', ready: false, message: 'Not available yet.' }; try { return await deps.call(name, data); } catch (e) { return { error: (e && e.code) || 'server', ready: false, message: (e && e.message) || 'Not available yet.' }; } };
  const stake = { status: (pledgeId) => ask('stakeStatus', { pledgeId }), arm: (pledgeId, amount) => ask('stakeArm', { pledgeId, amount }), cancel: (pledgeId) => ask('stakeCancel', { pledgeId }) };
  const strava = { connect: () => ask('stravaConnect', {}), exchange: (code, state) => ask('stravaExchange', { code, state }) };
  return { release, api: { stake, strava, publish, publishAll, syncShares, shareProblem, onProblem, settings, setSettings, setForfeit, runForfeit, reserve, release, lastChanceBlock, invite, agreed, setSupport, setHidden, stopSupport, cheer, nudge, supporting, invites, answer, squad, stats: statsOf, recap, insightInput, todayInfo, nightTick, exportJson, exportCsv, restore, migrateOld, photo, clearPhoto, suggestSource: async (t) => (await ad()).ai.suggestSource(t), rewrite: async (t) => (await ad()).ai.rewrite(t), aiRecap: async (f) => (await ad()).ai.recap(f), goalProposals, chores, remindRecap, canRemind, restsLeft: (id, d = T()) => restsLeft(row(id), d) } };
}
