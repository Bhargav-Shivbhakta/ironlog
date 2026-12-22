// The rest of the workout screen's state and actions (not part of the first paint): the day being logged (today or a past one), the cool-down note,
// the "trained yesterday" notice, the person's training rules, steps, goal weight, the check-in's water, the preview of another day, extra and
// saved exercises, deleting any set, the guided session's start and end, and the full backup. model.js passes in what these need.
import { addDays, daysBetween } from '../../engines/time/civil.js';
import { recoveryOverlap } from '../../engines/training/muscles.js';
import { stepsBreakdown } from '../../engines/training/cardio.js';
import { makeBackup, readBackupFile } from '../../engines/training/backup-full.js';
import { ic, esc, dfmt } from './html-core.js';

const STAMPS = ['id', 'owner', 'createdBy', 'createdAt', 'updatedBy', 'updatedAt', 'lastChangeId', 'deleted', 'v'];
export const bare = (r) => Object.fromEntries(Object.entries(r || {}).filter(([k]) => !STAMPS.includes(k)));
export const PLAN_DOCS = ['plan', 'overrides', 'custom', 'targets', 'removals', 'warmups', 'units', 'order', 'startOverride'];
export const rulesOf = (v) => (Array.isArray(v) ? v : String(v || '').split(/<br\s*\/?>|\n/i)).map((s) => String(s).replace(/<[^>]*>/g, '').replace(/^\s*[•·-]\s*/, '').trim()).filter(Boolean);

// The water total lives in the Water app (one total everywhere, TRN-225): the check-in reads and sets it there.
export function waterPort({ deps, today, now }) {
  if (deps.water !== undefined) return deps.water;
  let w = null;
  const load = async () => { if (!w) { const { createWater } = await import('../../engines/water/engine.js'); w = createWater({ store: deps.store, bus: deps.bus || null, today, nowMin: () => { const d = new Date(now()); return d.getHours() * 60 + d.getMinutes(); } }); } await w.load(); return w; };
  return deps.store ? { total: async (date) => (await load()).total(date), set: async (date, ml) => { await (await load()).setDayTotal(date, ml); } } : null;
}

// the rows the widget body draws for these (widget-views-core.js asks m.decor)
export const decor = (get, anyDone) => ({
  day: () => dfmt(get().date),
  past: () => (get().past ? `<button type="button" class="wl warm" data-act="t.day.today">${ic('calendar-days')}<span class="t">Logging ${dfmt(get().date)}</span><span class="v">Today</span>${ic('chevron-right', 'icon--s')}</button>` : ''),
  overlap: () => { const S = get(); return !anyDone() && S.overlap && S.overlap.length ? `<button type="button" class="wl warm xr" data-act="t.sheet|workout">${ic('info')}<span class="t">Trained yesterday: ${esc(S.overlap.join(', '))}</span>${ic('chevron-right', 'icon--s')}</button>` : ''; },
});

// X: {engine, deps, kv, now, today (the real one), state: () => S, planDoc, load}
export function dayTools({ engine, deps, kv, now, today, state, planDoc, load }) {
  const water = waterPort({ deps, today, now });
  const json = () => planDoc().catch(() => null);
  // added to the state after every load: what only the full widget and its sheets draw
  async function extend(S) {
    const j = (await json()) || {};
    S.past = S.date < today();
    if (S.past) S.rest = { on: false };
    const cool = (j.cool || {})[S.day];
    S.cool = !S.restDay && cool ? { text: cool, note: (j.text || {}).coolNote || '' } : null;
    S.rules = rulesOf(j.trainingRules);
    const planned = S.restDay ? [] : S.ex.filter((e) => !e.removed);
    S.overlap = planned.length ? recoveryOverlap(S.date, planned, await engine.lifts({ days: 3, today: S.date })) : [];
    S.steps = stepsBreakdown(S.checkin && S.checkin.steps, S.cardio, j.startWeight || (S.checkin && S.checkin.weight) || null);
    S.goalWeight = j.targetWeight || null;
    return S;
  }
  // programme day, latest weight and distance to the goal weight (TRN-029)
  async function numbers() {
    const S = state(), j = (await json()) || {}, out = [];
    if (j.effective && j.end) { const total = daysBetween(j.effective, j.end) + 1; out.push(['Programme day', Math.max(0, Math.min(total, daysBetween(j.effective, S.date) + 1)) + ' of ' + total]); }
    const last = deps.store ? (await deps.store.query('checkins', [['weight', '>', 0]], { orderBy: [['date', 'desc']], limit: 1 }).catch(() => []))[0] : null;
    if (last) out.push(['Weight', last.weight + ' kg']);
    if (j.targetWeight && last) out.push(['To goal', Math.abs(Math.round((last.weight - j.targetWeight) * 10) / 10) + ' kg']);
    return out;
  }
  // another weekday's workout, without swapping to it (TRN-034)
  async function preview(dayName) {
    const S = state(), plan = await engine.plan(S.date); if (!plan) return null;
    const list = plan.resolved.workouts[dayName] || [], sched = plan.resolved.weekSchedule[dayName];
    const rows = await Promise.all(list.map(async (p) => { const last = await engine.lastTime(p, S.date), s = last && last.sets.find((x) => x.weight != null); return { name: p.name, sets: p.sets, a: p.repMin, b: p.repMax, last: s ? s.weight : null, unit: S.ex.find((e) => e.id === p.id)?.unit || (await engine.units.all())[p.id] || 'kg' }; }));
    return { day: dayName, name: (sched && sched.main) || 'Workout', rows };
  }
  // ---- backup (TRN-210/211): every Training record of this person ----
  async function collect() {
    const all = async (kind) => (await deps.store.query(kind, [])).map((r) => ({ id: r.id, data: bare(r) }));
    const [checkins, workouts, cardio, body] = await Promise.all(['checkins', 'workouts', 'cardio', 'body'].map(all));
    const trainingPlan = [];
    for (const id of PLAN_DOCS) { const r = await deps.store.get({ kind: 'trainingPlan', id }).catch(() => null); if (r && !r.deleted) trainingPlan.push({ id, data: bare(r) }); }
    return { checkins, workouts, cardio, body, trainingPlan };
  }
  async function exportBackup() { return makeBackup(await collect(), today()); }
  async function restoreBackup(records) {
    for (const r of records) {
      const cur = await deps.store.get({ kind: r.kind, id: r.id }).catch(() => null);
      if (cur && cur.deleted) await deps.store.restore({ kind: r.kind, id: r.id });
      if (cur) await deps.store.update({ kind: r.kind, id: r.id }, r.data); else await deps.store.create(r.kind, r.data, { id: r.id });
    }
    engine.flush(); await load();
    return records.length;
  }
  return { water, extend, numbers, preview, exportBackup, restoreBackup, readBackup: readBackupFile };
}

// The actions that go with them. X: {engine, deps, kv, now, today, state, run, snap, undoWith, load, setView, buildEx, live, curEx}
export function dayActs({ engine, deps, today, now, state, run, snap, undoWith, load, setView, buildEx, live, curEx, persist, saveMeta }) {
  const S = () => state();
  const refocus = () => { const L = live(); S().cur = L.length ? S().ex.indexOf(L[0]) : 0; };
  return {
    openDate: (date) => run(async () => { const t = today(); setView(!date || date >= t ? null : date); await load(); return null; }),
    delSet: (x, i) => run(async () => { const e = S().ex[x]; if (e.sets.length < 2) return null; snap(); const [s] = e.sets.splice(i, 1);
      if (S().rest.on && S().rest.ex === x) S().rest = { on: false }; if (s.d) await persist(); return { msg: 'Set ' + (i + 1) + ' deleted' }; }),
    // Just for today, or every week on this weekday (TRN-079/080)
    addExercise: (f) => run(async () => {
      snap(); const name = (f.name || '').trim() || 'Extra exercise', every = f.keep === 'every', s = S();
      const id = 'x-' + s.date + '-' + s.ex.length + (every ? '-' + now().toString(36) : '');
      const p = { id, name, sets: Math.max(1, Math.min(12, +f.sets || 3)), repMin: +f.rmin || 10, repMax: Math.max(+f.rmin || 10, +f.rmax || 12), rest: +f.rest || 90, custom: true,
        repUnit: f.unit === 'sec' ? 'sec' : 'reps', movementType: f.move || 'compound', muscleGroup: f.muscle || '', target: (f.target || '').trim() };
      if (every) await engine.customExercise.save(s.day, p); else { s.meta.extra = [...(s.meta.extra || []), p]; await saveMeta(); }
      const e = await buildEx(p, s.date, null, s.readiness.score, s.meta); if (every) e.perm = true;
      const w = parseFloat(String(f.w).replace(',', '.')); if (w > 0) e.sets.forEach((q) => { q.w = w; });
      s.ex.push(e); s.cur = s.ex.length - 1;
      if (every) undoWith(() => engine.customExercise.remove(s.day, id));
      return { msg: name + (every ? ' added every ' + s.day : ' added to today') };
    }),
    removeForGood: () => run(async () => {
      const e = curEx(), s = S(); if (!e) return null; const day = s.day;
      if (e.perm) { const def = (await engine.customExercise.list(day)).find((c) => c.id === e.id); await engine.customExercise.remove(day, e.id); undoWith(async () => { if (def) await engine.customExercise.save(day, def); }); }
      else { await engine.removals.hidePerm(day, e.id); undoWith(() => engine.removals.restore(s.date, day, [e.id])); }
      await load(); return { msg: e.name + ' removed from ' + day + 's' };
    }),
    // the guided session stays open across a reload until it is ended or saved (TRN-121/122)
    guidedOn: () => run(async () => { const s = S(); if (s.past || s.restDay || s.saved) return null; if (!s.startedAt) s.startedAt = now(); s.guided = true; await engine.live.write({ ...s.live, startedAt: s.startedAt, floor: true }); return null; }),
    endSession: () => run(async () => { const s = S(); s.guided = false; s.startedAt = null; if (s.rest.on) await engine.rests.save(s.ex[s.rest.ex].id, null); s.rest = { on: false }; await engine.live.write(null); return { msg: 'Session ended. Logged sets are kept', noUndo: true }; }),
  };
}
