// The rest of the Pledge engine: linked pledges ticking themselves, rest days, pauses, reminders and offers (pledge-ten #1 to #3, #16, #24).
import { calc, dueToday, isDue, addDays, between as daysBetween } from './core.js';
import * as R from './remind.js';
import * as ST from './stats.js';
import { createExtra } from './engine-extra.js';

export function createMore(c) {
  const { deps, S, T, nowMin, now, ports, row, view, calcOf, write, set, back, emit, load, list, loadFacts, needsOf, earliest, evaluate } = c;
  const mine = () => list();
  // ---- linked pledges: read the other apps once, tick or untick the days (the live `syncLinked`); proofMode 'manual' turns a pledge's own ticking off (R-17) ----
  let syncing = null;
  async function syncLinked({ dry = false } = {}) {
    if (syncing && !dry) return syncing; const run = (async () => {
      const ps = mine().filter((p) => p.kind === 'linked' && !p.claimed && p.auto !== 'manual' && p.src), out = []; if (!ps.length) return { changed: out };
      const external = async (needs, from) => (await import('./external.js')).externalFacts(needs, (await deps.store.get({ kind: 'settings', id: 'pledge' }).catch(() => null)) || {}, { call: deps.call, fetchFn: deps.fetchFn, from });
      const facts = await loadFacts({ store: deps.store, ports: { external, ...ports, me: deps.me && deps.me() }, today: T() }, needsOf(ps), earliest(ps)), goal = ports.weightGoal ? ports.weightGoal() : null;
      for (const p of ps) {
        const r = evaluate(p.src, facts, { start: p.start, today: T(), goal, dietGoal: ports.dietGoal }), log = {}; [...r.dates].sort().forEach((d) => { log[d] = 1; });
        const meta = r.meta || null, same = JSON.stringify(log) === JSON.stringify(p.log || {}) && JSON.stringify(meta) === JSON.stringify(p.meta || null); if (same) continue;
        const added = Object.keys(log).filter((d) => !(p.log || {})[d]), removed = Object.keys(p.log || {}).filter((d) => !log[d]), snap = back(p.id, ['log', 'meta', 'at']);
        out.push({ id: p.id, added, removed, undo: () => write(p.id, snap) }); if (dry) continue;
        const at = { ...(p.at || {}) }; for (const d of added) if (d === T()) at[d] = nowMin(); for (const d of removed) delete at[d];
        await write(p.id, { log, meta, at }); for (const d of added) emit('pledge.dayMarked', { pledgeId: p.id, date: d });
        if (added.length && calc(view(row(p.id)), T()).status === 'earned' && calc(view(p), T()).status !== 'earned') emit('pledge.completed', { pledgeId: p.id, date: added[added.length - 1] });
      }
      return { changed: out };
    })();
    if (!dry) { syncing = run.finally(() => { syncing = null; }); return syncing; } return run;
  }
  // ---- rest days and pauses (nothing is missed on them; the streak runs through) ----
  async function rest(id, date) {
    const p = row(id); if (!p) return { error: 'missing' }; const d = date || addDays(T(), -1); if (!R.canRest(view(p), d)) return { error: 'no-rest', message: R.restsLeft(p, d) ? 'That day cannot be a rest day.' : 'No rest days left this month.' };
    const snap = back(id, ['rest']), r = await write(id, { ['rest.' + d]: 1 }); if (!r.error) emit('pledge.restDay', { pledgeId: id, date: d }); return r.error ? r : { date: d, left: R.restsLeft(row(id), d), calc: calcOf(row(id)), undo: () => write(id, snap) };
  }
  async function unrest(id, date) { const snap = back(id, ['rest']), r = await write(id, { ['rest.' + date]: undefined }); return r.error ? r : { undo: () => write(id, snap) }; }
  async function pause(id, from, to, reason = '') {
    const p = row(id); if (!p) return { error: 'missing' }; if (!from || !to || to < from) return { error: 'invalid', message: 'The end must be after the start.' };
    const snap = back(id, ['pauses']), r = await write(id, { pauses: [...(p.pauses || []), { from, to, reason: String(reason).slice(0, 40) }] }); return r.error ? r : { end: calcOf(row(id)).end, undo: () => write(id, snap) };
  }
  async function unpause(id, i) { const p = row(id), snap = back(id, ['pauses']), l = (p.pauses || []).slice(); l.splice(i, 1); const r = await write(id, { pauses: l }); return r.error ? r : { undo: () => write(id, snap) }; }
  // the pause for every active pledge at once (illness, a holiday): one tap, one Undo
  async function pauseAll(from, to, reason) { const done = []; for (const p of mine().filter((x) => !x.claimed && calcOf(x).status === 'active')) { const r = await pause(p.id, from, to, reason); if (r.undo) done.push(r.undo); } return { count: done.length, undo: async () => { for (const u of done.reverse()) await u(); } }; }
  // ---- reminders ----
  async function setRemind(id, patch) { const p = row(id); if (!p) return { error: 'missing' }; const snap = back(id, ['remind']), r = await write(id, { remind: { ...(p.remind || {}), ...patch } }); return r.error ? r : { undo: () => write(id, snap) }; }
  const notices = (min = nowMin()) => R.notices(mine().map(view), T(), min);
  async function submit(notify) { const t = T(); let n = 0; for (const x of notices()) { await notify.submit(x); n++; } return n; }
  const isDone = (idOrNotice) => { const id = typeof idOrNotice === 'string' ? idOrNotice : idOrNotice && idOrNotice.ref && idOrNotice.ref.id; return R.isDone(view(row(id)), T()); };
  // what the app offers right now (each one tap): rest after a miss, a last chance, a nudge for the supporter, a pledge from a goal
  function offers() {
    const t = T(), ps = mine().map((p) => ({ raw: p, p: view(p) })), out = { rest: [], last: [], nudge: [], restSmart: [] };
    for (const { raw, p } of ps) {
      const o = R.restOffer(p, t); if (o) out.rest.push({ id: p.id, title: p.title, ...o });
      const l = R.lastChance(p, t); if (l) out.last.push({ id: p.id, title: p.title, ...l });
      if (R.needsNudge(p, t)) out.nudge.push({ id: p.id, title: p.title, to: p.supporter.uid, misses: R.RULES.nudgeAfter });
    }
    return out;
  }
  // a smart rest day: Schedule says the person travels, or Training says recovery, on a day a pledge is due
  async function smartRest(date = T()) {
    const out = [], why = (ports.schedule && ports.schedule.travelOn && (await ports.schedule.travelOn(date).catch(() => false)) && 'You are travelling.') || (ports.training && ports.training.recoveryOn && (await ports.training.recoveryOn(date).catch(() => false)) && 'Training says rest today.');
    if (!why) return out;
    for (const p of mine().map(view)) if (p.kind === 'own' && !p.quit && p.mode === 'days' && !p.claimed && R.canRest(p, date) && date >= p.start) out.push({ id: p.id, title: p.title, date, why });
    return out;
  }
  // a pledge that has just been lost: the event goes out once, with the day it was lost (the first day the misses passed the allowance); a pledge that comes back (a rest day, start over) can fail again
  async function checkFailed() {
    for (const p of mine()) {
      const st = calcOf(p).status;
      if (st === 'failed' && !p.failedAt) { const v = view(p); let lo = 0, hi = daysBetween(p.start, T()); while (lo < hi) { const mid = (lo + hi) >> 1; if (calc(v, addDays(p.start, mid)).status === 'failed') hi = mid; else lo = mid + 1; } const d = addDays(p.start, lo); const lost = d > p.start ? addDays(d, -1) : d; await write(p.id, { failedAt: lost }); emit('pledge.failed', { pledgeId: p.id, date: lost }); }
      else if (st !== 'failed' && p.failedAt) await write(p.id, { failedAt: undefined });
    }
  }
  const base = { checkFailed, syncLinked, rest, unrest, pause, unpause, pauseAll, setRemind, notices, submitReminders: submit, isDone, offers, smartRest };
  const x = createExtra({ ...c, syncLinked, mine, rest });
  return { syncLinked, release: x.release, api: { ...base, ...x.api } };
}
