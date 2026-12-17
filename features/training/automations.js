// Training's automations for engines/automations (docs/architecture/17-automations*.md): the rules are handed to the shell's engine, which owns modes
// (Do it / Ask me / Off), proposals, one Undo, the chain limit and the ledger. Call registerTrainingRules(automations, deps) once at the shell.
//   AUT-019   workout block from the plan            show   (Schedule reads the plan through its agenda source; this lists it with an On/Off)
//   TRN-A1    deload week after stalls or low readiness   ask  (adds a deload week next week; Undo removes it)
//   TRN-A2    superset suggested after 3 repeats          ask  (pairs two exercises done back to back in the last 3 sessions)
//   TRN-A3    Sunday summary and next week                remind (three plain lines)
// deps: {engine, store, kv, today}
import { addDays, weekday } from '../../engines/time/civil.js';
import { stallCount } from '../../engines/training/progression.js';

const nextMonday = (d) => addDays(d, ((8 - weekday(d)) % 7) || 7);
const done = (w) => (w.exercises || []).filter((e) => (e.sets || []).length);
const planDoc = async (store) => { const r = await store.get({ kind: 'trainingPlan', id: 'plan' }); return typeof r.json === 'string' ? JSON.parse(r.json) : r.json; };

export function trainingRules({ engine, store, kv, today }) {
  return [
    { id: 'AUT-019', app: 'training', kind: 'show', title: 'Show my workout in my day', when: ['training.planChanged'], default: 'on' },
    {
      id: 'TRN-A1', app: 'training', kind: 'ask', default: 'ask', title: 'Suggest an easier week after stalls', when: ['workout.finished'],
      input: (env) => ({ date: (env.data && env.data.date) || today() }),
      async plan({ date }) {
        const l = await engine.lifts({ days: 60 }), ex = new Map(); l.forEach((w) => done(w).forEach((e) => ex.set(e.id, e)));
        const stalled = [...ex.values()].filter((e) => stallCount(l, { id: e.id, name: e.name }) >= 2), ck = await engine.checkin(date), low = !!ck && engine.readiness(ck).score < 50;
        if (stalled.length < 2 && !low) return null;
        const start = nextMonday(date), p = await planDoc(store); if ((p.deloads || []).some((d) => d.start <= start && d.end >= start)) return null;
        return { ref: 'deload-' + start, text: low ? 'You look worn out. Make next week an easier week?' : stalled.length + ' lifts have stopped going up. Make next week an easier week?', data: { start, end: addDays(start, 6) } };
      },
      async apply(d) { const p = await planDoc(store), w = { start: d.start, end: d.end, label: 'Deload', taper: false, auto: true }; await store.create('trainingPlan', { json: JSON.stringify({ ...p, deloads: [...(p.deloads || []), w] }) }, { id: 'plan' }); return w; },
      async undo(w) { const p = await planDoc(store); await store.create('trainingPlan', { json: JSON.stringify({ ...p, deloads: (p.deloads || []).filter((x) => !(x.auto && x.start === w.start)) }) }, { id: 'plan' }); },
    },
    {
      id: 'TRN-A2', app: 'training', kind: 'ask', default: 'ask', title: 'Suggest a superset you already do', when: ['workout.finished'],
      input: (env) => ({ date: (env.data && env.data.date) || today() }),
      async plan({ date }) {
        const l = (await engine.lifts({ days: 60 })).filter((w) => w.date <= date).sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 3); if (l.length < 3) return null;
        const pairs = (w) => { const e = done(w); return new Set(e.slice(1).map((x, i) => (e[i].supersetId != null && e[i].supersetId === x.supersetId ? null : e[i].name + '|' + x.name)).filter(Boolean)); };
        const first = [...pairs(l[0])].find((k) => l.slice(1).every((w) => pairs(w).has(k))), taken = (await kv.get('training.pairs')) || {}; if (!first) return null;
        const [a, b] = first.split('|'); if (taken[a] === b) return null;
        return { ref: 'pair-' + first, text: a + ' and ' + b + ' always go together. Do them as a superset?', data: { a, b } };
      },
      async apply(d) { const m = (await kv.get('training.pairs')) || {}; await kv.set('training.pairs', { ...m, [d.a]: d.b }); return d; },
      async undo(d) { const m = { ...((await kv.get('training.pairs')) || {}) }; delete m[d.a]; await kv.set('training.pairs', m); },
    },
    {
      id: 'TRN-A3', app: 'training', kind: 'remind', default: 'do', title: 'Sunday summary and next week', when: { time: true },
      input: (env) => (env.data && weekday(env.data.date) === 0 ? { date: env.data.date } : null),
      async plan({ date }) {
        const l = await engine.lifts({ days: 8 }), wk = addDays(date, -6), sess = l.filter((w) => w.date >= wk && done(w).length), sets = sess.reduce((n, w) => n + done(w).reduce((q, e) => q + e.sets.length, 0), 0), pl = await engine.plan(addDays(date, 1));
        const days = pl && pl.resolved ? Object.values(pl.resolved.weekSchedule || {}).filter((x) => x.status === 'Train').length : 0;
        return { ref: 'week-' + date, text: `This week: ${sess.length} sessions, ${sets} sets. Next week: ${days} training days${pl && pl.deload ? ', an easier week' : ''}.`, data: { date } };
      },
      apply: async (d) => d, undo: async () => {},
    },
  ];
}
export const registerTrainingRules = (automations, deps) => automations.register(trainingRules(deps));
