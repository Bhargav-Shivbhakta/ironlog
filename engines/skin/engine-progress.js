// The engine's progress half: programme start date, milestones, month-end reviews, the symptom trend. Every change has an Undo. Called by createSkin().
import { addDays, daysBetween } from './civil.js';
import * as M from './milestones.js';
import * as P from './programme.js';
import * as T from './tracking.js';

export function createProgress(E, d) {
  const { store, today } = d, H = E.helpers, out = {};
  const copy = async () => { await H.ensure(); return JSON.parse(JSON.stringify(H.memo.plan)); };

  // moving the start date shifts every anchored rule, listed date, phase and milestone by the same days; ticks and finished milestones stay (the live rule)
  out.setStart = async (date) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '')) return null;
    const plan = await copy(), diff = plan.start ? daysBetween(plan.start, date) : 0;
    plan.templateStart = plan.templateStart || plan.start || date; plan.start = date;
    for (const r of plan.routines || []) for (const s of r.steps || []) if (s.freq && s.freq.anchor) s.freq.anchor = addDays(s.freq.anchor, diff);
    for (const m of plan.milestones || []) m.date = addDays(m.date, diff);
    if (plan.programme) plan.phases = P.layout(date, plan.programme).map((x) => ({ key: x.key, from: x.from, to: x.to }));
    else plan.phases = (plan.phases || []).map((p) => ({ ...p, from: addDays(p.from, diff), to: addDays(p.to, diff) }));
    return E.savePlan(plan, 'Start moved');
  };

  out.milestones = async () => { await H.ensure(); return M.milestones(H.memo.plan, today()); };
  out.addMilestone = async ({ date, text }) => {
    const t = String(text || '').trim(); if (!t || !/^\d{4}-\d{2}-\d{2}$/.test(date || '')) return { ok: false, say: 'Give it a date and a few words.' };
    const plan = await copy(), list = plan.milestones || []; let n = list.length + 1; while (list.some((m) => m.id === 'ms-' + n)) n++;
    plan.milestones = list.concat({ id: 'ms-' + n, date, text: t }); await E.savePlan(plan, 'Milestone added'); return { ok: true, id: 'ms-' + n };
  };
  out.removeMilestone = async (id) => { const plan = await copy(); plan.milestones = (plan.milestones || []).filter((m) => m.id !== id); if (plan.milestoneDone) delete plan.milestoneDone[id]; await E.savePlan(plan, 'Milestone removed'); return true; };
  out.tickMilestone = async (id, on) => { const plan = await copy(); plan.milestoneDone = plan.milestoneDone || {}; if (on) plan.milestoneDone[id] = today(); else delete plan.milestoneDone[id]; await E.savePlan(plan, 'Milestone changed'); return true; };

  const reviewDoc = () => store.get({ kind: 'skinReviews', id: 'monthly' });
  out.monthReviews = async () => { const r = await reviewDoc(); return r && r.json ? JSON.parse(r.json) : {}; };
  out.monthPeriods = async () => { await H.ensure(); return M.periods(H.memo.plan, await E.tracking(), today()); };
  out.saveMonth = async (key, { results, score, note }) => {
    const rec = await reviewDoc(), before = rec && rec.json ? rec.json : null, all = before ? JSON.parse(before) : {};
    T.saveReview(all, key, results, score, note); const json = JSON.stringify(all);
    if (rec) await store.update({ kind: 'skinReviews', id: 'monthly' }, { json }); else await store.create('skinReviews', { json }, { id: 'monthly' });
    H.emit('skin.reviewSaved', { kind: 'monthly', period: key });
    H.pushUndo('Month review saved', async () => { await store.update({ kind: 'skinReviews', id: 'monthly' }, { json: before || '{}' }); });
    return all[key];
  };

  out.trend = async (metric) => {
    const log = await E.tracking(), list = M.metrics(log), m = list.some((x) => x[0] === metric) ? metric : list[0][0]; const counts = await E.checkins('pimples');
    return { metric: m, metrics: list, ...M.trend(m, log, counts), recent: counts.slice().sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 5).map((c) => ({ date: c.date, value: Number(c.value) })), nights: T.savedCount(log), better: T.feelCount(log, 'better'), worse: T.feelCount(log, 'worse') };
  };
  return out;
}
