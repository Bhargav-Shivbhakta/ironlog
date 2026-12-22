'use strict';
// The owners' own programmes, copied into the new apps as each owner's PRIVATE plan (CEO 2026-12-21). Read at copy time, never stored in
// the repo:
//   Training  the old private plan document users/{old}/apps/hub/data/plan {json} (assets/plan-loader.js) -> U trainingPlan/plan {json},
//             the same plan data the new engine builds from (engines/training/plan.js buildPlan, a port of assets/plan-engine.js). The owner is
//             the plan's own diet.profileId when it names one of --people, else the old account.
//   Skin      the old fixed routine is in the old app's CODE (assets/skin-plan.js window.SkinPlan: sectionsFor / details per date). It is
//             run read-only in a sandbox for every day of the old programme, and becomes U skinPlan/plan: one routine per old section, each
//             step with the days it was due ({t:'daily'} or {t:'dates', dates}), templateStart = the old plan's start (2026-10-01), start =
//             the person's old programme start, so the new engine shifts days exactly as the old one (engines/skin/routine-core.js).
//             Its months (apps/skin.html SKIN_MONTHS_TEMPLATE and SKIN_TRACKING_FIELDS) become the plan's programme phases, so the review
//             milestones and programme-month reviews carry on; ticked milestones (data/milestoneLog) stay ticked. A routine that is the
//             same every day had no programme in the old app and gets none.
//   Diet      the old Diet plan is in two private documents: the plan (phases with daily calories and protein, plan-engine applyDietPhase)
//             and users/{old}/apps/hub/data/personal {json} (assets/personal-loader.js: `nutrition` = daily goals per profile id, used while
//             the old profile still waits for them (goalsPending); `goals` = weight goal per profile name {start, target, startDate, endDate}).
//             -> U goals/menus {programmes: [the Training programme's phases as Diet phases], backup, using} (engines/diet/programme.js),
//             and the weight goal on U goals/targets {goalWeightKg, dateFrom, dateTo}. The old per-phase recipe menus have no place in
//             the new Diet (its phases carry numbers only): not copied, listed as a gap.
const fs = require('fs'), path = require('path'), vm = require('vm');
const { payload } = require('./util');
const { literal } = require('./grocery-code');
const ROOT = path.join(__dirname, '..', '..');
const PLAN_DOC = 'apps/hub/data/plan';
const SKIN_CODE = path.join(ROOT, 'assets', 'skin-plan.js'), SKIN_TEMPLATE_START = '2026-10-01', SKIN_DAYS = 200;
const cap = (n) => n.charAt(0).toUpperCase() + n.slice(1);
const addDays = (d, n) => { const t = new Date(d + 'T12:00:00Z'); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };
const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30) || 'step';

function convertTrainingPlan(docs, ctx, s) {
  const raw = docs[PLAN_DOC]; if (!raw || typeof raw.json !== 'string') return;
  let plan; try { plan = JSON.parse(raw.json); } catch { s.report('trainingPlanUnreadable'); return; }
  const uid = ctx.uidOf((plan.diet || {}).profileId) || ctx.pivot;
  s.put('users/' + uid + '/trainingPlan/plan', uid, uid, { json: raw.json, v: plan.v || 1 }, PLAN_DOC);
}

// the old app's skin plan code, run read-only: { sectionsFor(profile, date), details(profile, date, section), setStart(start) }
function oldSkinPlan(file = SKIN_CODE) {
  const ctx = vm.createContext({ window: {}, Date, Math, JSON, Object, Array, String, Number, isFinite });
  vm.runInContext(fs.readFileSync(file, 'utf8'), ctx, { timeout: 2000 });
  return ctx.window.SkinPlan;
}
// the old programme's months as the new engine's phases (engines/skin/programme.js), read from the old app's code as plain data
function oldProgramme(file, report) {
  let months, fields;
  try { const src = fs.readFileSync(file || path.join(ROOT, 'apps', 'skin.html'), 'utf8'); months = literal(src, 'SKIN_MONTHS_TEMPLATE'); fields = literal(src, 'SKIN_TRACKING_FIELDS'); } catch { report('skinProgrammeNotFound'); return []; }
  let next = SKIN_TEMPLATE_START;
  return months.map((m) => {
    const [from, to] = m.range, days = Math.round((Date.parse(to) - Date.parse(from)) / 86400000) + 1;
    if (from !== next) report('skinProgrammeGap'); next = addDays(to, 1);
    return { key: m.key, name: m.name, days, objective: m.objective || '', fields: fields[m.key] || [] };
  });
}
// the old keys are "date:<month name> review — ..."; a ticked one marks that phase's review, anything else is kept as a milestone of its own
function oldMilestones(log, programme) {
  const done = {}, own = [];
  for (const [key, on] of Object.entries(log || {})) {
    const m = /^(\d{4}-\d{2}-\d{2}):(.+)$/.exec(key); if (!m || !on) continue;
    const p = programme.find((x) => m[2].startsWith(x.name + ' review'));
    if (p) done['review-' + p.key] = m[1]; else { const id = 'ms-old-' + (own.length + 1); own.push({ id, date: m[1], text: m[2] }); done[id] = m[1]; }
  }
  return { done, own };
}
function convertSkinPlan(docs, ctx, s, file) {
  const SP = oldSkinPlan(file); if (!SP) return;
  for (const name of Object.keys(ctx.people || {})) {
    const uid = ctx.people[name], P = cap(name);
    const psKey = Object.keys(docs).find((p) => p.toLowerCase() === 'skin-profiles/' + name + '/data/programstart'), ps = psKey ? payload(docs[psKey]) : null;
    const start = (ps && typeof ps === 'object' ? ps.startDate : ps) || SKIN_TEMPLATE_START;
    SP.setStart(null);                                                                     // template days; the new engine shifts by start - templateStart
    const sections = {}, days = [];
    for (let i = 0; i < SKIN_DAYS; i++) {
      const d = addDays(SKIN_TEMPLATE_START, i); days.push(d);
      for (const sec of SP.sectionsFor(P, d) || []) {
        const R = sections[sec.key] = sections[sec.key] || { label: sec.label, steps: {} };
        for (const st of SP.details(P, d, sec.key) || []) { const k = st.text; const x = R.steps[k] = R.steps[k] || { text: st.text, qty: st.qty, product: st.product, dates: [] }; x.dates.push(d); }
      }
    }
    if (!Object.keys(sections).length) continue;
    const routines = Object.entries(sections).map(([key, R], ri) => {
      const taken = new Set(), slot = /^am$/.test(key) ? 'am' : 'pm';
      return { id: key, name: R.label, slot, time: slot === 'am' ? '07:00' : '21:30', steps: Object.values(R.steps).map((x) => {
        let id = key + '-' + slug(x.text), n = 1; while (taken.has(id)) id = key + '-' + slug(x.text) + '-' + ++n; taken.add(id);
        return { id, name: x.text, kind: 'step', seconds: 30, amount: x.qty || '', how: '', product: x.product || '', freq: x.dates.length === days.length ? { t: 'daily' } : { t: 'dates', dates: x.dates } };
      }), order: ri };
    });
    const doc = (n) => { const k = Object.keys(docs).find((p) => p.toLowerCase() === ('skin-profiles/' + name + '/data/' + n).toLowerCase()); return (k && payload(docs[k])) || {}; };
    const ticked = doc('milestoneLog'), phased = routines.some((r) => r.steps.some((x) => x.freq.t === 'dates')) || Object.keys(ticked).length > 0 || Object.keys(doc('monthReviews')).length > 0;
    const programme = phased ? oldProgramme(ctx.skinAppFile, (k) => s.report(k)) : [], M = oldMilestones(ticked, programme);
    let next = start; const phases = programme.map((p) => { const from = next, to = addDays(from, p.days - 1); next = addDays(to, 1); return { key: p.key, from, to }; });
    const plan = { v: 1, start, templateStart: SKIN_TEMPLATE_START, goal: null, routines, phases };
    if (programme.length) plan.programme = programme;
    if (M.own.length) plan.milestones = M.own; if (Object.keys(M.done).length) plan.milestoneDone = M.done;
    s.put('users/' + uid + '/skinPlan/plan', uid, uid, { json: JSON.stringify(plan) }, 'code:assets/skin-plan.js#' + P);
  }
}
const PERSONAL_DOC = 'apps/hub/data/personal', DIET_PROG = 'training-plan';
const parseJson = (d) => { if (!d || typeof d.json !== 'string') return null; try { return JSON.parse(d.json); } catch { return null; } };
// the old Diet state with each waiting profile's goals filled from the private values, as old diet.html adoptPersonalGoals does on open
function withPersonalGoals(docs) {
  const SK = 'apps/nourish-diet-v2/data/state', st = payload(docs[SK]), n = (parseJson(docs[PERSONAL_DOC]) || {}).nutrition;
  if (!st || !st.profiles || !n) return docs;
  let ch = false; const profiles = { ...st.profiles };
  for (const id of Object.keys(profiles)) { const p = profiles[id]; if (p && p.goalsPending && n[id]) { profiles[id] = { ...p, goals: JSON.parse(JSON.stringify(n[id])) }; delete profiles[id].goalsPending; ch = true; } }
  if (!ch) return docs;
  const raw = docs[SK], next = { ...st, profiles };
  return { ...docs, [SK]: raw && typeof raw.json === 'string' ? { ...raw, json: JSON.stringify(next) } : next };
}
const dietPhase = (p) => ({ id: 'phase' + p.n, name: String(p.name || 'Phase ' + p.n).slice(0, 60), from: p.start, to: p.end, kcal: p.cal, protein: p.protein, carbs: p.carbs == null ? null : p.carbs, fat: p.fat == null ? null : p.fat });
function convertDietPlan(docs, ctx, s) {
  const personal = parseJson(docs[PERSONAL_DOC]) || {}, st = payload(docs['apps/nourish-diet-v2/data/state']) || {};
  for (const name of Object.keys(personal.goals || {})) {
    const g = personal.goals[name], uid = ctx.uidOf(name); if (!uid || !g || typeof g.target !== 'number') continue;
    const t = s.out['users/' + uid + '/goals/targets']; if (!t) { s.report('weightGoalWithoutTargets'); continue; }
    Object.assign(t, { goalWeightKg: g.target, dateFrom: g.startDate || null, dateTo: g.endDate || null });
  }
  const plan = parseJson(docs[PLAN_DOC]); if (!plan || !Array.isArray(plan.phases)) return;
  const phases = plan.phases.filter((p) => typeof p.cal === 'number' && typeof p.protein === 'number').map(dietPhase); if (!phases.length) return;
  const pid = (plan.diet || {}).profileId, uid = ctx.uidOf(pid) || ctx.pivot;
  // the old plan line's phase weight ranges (a from-to weight written as text) become checkpoints on the weight goal (the Insights weight chart)
  const checkpoints = plan.phases.map((p) => { const m = /([\d.]+)\s*[–-]\s*([\d.]+)/.exec(p.weight || ''); return m && p.end ? { date: p.end, lo: +m[1], hi: +m[2] } : null; }).filter(Boolean);
  const goal = s.out['users/' + uid + '/goals/targets'];
  if (goal && goal.goalWeightKg && checkpoints.length) goal.checkpoints = checkpoints;
  const bg = ((st.bMenuBackup || {}).goals) || null, using = st.bPhaseApplied != null;
  s.put('users/' + uid + '/goals/menus', uid, uid, {
    programmes: [{ id: DIET_PROG, name: 'Training programme', link: { app: 'training', id: 'plan' }, phases }],
    backup: using && bg && typeof bg.calories === 'number' ? { kcal: bg.calories, protein: bg.protein, carbs: bg.carbs, fat: bg.fat } : null,
    using: using ? DIET_PROG : null }, PLAN_DOC + '#diet');
}

module.exports = { withPersonalGoals, convertDietPlan, PERSONAL_DOC, DIET_PROG, convertTrainingPlan, convertSkinPlan, oldSkinPlan, PLAN_DOC, SKIN_TEMPLATE_START, SKIN_DAYS };
