// What Training's first screen is built from: today's state (the day, the plan, the check-in, each exercise with last time and progression, the warm-up, the live session,
// the running rest), read through an engine-shaped reader. The full model (model.js) passes the engine; the peek passes the read engine (engines/training/read.js), so both build
// the same state. `withExtras: async (S) => {}` adds the streak, the goals and the devices (model-extras.js: the Wide and Tall bodies and the sheets use those; S, M and L do not); `light` leaves out each exercise's best (the sheets use it).
import { assignedFor, asPlanEntries } from './circle-core.js';
import { addDays, weekday } from '../../engines/time/civil.js';
import { dayName, readinessFor } from '../../engines/training/checkin-core.js';
import { startState } from '../../engines/training/session-core.js';
import { isWarmup } from '../../engines/training/sets-core.js';
import { remainingSec } from '../../engines/training/rest-core.js';

export const EFFORT = { Easy: 3, Good: 6, Hard: 9 };
export const effortName = (v) => (v == null || v === '' ? '' : v <= 4 ? 'Easy' : v <= 7 ? 'Good' : 'Hard');
export const n2 = (v) => String(Math.round(v * 100) / 100);
const LB = 2.20462;
const WARM_DEFAULT = ['5 minutes easy on the bike', 'Arm circles and band pull-aparts', 'Two easy sets of the first lift', 'Walk the room and breathe'];
export const kvKey = (d) => 'training.day.' + d;          // the day's skipped and extra exercises, on the device
export const fmt0 = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
export const hhmm = (iso) => { const d = new Date(iso); return String(d.getUTCHours()).padStart(2, '0') + ':' + String(d.getUTCMinutes()).padStart(2, '0'); };

// X: {engine, deps, kv, today, now, profile, units}
export function trainingReaders({ engine, deps, kv, today, now, profile, units, light = false }) {
  const titleOf = (sched, rest) => (rest ? 'Rest day' : sched && sched.main ? sched.main : 'Workout');
  async function readState({ withExtras = null } = {}) {
    let S = null;
    const date = today(), dn = await engine.dayFor(date), plan = await engine.plan(date);
    const meta = (await kv.get(kvKey(date))) || { skipped: [], extra: [] };
    Object.assign(units, await engine.units.all());
    const rem = await engine.removals.load(), warmDone = await engine.warmups.done(date);
    meta.removed = [...new Set([...(rem.perm[dn] || []), ...((rem.once[date] || []).filter((x) => x.day === dn).map((x) => x.id))])];
    const rest = dn === '__rest', resolved = plan && plan.resolved;
    const sched = resolved && resolved.weekSchedule && resolved.weekSchedule[rest ? dayName(date) : dn];
    const ck0 = await engine.checkin(date), mode = !rest && ck0 && ck0.period && engine.period.enabled(profile) ? 'period' : 'regular';
    const set = resolved ? engine.period.workoutSet(mode, profile, resolved.workouts) : {};
    const dayList = !rest && resolved ? (set[dn] || []) : [];
    const asg = !rest && deps.store ? await assignedFor(deps.store, date) : null, useAsg = !!asg && !meta.noAssigned;
    const planned = useAsg ? asPlanEntries(asg, date) : await engine.order.apply(mode, dn, dayList);
    const planDay = dayName(date), swapped = dn !== planDay ? dn : null;
    const ck = await engine.checkin(date), rd = readinessFor(ck);
    const rec = rest ? null : await engine.workout(date, mode, dn);
    const lifts = await engine.lifts();
    const saved2 = !rest && engine.custom ? await engine.custom(dn) : [], forGood = new Set(saved2.map((p) => p.id));
    const list = planned.concat(saved2.filter((p) => !planned.some((q) => q.id === p.id)), meta.extra || []);
    for (const e of (rec && rec.exercises) || []) if (!list.some((p) => p.id === e.id)) list.push({ id: e.id, name: e.name, sets: e.sets.length, repMin: 10, repMax: 12, rest: 90, custom: true });
    const ex = [];
    ex.push(...await Promise.all(list.map((p) => buildEx(p, date, rec, rd.score, meta, lifts))));   // one read each, side by side (REPORT 4.6: the engine should batch lastTime)
    if (!rec) { const pairs = (await kv.get('training.pairs')) || {}; let sid = 0; for (const [a, b] of Object.entries(pairs)) { const x = ex.find((q) => q.name === a), y = ex.find((q) => q.name === b); if (x && y && x.supersetId == null && y.supersetId == null) { x.supersetId = y.supersetId = 100 + ++sid; } } }
    const cardio = (await engine.cardio.list({ days: 1 })).filter((c) => c.date === date);
    const live = await engine.live.read(), lst = startState(live, { profileId: deps.profileId || 'me', date, day: dn, now: now() });
    const saved = !!(rec && rec.sessions && rec.sessions.length);
    const warmItems = (resolved && plan.engine.warmupFor(date, dn, 1) && plan.engine.warmupFor(date, dn, 1).items) || WARM_DEFAULT;
    S = { mode, periodNote: mode === 'period' ? engine.period.cardioNote(profile, dn) : '', date, day: dn, planDay, swappedFrom: swapped, restDay: rest, planName: useAsg ? asg.name : titleOf(sched, rest), assigned: asg ? { by: asg.by, name: asg.name, on: useAsg } : null, sched, ex, cur: 0, checkin: ck, readiness: rd, saved, savedAt: saved ? hhmm(rec.sessions[rec.sessions.length - 1].endedAt) : '',
      startedAt: saved ? Date.parse(rec.sessions[rec.sessions.length - 1].startedAt) : (live && live.date === date ? live.startedAt : null), live: lst.state, rest: { on: false }, cardio, guided: !!(live && live.floor && live.date === date && !saved),
      warm: warmItems.map((t) => [t, warmDone.has(String(t))]), meta, dur: saved ? rec.sessionDurationSec : 0, persisted: !!rec };
    for (const e of S.ex) if (forGood.has(e.id)) e.perm = true;
    S.cur = Math.max(0, S.ex.findIndex((e) => !e.removed && !e.skip && e.sets.some((s) => !s.d)));
    if (withExtras) await withExtras(S);
    const rs = await engine.rests.restore(now()), key = Object.keys(rs)[0];
    if (key && !saved) { const i = S.ex.findIndex((e) => e.id === key); if (i >= 0) S.rest = { on: true, ...rs[key], ex: i, set: Math.max(0, S.ex[i].sets.filter((s) => s.d).length - 1) }; }
    return S;
  }
  async function buildEx(p, date, rec, score, meta, lifts) {
    const unit = units[p.id] || 'kg', last = await engine.lastTime(p, date);
    const lastSets = last ? last.sets.filter((s) => !isWarmup(s) && s.weight != null).map((s) => [s.weight, s.reps || 0, s.effort]) : [];
    const prog = await engine.progression({ id: p.id, name: p.name }, date, { sets: p.sets, repMin: p.repMin, repMax: p.repMax, readiness: score }, undefined);
    const n = prog.action === 'deload' ? prog.sets.length : p.sets, saved = (rec && rec.exercises.find((e) => e.id === p.id)) || null;
    const sets = Array.from({ length: Math.max(n, saved ? saved.sets.length : 0) }, (_, i) => {
      const sv = saved && saved.sets[i];
      if (sv) return { w: sv.weight || 0, r: sv.reps || 0, e: effortName(sv.effort), d: true, pr: false, type: sv.type || 'working', rpe: sv.rpe || null };
      return { w: prog.weight != null ? prog.weight : (lastSets[i] || lastSets[0] || [0])[0], r: 0, e: '', d: false, pr: false, type: 'working', rpe: null };
    });
    const hist = light ? null : (await engine.records(p.name)).heaviest;          // the best is drawn by the sheets only
    return { id: p.id, name: p.name, rr: [p.repMin, p.repMax], rest: p.rest || 90, unit, sets, last: lastSets, best: hist ? [hist.weight, hist.reps] : [0, 0], sess: [0, 0],
      ...(p.repUnit === 'sec' ? { repUnit: 'sec' } : {}), ...(p.muscleGroup ? { muscleGroup: p.muscleGroup } : {}), ...(p.movementType ? { movementType: p.movementType } : {}), ...(p.equip || p.target ? { equip: p.equip || p.target } : {}), skip: (meta.skipped || []).includes(p.id), removed: (meta.removed || []).includes(p.id), custom: !!p.custom, supersetId: saved && saved.supersetId != null ? saved.supersetId : null,
      prog: { action: prog.action, reason: prog.reason, reps: prog.reps, weight: prog.weight } };
  }
  return { readState, buildEx };
}

// the model's questions over its state S, which are pure (no reads, no writes): the live exercises, the current one, the next set, the sets done, volume, bests, the rest left, readiness.
// The full model (model.js) and the peek (peek.js) both use these; get() gives the current state.
export function viewOf(get, { now }) {
  const st = () => get();
  const live = () => st().ex.filter((e) => !e.removed);
  const curEx = () => { const L = live(); return L.length ? (st().ex[st().cur] && !st().ex[st().cur].removed ? st().ex[st().cur] : L[0]) : null; };
  const nextSet = (e) => e.sets.find((s) => !s.d) || null;
  const setsDone = () => { let n = 0, t = 0; live().forEach((e) => { if (e.skip) return; e.sets.forEach((s) => { t++; if (s.d) n++; }); }); return [n, t]; };
  const anyDone = () => setsDone()[0] > 0;
  const vol = () => { let v = 0; live().forEach((e) => e.sets.forEach((s) => { if (s.d && !isWarmup(s)) v += s.w * s.r * (e.unit === 'lb' ? 1 / LB : 1); })); return Math.round(v); };
  const prs = () => { const o = []; live().forEach((e) => e.sets.forEach((s) => { if (s.d && s.pr) o.push([e, s]); })); return o; };
  const restLeft = () => (st().rest.on ? remainingSec(st().rest, now()) : 0);
  const readiness = () => {
    const c = st().checkin; if (!c) return null; const r = st().readiness || readinessFor(c);
    const R = [['moon', 'Sleep ' + n2(c.sleep) + ' h', c.sleep >= 7 ? 'Good' : 'Short'], ['zap', 'Energy ' + c.energy + ' of 10', c.energy >= 6 ? 'Good' : 'Low'], ['activity', 'Soreness ' + c.knee + ' of 10', c.knee <= 3 ? 'Comfortable' : 'Go easy'], ['flame', 'Hunger ' + c.hunger + ' of 10', c.hunger <= 8 ? 'Normal' : 'High']];
    const tone = r.score >= 80 ? 't-ready' : r.score >= 60 ? 't-moderate' : 't-recovery', lab = r.label === 'Recovery focus' ? 'Recovery' : r.label;
    return { sc: r.score, lab, tone, R, adv: r.copy };
  };
  const lastTxt = (e) => { if (!e.last.length) return 'New today'; const w = e.last[0][0], same = e.last.every((l) => l[0] === w); return 'Last ' + (same ? n2(w) + ' × ' + e.last.map((l) => l[1]).join(', ') : e.last.map((l) => n2(l[0]) + '×' + l[1]).join(', ')); };
  return { live, curEx, nextSet, setsDone, anyDone, vol, prs, restLeft, readiness, lastTxt };
}
