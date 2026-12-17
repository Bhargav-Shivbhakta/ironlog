// Circles in Training (sharing-model.md, Training row): buddy / partner see sessions and streaks, a group sees streak and week count only (no weights, no exercises),
// a coach sees the sessions and sets the plan. Records are read through the store with the person's share level (no grant = "not shared"); only kinds
// `workouts` and `cardio` are read. Anything from a watch or an import (src other than manual, for example Strava) is never counted in these views.
// People come from the Sharing layer: deps.sharing.people() -> [{uid, name, role: 'partner'|'buddy'|'group'|'client'|'coach'}]  ('client' = someone I coach).
import { addDays, weekday } from '../../engines/time/civil.js';

const manual = (c) => !c.src || c.src === 'manual';
export const ROLE_TEXT = { partner: 'Partner', buddy: 'Buddy', group: 'Group', client: 'Client', coach: 'Trainer' };
export async function memberView({ engine, person, today }) {
  const { uid, name, role } = person;
  try {
    const plan = await engine.plan(today, { owner: uid }).catch(() => null), lifts = await engine.lifts({ owner: uid, days: 60 });
    const prof = { weekSchedule: plan && plan.resolved ? plan.resolved.weekSchedule : undefined, program: { startDate: (plan && plan.engine && plan.engine.effective) || addDays(today, -500) } };
    const streak = await engine.streak(prof, { owner: uid, today }), wk = addDays(today, -((weekday(today) + 6) % 7));
    const done = lifts.filter((w) => (w.exercises || []).some((e) => (e.sets || []).length)).sort((a, b) => (a.date < b.date ? 1 : -1)), week = done.filter((w) => w.date >= wk);
    const v = { uid, name, role, label: ROLE_TEXT[role] || 'Member', state: 'ok', streak, week: week.length };
    if (role === 'group') return v;                                               // streak and week count only
    const cardio = (await engine.cardio.list({ owner: uid, days: 8 })).filter((c) => c.date >= wk && manual(c));
    v.cardioWeek = cardio.length; v.last = done[0] ? { date: done[0].date, day: done[0].day || '' } : null;
    if (role === 'client') { v.sets = week.reduce((s, w) => s + w.exercises.reduce((q, e) => q + (e.sets || []).length, 0), 0); v.lastNames = done[0] ? done[0].exercises.map((e) => e.name) : []; }
    return v;
  } catch (e) { return { uid, name, role, label: ROLE_TEXT[role] || 'Member', state: 'none' }; }
}
export async function circleViews({ engine, people, today }) { return Promise.all(people.map((person) => memberView({ engine, person, today }))); }

// The coach writes one day into the client's own plan space (kind trainingPlan, id `assigned`); the client's Today shows it as "From <name>".
export async function assignWorkout({ store, toUid, date, by, name, exercises }) {
  const clean = exercises.map((e) => ({ name: String(e.name).slice(0, 80), sets: Math.max(1, Math.min(12, Math.round(+e.sets) || 3)), a: Math.round(+e.a) || 8, b: Math.round(+e.b) || 12, rest: Math.round(+e.rest) || 90 }));
  if (!clean.length || !/^\d{4}-\d\d-\d\d$/.test(date)) return { ok: false, why: 'empty' };
  await store.create('trainingPlan', { byDate: { [date]: { by, name: String(name || 'Workout').slice(0, 60), exercises: clean } } }, { id: 'assigned', owner: toUid });
  return { ok: true };
}
export async function assignedFor(store, date) {
  const r = await store.get({ kind: 'trainingPlan', id: 'assigned' }).catch(() => null), d = r && r.byDate && r.byDate[date];
  return d && d.exercises && d.exercises.length ? d : null;
}
export const asPlanEntries = (a, date) => a.exercises.map((e, i) => ({ id: 'as-' + date + '-' + i, name: e.name, sets: e.sets, repMin: e.a, repMax: e.b, rest: e.rest, custom: true }));

// ---- trainer comments (coach to client). A comment is one small record per day under the client's `comments` plan record, keyed by time so two writers never overwrite each other. ----
export async function addComment({ store, toUid, date, by, text, now = Date.now }) {
  const t = String(text || '').trim().slice(0, 300); if (!t || !/^\d{4}-\d\d-\d\d$/.test(date)) return { ok: false, why: 'empty' };
  await store.create('trainingPlan', { byDate: { [date]: { ['c' + String(now()).padStart(14, '0')]: { by: String(by || 'Coach').slice(0, 40), text: t } } } }, { id: 'comments', owner: toUid });
  return { ok: true };
}
export async function commentsFor(store, date) {
  const r = await store.get({ kind: 'trainingPlan', id: 'comments' }).catch(() => null), d = (r && r.byDate && r.byDate[date]) || {};
  return Object.keys(d).sort().map((k) => d[k]).filter(Boolean);
}
