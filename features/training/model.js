// Training model: today's workout as the widget and its sheets see it, built from engines/training (plan, history, progression,
// readiness, streak) and written back through it (sets, finish, check-in, swap, cardio). No DOM. All actions are async and return
// {msg, icon?} for the toast, or null when nothing needs saying. The state is plain data, so Undo is a snapshot put back and re-saved.
import { e1rm as est1rm } from '../../engines/training/sets.js';
import { assignedFor, asPlanEntries, circleViews, commentsFor } from './circle.js';
import { quickChoose, parseVoice, PROVIDERS, providerState } from './extras.js';
import { createProgressPhotos } from './photos.js';
import { loadLibrary, PRESETS } from './library.js';
import { buildProgramme, draftFromPlan, validate, dietProgramme } from './programme.js';
import { addDays, weekday, daysBetween } from '../../engines/time/civil.js';
import { dayName, readinessFor, supersetBlocks, suggestedRestFor, startRest, remainingSec, addRest, fmtSec, nextTimeTip, buildCardioEntry, estimateCardioKcal, estimateCardioSteps, startState, isWarmup } from '../../engines/training/index.js';

export const EFFORT = { Easy: 3, Good: 6, Hard: 9 };
export const effortName = (v) => (v == null || v === '' ? '' : v <= 4 ? 'Easy' : v <= 7 ? 'Good' : 'Hard');
export const SET_TYPE_NAMES = { warmup: 'Warm-up', working: 'Working', drop: 'Drop set', failure: 'To failure' };
const LB = 2.20462;
export const n2 = (v) => String(Math.round(v * 100) / 100);
export const toUnit = (w, from, to) => (from === to || !w ? w : to === 'lb' ? Math.round(w * LB * 2) / 2 : Math.round(w / LB / 2.5) * 2.5);
const clone = (o) => JSON.parse(JSON.stringify(o));
const WARM_DEFAULT = ['5 minutes easy on the bike', 'Arm circles and band pull-aparts', 'Two easy sets of the first lift', 'Walk the room and breathe'];

// deps: {engine, today, now, kv, profile:{waterTarget, weekSchedule?, program:{startDate}, targets:{steps}}, diet?: async () => {kcal:[a,b], protein:[a,b]}|null,
//        partnerStreak?: async () => {name, days}|null, units?: {[exerciseId]: 'kg'|'lb'}}
export function createModel(deps) {
  const { engine, today, now = Date.now, kv, profile } = deps;
  const units = deps.units || {};
  let S = null, queue = Promise.resolve(), undoSnap = null, gdraft = null;
  const listeners = new Set();
  const day = () => S && S.date;
  const kvKey = (d) => 'training.day.' + d;

  // ---------- loading ----------
  async function load() {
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
    const list = planned.concat(meta.extra || []);
    for (const e of (rec && rec.exercises) || []) if (!list.some((p) => p.id === e.id)) list.push({ id: e.id, name: e.name, sets: e.sets.length, repMin: 10, repMax: 12, rest: 90, custom: true });
    const ex = [];
    ex.push(...await Promise.all(list.map((p) => buildEx(p, date, rec, rd.score, meta, lifts))));   // one read each, side by side (REPORT 4.6: the engine should batch lastTime)
    if (!rec) { const pairs = (await kv.get('training.pairs')) || {}; let sid = 0; for (const [a, b] of Object.entries(pairs)) { const x = ex.find((q) => q.name === a), y = ex.find((q) => q.name === b); if (x && y && x.supersetId == null && y.supersetId == null) { x.supersetId = y.supersetId = 100 + ++sid; } } }
    const cardio = (await engine.cardio.list({ days: 1 })).filter((c) => c.date === date);
    const live = await engine.live.read(), lst = startState(live, { profileId: deps.profileId || 'me', date, day: dn, now: now() });
    const saved = !!(rec && rec.sessions && rec.sessions.length);
    const warmItems = (resolved && plan.engine.warmupFor(date, dn, 1) && plan.engine.warmupFor(date, dn, 1).items) || WARM_DEFAULT;
    S = { mode, periodNote: mode === 'period' ? engine.period.cardioNote(profile, dn) : '', date, day: dn, planDay, swappedFrom: swapped, restDay: rest, planName: useAsg ? asg.name : titleOf(sched, rest), assigned: asg ? { by: asg.by, name: asg.name, on: useAsg } : null, sched, ex, cur: 0, checkin: ck, readiness: rd, saved, savedAt: saved ? hhmm(rec.sessions[rec.sessions.length - 1].endedAt) : '',
      startedAt: saved ? Date.parse(rec.sessions[rec.sessions.length - 1].startedAt) : (live && live.date === date ? live.startedAt : null), live: lst.state, rest: { on: false }, cardio,
      warm: warmItems.map((t) => [t, warmDone.has(String(t))]), meta, dur: saved ? rec.sessionDurationSec : 0, persisted: !!rec };
    S.cur = Math.max(0, S.ex.findIndex((e) => !e.removed && !e.skip && e.sets.some((s) => !s.d)));
    await readExtras(); S.devices = deps.health ? await deps.health.workouts(date).catch(() => []) : [];
    const rs = await engine.rests.restore(now()), key = Object.keys(rs)[0];
    if (key && !saved) { const i = S.ex.findIndex((e) => e.id === key); if (i >= 0) S.rest = { on: true, ...rs[key], ex: i, set: Math.max(0, S.ex[i].sets.filter((s) => s.d).length - 1) }; }
    return S;
  }
  const fmt0 = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
const hhmm = (iso) => { const d = new Date(iso); return String(d.getUTCHours()).padStart(2, '0') + ':' + String(d.getUTCMinutes()).padStart(2, '0'); };
  const titleOf = (sched, rest) => (rest ? 'Rest day' : sched && sched.main ? sched.main : 'Workout');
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
    const hist = (await engine.records(p.name)).heaviest;
    return { id: p.id, name: p.name, rr: [p.repMin, p.repMax], rest: p.rest || 90, unit, sets, last: lastSets, best: hist ? [hist.weight, hist.reps] : [0, 0], sess: [0, 0],
      skip: (meta.skipped || []).includes(p.id), removed: (meta.removed || []).includes(p.id), custom: !!p.custom, supersetId: saved && saved.supersetId != null ? saved.supersetId : null,
      prog: { action: prog.action, reason: prog.reason, reps: prog.reps, weight: prog.weight } };
  }
  async function readExtras() {
    const date = S.date, st = await engine.streak(profile, { today: date }).catch(() => 0), pa = deps.partnerStreak ? await deps.partnerStreak().catch(() => null) : null;
    S.comments = deps.store ? await commentsFor(deps.store, date).catch(() => []) : [];
    S.streak = [st, pa ? pa.days : null]; S.partner = pa ? pa.name : '';
    const people = deps.sharing ? await deps.sharing.people().catch(() => []) : [], views = people.length ? await circleViews({ engine, people: people.filter((x) => x.role !== 'coach'), today: date }) : [];
    S.streaks = views.filter((v) => v.state === 'ok').map((v) => ({ name: v.name, days: v.streak, role: v.role })); if (!S.streaks.length && pa) S.streaks = [{ name: pa.name, days: pa.days, role: 'partner' }];
    if (S.streaks.length) { S.streak[1] = S.streaks[0].days; S.partner = S.streaks[0].name; }
    const wk = addDays(date, -((weekday(date) + 6) % 7)), lifts = await engine.lifts({ days: 8 }), cardio = await engine.cardio.list({ days: 8 });
    const lifted = new Set(lifts.filter((w) => w.date >= wk && (w.exercises || []).some((e) => e.sets.length)).map((w) => w.date));
    const plan = await engine.plan(date), ws = plan ? plan.resolved.weekSchedule : profile.weekSchedule || {};
    const trainDays = Object.values(ws).filter((x) => x.status === 'Train').length || 4;
    const diet = deps.diet ? await deps.diet().catch(() => null) : null, inp = await engine.targetInputs();
    const defs = [...(diet ? [{ label: 'Calories', val: fmt0(diet.kcal[1]) + ' kcal' }, { label: 'Protein', val: diet.protein[1] + ' g' }] : []),
      { label: 'Steps', val: fmt0((profile.targets && profile.targets.steps) || 9000) }, { label: 'Lifting', val: trainDays + '/wk' }, { label: 'Cardio', val: '2/wk' }];
    const rows = await engine.targets.rows({ defs, log: S.checkin || inp.log, totals: diet ? { calories: diet.kcal[0], protein: diet.protein[0] } : {}, lifts: inp.lifts, cardioDays: inp.cardioDays, fixedPlan: false, phaseN: null });
    const names = { Lifting: 'Lifts' }, units = { Lifting: 'this week', Cardio: 'this week', Calories: 'kcal', Protein: 'g', Steps: '' };
    const g = rows.filter((r) => r.kind === 'bar').map((r) => [names[r.label] || r.label, units[r.label] || '', +r.current, r.targetNum, r.label, r.edited]);
    S.rings = engine.targets.rings(rows);
    S.goals = g;
  }

  // ---------- programme start date (TRN-030/221) ----------
  // The plan document is shifted by the same number of days; the original is kept in the kv so a reset goes back exactly.
  const planDoc = async () => { const r = await deps.store.get({ kind: 'trainingPlan', id: 'plan' }); return typeof r.json === 'string' ? JSON.parse(r.json) : r.json; };
  async function origPlan() { let o = await kv.get('training.planOrig'); if (!o) { o = await planDoc(); await kv.set('training.planOrig', o); } return o; }
  async function applyStart(date) {
    const o = await origPlan(), d = date ? daysBetween(o.effective, date) : 0, mv = (x) => (x && x.start ? { ...x, start: addDays(x.start, d), end: addDays(x.end, d) } : x);
    const json = { ...o, effective: addDays(o.effective, d), end: addDays(o.end, d), phases: o.phases.map(mv), deloads: (o.deloads || []).map(mv) };
    await deps.store.create('trainingPlan', { json: JSON.stringify(json) }, { id: 'plan' }); await engine.startOverride.save(date || null);
    return engine.startOverride.shift({ program: { startDate: o.effective, endDate: o.end } }, json.effective, { name: profile.name });
  }
  // test hook (?long=1): the plan with very long names and 12 extra exercises per day, for the long-content pass
  const makeLong = async () => { const { longify } = await import('./sample.js'); await deps.store.create('trainingPlan', { json: JSON.stringify(longify(await planDoc())) }, { id: 'plan' }); await load(); };
  const startInfo = async () => { const o = await origPlan(), cur = await planDoc(), ov = await engine.startOverride.get(); return { start: cur.effective, end: cur.end, orig: o.effective, edited: !!ov && ov !== o.effective }; };

  // ---------- reads ----------
  const live = () => S.ex.filter((e) => !e.removed);
  const curEx = () => { const L = live(); return L.length ? (S.ex[S.cur] && !S.ex[S.cur].removed ? S.ex[S.cur] : L[0]) : null; };
  const nextSet = (e) => e.sets.find((s) => !s.d) || null;
  const setsDone = () => { let n = 0, t = 0; live().forEach((e) => { if (e.skip) return; e.sets.forEach((s) => { t++; if (s.d) n++; }); }); return [n, t]; };
  const anyDone = () => setsDone()[0] > 0;
  const vol = () => { let v = 0; live().forEach((e) => e.sets.forEach((s) => { if (s.d && !isWarmup(s)) v += s.w * s.r * (e.unit === 'lb' ? 1 / LB : 1); })); return Math.round(v); };
  const prs = () => { const o = []; live().forEach((e) => e.sets.forEach((s) => { if (s.d && s.pr) o.push([e, s]); })); return o; };
  const restLeft = () => (S.rest.on ? remainingSec(S.rest, now()) : 0);
  const readiness = () => {
    const c = S.checkin; if (!c) return null; const r = S.readiness || readinessFor(c);
    const R = [['moon', 'Sleep ' + n2(c.sleep) + ' h', c.sleep >= 7 ? 'Good' : 'Short'], ['zap', 'Energy ' + c.energy + ' of 10', c.energy >= 6 ? 'Good' : 'Low'], ['activity', 'Soreness ' + c.knee + ' of 10', c.knee <= 3 ? 'Comfortable' : 'Go easy'], ['flame', 'Hunger ' + c.hunger + ' of 10', c.hunger <= 8 ? 'Normal' : 'High']];
    const tone = r.score >= 80 ? 't-ready' : r.score >= 60 ? 't-moderate' : 't-recovery', lab = r.label === 'Recovery focus' ? 'Recovery' : r.label;
    return { sc: r.score, lab, tone, R, adv: r.copy };
  };
  const lastTxt = (e) => { if (!e.last.length) return 'New today'; const w = e.last[0][0], same = e.last.every((l) => l[0] === w); return 'Last ' + (same ? n2(w) + ' × ' + e.last.map((l) => l[1]).join(', ') : e.last.map((l) => n2(l[0]) + '×' + l[1]).join(', ')); };
  const week = async () => { const r = []; const plan = await engine.plan(S.date); if (!plan) return r; const base = addDays(S.date, -((weekday(S.date) + 6) % 7)); for (let i = 0; i < 7; i++) { const d = addDays(base, i), dn = dayName(d), w = plan.resolved.weekSchedule[dn]; r.push({ date: d, day: dn, short: dn.slice(0, 3), name: w ? w.main : '', rest: !w || w.status !== 'Train', today: d === S.date, past: d < S.date }); } return r; };

  // ---------- writes ----------
  async function persist() {
    if (S.restDay) return;
    const exs = S.ex.filter((e) => !e.removed && e.sets.some((s) => s.d)).map((e) => ({ id: e.id, name: e.name, ...(e.supersetId != null ? { supersetId: e.supersetId } : {}),
      sets: e.sets.filter((s) => s.d).map((s) => ({ weight: s.w, reps: s.r, type: s.type, ...(s.e ? { effort: EFFORT[s.e] } : {}), ...(s.rpe ? { rpe: s.rpe } : {}) })) }));
    if (!exs.length && !S.persisted && !(await engine.workout(S.date, S.mode, S.day))) return;
    await engine.saveWorkout({ date: S.date, mode: S.mode, day: S.day, exercises: exs }); S.persisted = true;
  }
  // skipped/extra stay in the device kv; hidden exercises and warm-up ticks live in the engine's plan-settings docs
  const saveMeta = async () => {
    await kv.set(kvKey(S.date), { skipped: S.meta.skipped || [], extra: S.meta.extra || [], noAssigned: !!S.meta.noAssigned });
    const want = S.ex.filter((e) => e.removed).map((e) => e.id), had = S.meta.removed || [];
    for (const id of want) if (!had.includes(id)) await engine.removals.hideOnce(S.date, S.day, id);
    const back = had.filter((id) => !want.includes(id)); if (back.length) await engine.removals.restore(S.date, S.day, back);
    S.meta.removed = want;
    await engine.warmups.save(S.date, S.warm.filter((w) => w[1]).map((w) => String(w[0])));
  };
  let rev = 0;
  const run = (fn) => { rev++; const p = queue.then(fn); queue = p.catch(() => {}); return p; };
  const snap = () => { undoSnap = clone(S); };
  async function undo() { return run(async () => { if (!undoSnap) return null; S = undoSnap; undoSnap = null; await persist(); await saveMeta(); return { msg: 'Undone' }; }); }
  const canUndo = () => !!undoSnap;

  async function logSet(e, i, w, r, eff) {
    const s = e.sets[i]; if (w != null) s.w = w; s.r = r || s.r || (e.last[i] || [0, e.prog.reps || e.rr[1]])[1] || e.rr[1]; if (eff) s.e = eff;
    s.d = true; S.saved = false; if (!S.startedAt) { S.startedAt = now(); await engine.live.write({ ...S.live, startedAt: S.startedAt }); }
    let pr = null; if (!isWarmup(s) && s.w > 0) { pr = await engine.pr({ id: e.id, name: e.name }, S.date, s.w, s.r); }
    s.pr = !!pr && (s.w > e.sess[0] || (s.w >= e.sess[0] && s.r > e.sess[1])) && !isWarmup(s);
    if (!isWarmup(s) && (s.w > e.sess[0] || (s.w === e.sess[0] && s.r > e.sess[1]))) e.sess = [s.w, s.r];
    const idx = S.ex.indexOf(e), block = e.supersetId != null ? S.ex.filter((x) => !x.removed && x.supersetId === e.supersetId) : [e], bi = block.indexOf(e), lastOfRound = bi === block.length - 1;
    let msg = s.pr ? { msg: 'New best: ' + e.name + ' ' + n2(s.w) + ' ' + e.unit + ' × ' + s.r + (est1rm(s.w, s.r) ? ' · est. 1RM ' + n2(Math.round(est1rm(s.w, s.r) * 2) / 2) + ' ' + e.unit : ''), icon: 'trophy', vibrate: true } : { msg: e.name + ' · set ' + (i + 1) + ' logged' };
    if (lastOfRound && !isWarmup(s)) { S.rest = { on: true, ...startRest(now(), e.rest), ex: idx, set: i }; await engine.rests.save(e.id, S.rest.endAt, S.rest.total); }
    else if (!lastOfRound) { S.cur = S.ex.indexOf(block[bi + 1]); msg = { ...msg, msg: msg.msg + ' · next ' + block[bi + 1].name }; }
    if (lastOfRound && block.length > 1 && block.some((x) => nextSet(x))) S.cur = S.ex.indexOf(block.find((x) => nextSet(x)));
    else if (!nextSet(e) && lastOfRound) {
      const L = live(), nx = L.slice(L.indexOf(e) + 1).concat(L).find((x) => !x.skip && nextSet(x));
      if (nx && nx !== e) { S.cur = S.ex.indexOf(nx); msg = { msg: e.name + ' done · next ' + nx.name, icon: s.pr ? 'trophy' : 'check' }; }
    }
    await persist(); return msg;
  }
  const act = {
    quick: (min) => run(async () => { const { keep, minutes } = quickChoose(S.ex, min); snap(); let off = 0;
      for (const e of S.ex) { if (e.removed || e.skip) continue; if (!(e.id in keep)) { if (e.sets.some((s) => !s.d)) { e.removed = true; off++; } continue; } while (e.sets.filter((s) => !s.d).length > keep[e.id]) { const k = e.sets.map((s) => s.d).lastIndexOf(false); e.sets.splice(k, 1); } }
      await saveMeta(); const L = live(); S.cur = L.length ? S.ex.indexOf(L[0]) : 0; await persist(); S.quick = minutes; return { msg: 'Quick workout: about ' + minutes + ' min' + (off ? ', ' + off + ' left out today' : '') }; }),
    voice: (text) => run(async () => { const hit = parseVoice(text, live()); if (!hit) return { msg: 'Did not catch that. Say the exercise, weight and reps.', noUndo: true };
      const e = S.ex.find((x) => x.id === hit.id), s = e.sets.find((q) => !q.d); if (!s) return { msg: e.name + ' is already done', noUndo: true }; snap(); S.cur = S.ex.indexOf(e); return logSet(e, e.sets.indexOf(s), hit.w, hit.r); }),
    tick: (a) => run(async () => { const [x, i] = a.split('|').map(Number), e = S.ex[x], s = e.sets[i]; snap();
      if (s.d) { s.d = false; s.pr = false; if (S.rest.on && S.rest.ex === x && S.rest.set === i) S.rest = { on: false }; await persist(); return { msg: 'Set ' + (i + 1) + ' unticked' }; }
      return logSet(e, i); }),
    logNext: () => run(async () => { const e = curEx(), s = e && nextSet(e); if (!s) return null; snap(); return logSet(e, e.sets.indexOf(s)); }),
    logGuided: (f) => run(async () => { const e = curEx(), s = e && nextSet(e); if (!s) return null; snap(); return logSet(e, e.sets.indexOf(s), f.w, f.r, f.eff); }),
    field: (x, i, k, v) => run(async () => { const s = S.ex[x].sets[i]; if (k === 'w') s.w = parseFloat(String(v).replace(',', '.')) || 0; else s.r = parseInt(v, 10) || 0; if (s.d) await persist(); return null; }),
    effort: (v) => run(async () => { const s = S.ex[S.rest.ex].sets[S.rest.set], e = S.ex[S.rest.ex]; snap(); s.e = v; const sug = suggestedRestFor(e.rest, EFFORT[v]) || e.rest;
      S.rest = { on: true, ...addRest(S.rest, sug - S.rest.total), set: S.rest.set, ex: S.rest.ex }; S.rest.total = sug; await engine.rests.save(e.id, S.rest.endAt, S.rest.total); await persist(); return { msg: 'Set ' + (S.rest.set + 1) + ': ' + v.toLowerCase() + ' · rest ' + fmtSec(sug) }; }),
    restAdd: (d) => run(async () => { if (!S.rest.on) return null; const t = addRest(S.rest, d); if (t.endAt < now() + 1000) t.endAt = now() + 1000; S.rest = { ...S.rest, ...t }; return null; }),
    restSkip: () => run(async () => { if (S.rest.on) await engine.rests.save(S.ex[S.rest.ex].id, null); S.rest = { on: false }; return null; }),
    restDone: () => run(async () => { if (!S.rest.on) return null; const e = S.ex[S.rest.ex], nx = nextSet(curEx() || e); S.rest = { on: false, over: true }; await engine.rests.save(e.id, null); const c = curEx();
      return { msg: 'Rest is over' + (nx && c ? ' · ' + c.name + ', set ' + (c.sets.indexOf(nx) + 1) : ''), icon: 'bell', noUndo: true }; }),
    addSet: () => run(async () => { const e = curEx(); snap(); const l = e.sets[e.sets.length - 1]; e.sets.push({ w: l ? l.w : 0, r: 0, e: '', d: false, pr: false, type: 'working', rpe: null }); return { msg: 'Set ' + e.sets.length + ' added' }; }),
    rmSet: () => run(async () => { const e = curEx(); if (e.sets.length < 2) return null; snap(); const x = e.sets.pop(); if (x.d) await persist(); return { msg: 'Set ' + (e.sets.length + 1) + ' removed' }; }),
    same: () => run(async () => { const e = curEx(); snap(); e.sets.forEach((s, i) => { if (!s.d && e.last[i]) { s.w = e.last[i][0]; s.r = e.last[i][1]; } }); return { msg: 'Filled in from last time' }; }),
    go: (d) => run(async () => { const L = live(), i = L.indexOf(curEx()); S.cur = S.ex.indexOf(L[(i + d + L.length) % L.length]); return null; }),
    jump: (i) => run(async () => { S.ex[i].skip = false; S.meta.skipped = (S.meta.skipped || []).filter((x) => x !== S.ex[i].id); await saveMeta(); S.cur = i; return null; }),
    skip: () => run(async () => { const e = curEx(); snap(); e.skip = true; S.meta.skipped = [...(S.meta.skipped || []), e.id]; await saveMeta(); const L = live(), nx = L.slice(L.indexOf(e) + 1).concat(L).find((x) => !x.skip && nextSet(x)); if (nx) S.cur = S.ex.indexOf(nx); return { msg: e.name + ' skipped today' }; }),
    remove: () => run(async () => { const e = curEx(); snap(); e.removed = true; await saveMeta(); const L = live(); S.cur = L.length ? S.ex.indexOf(L[0]) : 0; await persist(); return { msg: e.name + ' removed for today' }; }),
    restore: (i) => run(async () => { const e = S.ex[i]; e.removed = false; await saveMeta(); return { msg: e.name + ' is back' }; }),
    unit: (u) => run(async () => { const e = curEx(); snap(); const from = e.unit; if (from === u) return null; const c = (w) => toUnit(w, from, u);
      e.sets.forEach((s) => { s.w = c(s.w); }); e.last = e.last.map((l) => [c(l[0]), l[1], l[2]]); e.best = [c(e.best[0]), e.best[1]]; e.sess = [c(e.sess[0]), e.sess[1]]; e.unit = u; units[e.id] = u; await engine.units.set(e.id, u); await persist(); return { msg: e.name + ' in ' + u }; }),
    setType: (x, i, type, rpe) => run(async () => { const s = S.ex[x].sets[i]; snap(); if (type) s.type = type; if (rpe !== undefined) s.rpe = rpe; if (s.d) await persist(); return { msg: 'Set ' + (i + 1) + ': ' + SET_TYPE_NAMES[s.type].toLowerCase() + (s.rpe ? ' · RPE ' + s.rpe : '') }; }),
    superset: (x) => run(async () => { const e = S.ex[x], nx = S.ex.slice(x + 1).find((y) => !y.removed); if (!nx) return null; snap();
      if (e.supersetId != null && e.supersetId === nx.supersetId) { const sid = e.supersetId; nx.supersetId = null; if (S.ex.filter((y) => y.supersetId === sid).length < 2) e.supersetId = null; await persist(); return { msg: e.name + ' no longer paired' }; }
      const sid = e.supersetId != null ? e.supersetId : 1 + Math.max(0, ...S.ex.map((y) => +y.supersetId || 0)); e.supersetId = sid; nx.supersetId = sid; await persist(); return { msg: e.name + ' and ' + nx.name + ' are a superset' }; }),
    swap: (dn) => run(async () => { snap(); await engine.swapDay(S.date, dn); await load(); return { msg: dn === '__rest' ? 'Today is a rest day' : 'Today is now ' + S.planName + ' (from ' + dn + ')', noUndo: true }; }),
    backToPlan: () => run(async () => { await engine.swapDay(S.date, null); await load(); return { msg: 'Back to the plan: ' + S.planName, noUndo: true }; }),
    warm: (i) => run(async () => { S.warm[i][1] = !S.warm[i][1]; await saveMeta(); return { msg: 'Warm-up ' + S.warm.filter((w) => w[1]).length + ' of ' + S.warm.length }; }),
    addExercise: (f) => run(async () => { snap(); const name = (f.name || '').trim() || 'Extra exercise', id = 'x-' + S.date + '-' + S.ex.length, p = { id, name, sets: f.sets, repMin: +f.rmin || 10, repMax: +f.rmax || 12, rest: f.rest, custom: true };
      S.meta.extra = [...(S.meta.extra || []), p]; await saveMeta(); const e = await buildEx(p, S.date, null, S.readiness.score, S.meta); const w = parseFloat(f.w); if (w > 0) e.sets.forEach((s) => { s.w = w; }); S.ex.push(e); S.cur = S.ex.length - 1; return { msg: name + ' added to today' }; }),
    save: (force = false) => run(async () => { if (!anyDone()) return { msg: 'Log a set first', noUndo: true }; const miss = live().filter((x) => !x.skip && nextSet(x)); if (miss.length && !force) return { confirm: true };
      snap(); await persist(); const dur = await engine.finishWorkout({ date: S.date, mode: S.mode, day: S.day, startedAt: S.startedAt || now() }); S.saved = true; S.dur = dur; S.savedAt = hhmm(new Date(now()).toISOString());
      S.rest = { on: false }; await engine.live.write(null); await readExtras(); S.goals.forEach((g) => { if (g[0] === 'Lifts') g[2] = Math.min(g[3], g[2] + 1); }); return { msg: 'Workout saved', sheet: 'finished' }; }),
    saveCheckin: (d, offset) => run(async () => { const date = addDays(S.date, -offset); const rec = await engine.saveCheckin(date, d, profile); if (offset === 0) { S.checkin = rec; S.readiness = readinessFor(rec); if (!anyDone() && !S.saved && !!rec.period !== (S.mode === 'period') && engine.period.enabled(profile)) await load(); else await readExtras(); }
      return { msg: offset ? 'Saved for ' + (offset === 1 ? 'yesterday' : offset + ' days ago') : 'Checked in · ' + readiness().lab + ' ' + readiness().sc }; }),
    move: (dragged, target, topHalf) => run(async () => { const ids = S.ex.map((e) => e.id), next = await engine.order.move(S.mode, S.day, ids, dragged, target, topHalf); if (!next) return null; snap();
      const by = Object.fromEntries(S.ex.map((e) => [e.id, e])), cur = curEx(); S.ex = next.map((id) => by[id]).filter(Boolean).concat(S.ex.filter((e) => !next.includes(e.id))); S.cur = Math.max(0, S.ex.indexOf(cur)); await persist(); return { msg: by[dragged].name + ' moved' }; }),
    saveTarget: (label, val) => run(async () => { const num = parseFloat(String(val).replace(/,/g, '')); if (!(await engine.targets.save(label, num, {}))) return { msg: 'Enter a number above zero', noUndo: true }; await readExtras(); return { msg: label + ' target is now ' + fmt0(num), noUndo: true }; }),
    setStart: (date) => run(async () => { const r = await applyStart(date || null); await load(); return { msg: date ? 'Programme starts ' + r.tagline.split(' → ')[0] : 'Programme start is back to the original', noUndo: true }; }),
    saveProgramme: (draft) => run(async () => { const bad = validate(draft); if (bad) return { msg: bad, noUndo: true };
      const cur = await deps.store.get({ kind: 'trainingPlan', id: 'plan' }).catch(() => null), sw = cur && cur.json ? (typeof cur.json === 'string' ? JSON.parse(cur.json) : cur.json).startWeight : undefined;
      await deps.store.create('trainingPlan', { json: JSON.stringify(buildProgramme(draft, { startWeight: sw || 70 })) }, { id: 'plan' }); await kv.set('training.planOrig', null); await engine.startOverride.save(null); await load();
      if (draft.diet && draft.diet.on) { if (!deps.dietMenus) return { msg: draft.name + ' saved. Diet is not available, so no menu was added', noUndo: true }; await deps.dietMenus.attach(dietProgramme(buildProgramme(draft), draft.name)); return { msg: draft.name + ' saved, with a Diet menu for each phase', noUndo: true }; }
      return { msg: draft.name + ' saved', noUndo: true }; }),
    setEquipment: (list) => run(async () => { await kv.set('training.equipment', list); return { msg: list.length + ' kinds of equipment saved', noUndo: true }; }),
    setMedia: (on) => run(async () => { await kv.set('training.media', !!on); return { msg: on ? 'Exercise pictures are on' : 'Exercise pictures are off', noUndo: true }; }),
    // swap the current exercise for another one (a library entry): same sets and reps, the weight carries over, the old one is hidden for today
    swapEx: (libId) => run(async () => { const lib = await loadLibrary(), x = lib.get(libId), old = curEx(); if (!x || !old) return null; snap();
      const p = { id: 'x-' + S.date + '-' + S.ex.length, name: x.name, sets: old.sets.length, repMin: old.rr[0], repMax: old.rr[1], rest: old.rest, custom: true, libId: x.id };
      S.meta.extra = [...(S.meta.extra || []), p]; const e = await buildEx(p, S.date, null, S.readiness.score, S.meta), at = S.ex.indexOf(old), w = old.sets.find((q) => !q.d) || old.sets[0];
      if (w && w.w > 0 && !e.last.length) e.sets.forEach((q) => { q.w = w.w; }); e.unit = old.unit; old.removed = true; S.ex.splice(at + 1, 0, e); S.cur = at + 1; await saveMeta(); await persist(); return { msg: old.name + ' swapped for ' + x.name }; }),
    // the trainer's workout for today is used by default; the person can go back to their own plan (and back again)
    useAssigned: (on) => run(async () => { S.meta.noAssigned = !on; await kv.set(kvKey(S.date), { skipped: S.meta.skipped || [], extra: S.meta.extra || [], noAssigned: !on }); await load(); return { msg: on ? 'Using ' + (S.assigned ? S.assigned.by : 'your trainer') + "'s workout" : 'Using your own plan', noUndo: true }; }),
    saveCardio: (d) => run(async () => { const sp = d.splits.map((x) => [+x[0] || 0, x[1], x[2]]).sort((a, b) => a[0] - b[0]), cuts = [0, ...sp.map((x) => x[0]), +d.min || 0];
      const segments = [{ machine: d.m, duration: (sp[0] ? sp[0][0] : +d.min) || 0, speed: d.spd, incline: d.inc }, ...sp.map((x, i) => ({ machine: d.m, duration: cuts[i + 2] - cuts[i + 1], speed: x[1], incline: x[2] }))];
      const entry = buildCardioEntry({ segments, distance: d.dist, avgHr: d.hr, activeCal: d.kcal }); if (!entry) return { msg: 'Add the minutes first', noUndo: true };
      await engine.cardio.save({ ...entry, date: S.date }); S.cardio = (await engine.cardio.list({ days: 1 })).filter((c) => c.date === S.date); await readExtras(); return { msg: d.m + ' · ' + d.min + ' min saved', noUndo: true }; }),
  };
  const cardioEst = (d) => ({ kcal: (estimateCardioKcal(d.m, +d.min || 0, +d.spd || 0, +d.inc || 0, 80) || { active: 0 }).active, steps: estimateCardioSteps(d.m, +d.min || 0, +d.spd || 0) });
  const tips = () => live().filter((x) => !x.skip && x.sets.some((s) => s.d && !isWarmup(s))).map((x) => { const ds = x.sets.filter((s) => s.d && !isWarmup(s)), t = nextTimeTip(ds.map((s) => [s.w, s.r]), x.rr[1], x.unit);
    return [x, t.hitTop ? 'Try ' + n2(t.top + (x.unit === 'kg' ? 2.5 : 5)) + ' ' + x.unit + ': you hit ' + x.rr[1] + ' reps on every set.' : 'Stay at ' + n2(t.top) + ' ' + x.unit + ' and aim for ' + x.rr[1] + ' reps on every set.']; });
  // today's check-in form: what the person saved, else what Health delivered (marked), else yesterday's numbers. Typed values are never replaced.
  const checkinDraft = async (offset) => {
    const date = addDays(S.date, -offset), own = await engine.checkin(date), prev = own || (offset === 0 ? await engine.checkin(addDays(date, -1)) : null) || {};
    const h = !own && deps.health ? await deps.health.day(date).catch(() => ({})) : {}, fromHealth = {}, pick = (k, v, d) => { if (h[k] != null) { fromHealth[k] = true; return h[k]; } return v ?? d; };
    return { weight: pick('weight', prev.weight || null, 70), sleep: pick('sleep', prev.sleep, 7), energy: prev.energy ?? 6, knee: prev.knee ?? 2, hunger: prev.hunger ?? 5, waist: prev.waist || null, steps: pick('steps', prev.steps, 0), fromHealth, period: !!prev.period,
      notes: (offset === 0 && !S.checkin) ? '' : prev.notes || '', existing: !!(offset === 0 ? S.checkin : own) };
  };
  const guided = () => { const e = curEx(), s = e && nextSet(e); if (!e) return {}; if (!gdraft || gdraft.s !== s || gdraft.e !== e) { const i = s ? e.sets.indexOf(s) : 0; gdraft = { e, s, w: s ? s.w : 0, r: s ? (s.r || (e.last[i] || [0, e.prog.reps || e.rr[1]])[1]) : 0, eff: '' }; } return gdraft; };
  const resetGuided = () => { gdraft = null; };
  const photos = createProgressPhotos({ photos: deps.photos || null, kv, today: () => S ? S.date : today() });
  const aiOn = () => !!(deps.ai && (typeof deps.ai.enabled === 'function' ? deps.ai.enabled() : deps.ai.enabled));
  async function providers() { const out = []; for (const p of PROVIDERS) { const on = !!(await kv.get('training.adapter.' + p.id)), st = deps.connect && deps.connect.status ? await deps.connect.status(p.id).catch(() => null) : null; out.push({ ...p, on, state: providerState(p, on, st) }); } return out; }
  act.provider = (id, on) => run(async () => { await kv.set('training.adapter.' + id, !!on); const p = PROVIDERS.find((x) => x.id === id); return { msg: p.name + (on ? ' import on' : ' import off'), noUndo: true }; });
  act.photosOn = (on) => run(async () => { await photos.setOn(on); return { msg: on ? 'Progress photos on' : 'Progress photos off', noUndo: true }; });
  return { rev: () => rev, photos, providers, aiOn, voiceSupported: () => true, deps, load, profile, now, get state() { return S; }, act, undo, canUndo, live, curEx, nextSet, setsDone, anyDone, vol, prs, restLeft, readiness, lastTxt, week, cardioEst, tips, checkinDraft, guided, resetGuided, units, startInfo, store: deps.store, circle: async () => (deps.sharing ? circleViews({ engine, people: await deps.sharing.people().catch(() => []), today: today() }) : []), canCoach: async () => (deps.sharing ? (await deps.sharing.people().catch(() => [])).filter((x) => x.role === 'client') : []), equipment: async () => (await kv.get('training.equipment')) || PRESETS.gym, media: async () => !!(await kv.get('training.media')), makeLong, programme: async () => { const r = await deps.store.get({ kind: 'trainingPlan', id: 'plan' }).catch(() => null); return draftFromPlan(r && r.json ? (typeof r.json === 'string' ? JSON.parse(r.json) : r.json) : null, today()); },
    on: (fn) => { listeners.add(fn); return () => listeners.delete(fn); }, emit: () => listeners.forEach((f) => f()) };
}
