// The plan-settings docs on the store (kind `trainingPlan`, fixed ids): start-date override, targets, hidden exercises, warm-up ticks,
// units per exercise, tile order. Pure logic is in planmeta.js and dashboard.js; this file only reads and writes.
// A removed key is written as null (the store merges maps; null = gone), and readers skip nulls.
import * as P from './planmeta.js';
import * as D from './dashboard.js';

import { withDefault } from './read.js';
const clean = (m) => Object.fromEntries(Object.entries(m || {}).filter(([, v]) => v != null));
export function createMeta({ store, bus, today, unit = 'kg' }) {
  const doc = (id, o) => store.get({ kind: 'trainingPlan', id, owner: o && o.owner }, o && o.owner ? { owner: o.owner, source: 'server' } : undefined);
  const put = async (id, data) => { await store.create('trainingPlan', data, { id }); bus && bus.emit('training.planChanged', {}); };

  const startOverride = {
    get: async (o) => P.startOverrideDate(await doc('startOverride', o)),
    save: (date) => put('startOverride', { date }),
    shift: P.shiftProgram,   // (originalProfile, newStart, {heroText, name}) -> the shifted program fields
  };
  const targets = {
    override: async (o) => { const { id, owner, createdBy, createdAt, updatedBy, updatedAt, lastChangeId, deleted, v, ...rest } = (await doc('targets', o)) || {}; return rest; },
    save: async (label, num, ctx) => { if (!D.validTarget(num)) return false; await put('targets', D.targetUpdate(label, num, ctx)); return true; },
    rows: async ({ defs, log, totals, lifts, cardioDays, fixedPlan, phaseN }, o) => D.targetRows({ defs, override: await targets.override(o), fixedPlan, phaseN, live: D.liveValues({ log, totals, counts: D.weekCounts(lifts, cardioDays, today()) }) }),
    rings: D.goalRings,
    tiles: (profile, dailyDesc, t = today()) => D.dashboardTiles(profile, t, dailyDesc),
  };
  const removals = {
    load: async (o) => P.normalizeRemovals(await doc('removals', o), today()),
    visible: async (list, dayKey, date, o) => P.visibleExercises(await removals.load(o), list, dayKey, date),
    hiddenHere: async (set, dayKey, date, o) => P.hiddenHere(await removals.load(o), set, dayKey, date),
    async hideOnce(date, dayKey, id) { const r = P.removeOnce(await removals.load(), date, dayKey, id); await put('removals', { once: { [date]: r.once[date] } }); },
    async hidePerm(day, id) { const r = P.removePerm(await removals.load(), day, id); await put('removals', { perm: { [day]: r.perm[day] } }); },
    async restore(date, dayKey, ids) {
      const before = await removals.load(), r = P.restoreHidden(before, date, dayKey, ids);
      await put('removals', { perm: { [dayKey]: r.perm[dayKey] || [] }, once: before.once[date] ? { [date]: r.once[date] } : {} });
    },
  };
  const warmups = {
    all: async (o) => { const r = await doc('warmups', o); return clean(r && r.byDate); },
    done: async (date, o) => P.warmupDone(await warmups.all(o), date),
    async save(date, done) {   // ticks for one date; empty = remove it; dates older than 150 days are cleared
      const cache = await warmups.all(), next = P.setWarmup(cache, date, done, today()), patch = {};
      for (const k of Object.keys(cache)) if (!(k in next)) patch[k] = null;
      if (next[date]) patch[date] = next[date];
      await put('warmups', { byDate: patch });
    },
  };
  const units = {
    all: async (o) => { const r = (await doc('units', o)) || {}; return withDefault(clean(r.byId), r.def); },
    unitFor: async (exId, o) => P.unitOf(await units.all(o), exId, unit),
    set: async (exId, u) => put('units', { byId: { [exId]: u } }),
    // the unit a new exercise starts in (Training settings › Workouts): kg or lb; every exercise can still change its own
    default: async (o) => (((await doc('units', o)) || {}).def === 'lb' ? 'lb' : 'kg'),
    setDefault: async (u) => put('units', { def: u === 'lb' ? 'lb' : 'kg' }),
  };
  const order = {
    all: async (o) => { const r = await doc('order', o); return clean(r && r.byKey); },
    apply: async (mode, dayKey, list, o) => P.applyOrder(await order.all(o), P.orderKey(mode, dayKey), list),
    save: (mode, dayKey, ids) => put('order', { byKey: { [P.orderKey(mode, dayKey)]: ids } }),
    async move(mode, dayKey, ids, draggedId, targetId, topHalf) { const next = P.moveTile(ids, draggedId, targetId, topHalf); if (next) await order.save(mode, dayKey, next); return next; },
  };
  const period = { workoutSet: P.workoutSetFor, cardioNote: P.periodCardioNote, days: P.periodDays, enabled: P.hasPeriodMode };
  return { startOverride, targets, removals, warmups, units, order, period };
}
