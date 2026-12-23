// The Skin engine: a routine anyone builds, ticks with stock, expiry, products, nightly and weekly check-ins, the adaptive routine, the photo vault, the clash check, the trigger
// finder. It reads and writes through data/store (kinds skinPlan, skinDone, skinProducts, skinTracking, skinCheckins, skinReviews; photos in skinPhotos once that kind exists, else
// sealed inside skinPlan), announces on core/bus, and gives every change an Undo. Pure logic is in the sibling modules; this file only reads, writes and announces.
// Records never use the store's reserved fields (v, owner, deleted...): maps that may hold odd keys are JSON strings. Ids: step ids are [a-z0-9_-] only.
import { kindInfo } from '../../data/kinds.js';
import { addDays, daysBetween } from './civil.js';
import * as R from './routine.js';
import * as G from './progress.js';
import * as S from './stock.js';
import * as X from './expiry.js';
import * as T from './tracking.js';
import * as P from './programme.js';
import * as C from './clash.js';
import * as A from './adapt.js';
import * as Sh from './share.js';
import * as B from './backup.js';
import * as St from './starters.js';
import * as L from './layer.js';
import { whatsMissing } from './missing.js';
import * as Tips from './tips.js';
import { createExtras } from './engine-more.js';
import { createCommunity } from './community.js';
import { createProgress } from './engine-progress.js';

export { tableFrom } from './clash.js';      // the shell loads the engine and its clash table in one go
export const KEEP_DAYS = 62, LEDGER_DAYS = 62, OVER_DAYS = 60, UNDO_MAX = 30;
const safeId = (s) => String(s).toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'x';
export const stepId = (name, taken = []) => { let b = safeId(name), id = b, n = 2; while (taken.includes(id)) id = b + '-' + n++; return id; };

// deps: {store, bus, today: () => 'YYYY-MM-DD', now, kv (device store), uid, table (the clash table, from clash.tableFrom), keystore?, storage?, services?, io?: {grocery, schedule, reminders, training, inventory}}
export function createSkin({ store, bus, today, now = Date.now, kv, uid = () => 'me', table, keystore = null, page = null, storage = null, services = null, io = {}, crop = null, community = null }) {
  // only events in the bus catalogue are sent; the others (skin.planChanged, skin.nightSaved...) are counted in E.unsent until the catalogue has them (see README, Questions)
  const CATALOGUED = ['skin.stepTicked', 'skin.productLow', 'skin.reviewSaved'], unsent = {};
  const emit = (type, data) => { if (!bus) return; if (CATALOGUED.includes(type)) bus.emit(type, data); else unsent[type] = (unsent[type] || 0) + 1; };
  const E = { table, services, unsent };
  const memo = { plan: null, settings: null, products: null, ledger: null, over: null }, undoStack = [];
  const own = (a) => (a.length > UNDO_MAX ? a.splice(0, a.length - UNDO_MAX) : a);
  const pushUndo = (label, fn) => { undoStack.push({ label, fn }); own(undoStack); };
  E.undo = async () => { const u = undoStack.pop(); if (!u) return null; await u.fn(); await E.reload(); return u.label; };
  E.canUndo = () => undoStack.length > 0;

  // ---- documents in skinPlan: 'plan', 'settings', 'ledger', 'over' (json strings) ----
  const readDoc = async (id) => { const r = await store.get({ kind: 'skinPlan', id }); return r && r.json ? JSON.parse(r.json) : null; };
  async function writeDoc(id, obj) { const json = JSON.stringify(obj), r = await store.get({ kind: 'skinPlan', id }); if (r) await store.update({ kind: 'skinPlan', id }, { json }); else await store.create('skinPlan', { json }, { id }); }
  const DEFAULT_SETTINGS = { reminders: { am: '07:00', pm: '21:30' }, followDay: true, nudgeDay: 1, photoRemind: true, cycle: false, cycleConsentAt: null, partnerLevel: 'none', place: null, deviceOnlyPhotos: false, aiPhotos: false, doctorLineSeen: false, safetyAck: null, units: 'ml' };
  E.load = async () => {
    memo.plan = (await readDoc('plan')) || St.blank(); memo.settings = { ...DEFAULT_SETTINGS, ...((await readDoc('settings')) || {}) };
    memo.ledger = (await readDoc('ledger')) || { entries: {}, folded: {} }; memo.over = (await readDoc('over')) || { byDate: {} };
    memo.products = (await store.query('skinProducts', [])).map((p) => ({ ...p, id: p.id }));
    return E;
  };
  E.reload = E.load;
  const ensure = async () => { if (!memo.plan) await E.load(); };
  E.plan = async () => { await ensure(); return memo.plan; };
  E.settings = async () => { await ensure(); return memo.settings; };
  E.savePlan = async (plan, label = 'Routine changed') => { await ensure(); const before = JSON.parse(JSON.stringify(memo.plan)); memo.plan = plan; await writeDoc('plan', plan); pushUndo(label, async () => { memo.plan = before; await writeDoc('plan', before); }); emit('skin.planChanged', {}); return plan; };
  E.setSettings = async (patch) => { await ensure(); const before = { ...memo.settings }; memo.settings = { ...memo.settings, ...patch }; await writeDoc('settings', memo.settings); pushUndo('Setting changed', async () => { memo.settings = before; await writeDoc('settings', before); }); return memo.settings; };
  E.startFrom = async (goal) => { await ensure(); const plan = St.build(goal, { start: today() }); await E.savePlan(plan, 'Routine started'); return plan; };

  // ---- the routine: edit steps, sections ----
  E.addStep = async (routineId, step) => {
    await ensure(); const plan = JSON.parse(JSON.stringify(memo.plan)), r = plan.routines.find((x) => x.id === routineId); if (!r) return null;
    const id = routineId + '-' + stepId(step.name, r.steps.map((s) => s.id.replace(routineId + '-', ''))); const s = { seconds: 30, ...step, id }; r.steps.push(s); await E.savePlan(plan, 'Step added'); return s;
  };
  E.updateStep = async (routineId, id, patch) => { await ensure(); const plan = JSON.parse(JSON.stringify(memo.plan)), r = plan.routines.find((x) => x.id === routineId), s = r && r.steps.find((x) => x.id === id); if (!s) return null; Object.assign(s, patch); await E.savePlan(plan, 'Step changed'); return s; };
  E.removeStep = async (routineId, id) => { await ensure(); const plan = JSON.parse(JSON.stringify(memo.plan)), r = plan.routines.find((x) => x.id === routineId); if (!r) return false; r.steps = r.steps.filter((s) => s.id !== id); await E.savePlan(plan, 'Step removed'); return true; };
  // the usual layering for one routine (layer.js): what would move, and the one change that puts it in that order, with Undo
  E.layerOf = (routineId) => { const r = memo.plan && memo.plan.routines.find((x) => x.id === routineId); return r ? L.layerOrder(r.steps) : { order: [], changed: false, moved: [] }; };
  E.orderSteps = async (routineId) => { await ensure(); const plan = JSON.parse(JSON.stringify(memo.plan)), r = plan.routines.find((x) => x.id === routineId); if (!r) return false; const o = L.layerOrder(r.steps); if (!o.changed) return false; const by = new Map(r.steps.map((x) => [x.id, x])); r.steps = o.order.map((id) => by.get(id)); await E.savePlan(plan, 'Steps put in the usual order'); return true; };
  E.moveStep = async (routineId, id, toIndex) => { await ensure(); const plan = JSON.parse(JSON.stringify(memo.plan)), r = plan.routines.find((x) => x.id === routineId); if (!r) return false; const i = r.steps.findIndex((s) => s.id === id); if (i < 0) return false; const [s] = r.steps.splice(i, 1); r.steps.splice(Math.max(0, Math.min(r.steps.length, toIndex)), 0, s); await E.savePlan(plan, 'Steps reordered'); return true; };
  E.addRoutine = async ({ name, slot = 'custom', time = '' }) => { await ensure(); const plan = JSON.parse(JSON.stringify(memo.plan)), id = stepId(name, plan.routines.map((r) => r.id)); plan.routines.push({ id, name, slot, time, steps: [] }); await E.savePlan(plan, 'Routine added'); return id; };
  E.removeRoutine = async (id) => { await ensure(); const plan = JSON.parse(JSON.stringify(memo.plan)); plan.routines = plan.routines.filter((r) => r.id !== id); return E.savePlan(plan, 'Routine removed'); };
  E.programme = async () => { await ensure(); const p = memo.plan; return p.start && p.programme ? P.layout(p.start, p.programme) : []; };
  E.setProgramme = async (phases) => { await ensure(); const plan = JSON.parse(JSON.stringify(memo.plan)); plan.programme = phases; plan.start = plan.start || today(); plan.templateStart = plan.templateStart || plan.start; plan.phases = P.layout(plan.start, phases).map((x) => ({ key: x.key, from: x.from, to: x.to })); return E.savePlan(plan, 'Programme saved'); };

  // ---- the day: sections with ticks, the day's changes, completion ----
  async function doneLog(from, to) {
    const recs = await store.query('skinDone', [['date', '>=', from], ['date', '<=', to]]), log = {};
    for (const r of recs) for (const k of Object.keys(r.steps || {})) if (r.steps[k] && r.steps[k].done) log[r.date + ':' + k] = true;
    return log;
  }
  const overOf = (date) => (memo.over.byDate || {})[date] || {};
  E.log = async (from, to) => { await ensure(); return doneLog(from, to); };
  E.sections = async (date) => { await ensure(); return R.sectionsFor(memo.plan, date, overOf(date)); };
  const keysFor = (date) => { const s = R.sectionsFor(memo.plan, date, overOf(date)); return s.length ? R.keysOf(date, s) : null; };
  E.day = async (date = today()) => {
    await ensure(); const log = await doneLog(date, date), secs = R.sectionsFor(memo.plan, date, overOf(date)), cur = G.completion(keysFor, date, log);
    const sections = secs.map((s) => ({ ...s, steps: s.steps.map((st) => ({ ...st, done: !!log[R.stepKey(date, s.key, st.id)], note: R.dueNote(st, date, memo.plan, today()), productName: S.productName(prod(st.product), st.name), stockPct: st.product && prod(st.product) ? S.pct(stateOf(), st.product) : null })), minutes: R.sectionMinutes(s) }));
    return { date, sections, completion: cur, over: overOf(date) };
  };
  const prod = (id) => memo.products.find((p) => p.id === id) || null;
  const stateOf = () => Object.fromEntries(memo.products.map((p) => [p.id, { capacity: p.capacity, remaining: p.remaining, refills: p.refills || 0 }]));
  E.stats = async (date = today()) => {
    await ensure(); const from = addDays(date, -400), log = await doneLog(from, date), plan = memo.plan, laid = plan.programme && plan.start ? P.layout(plan.start, plan.programme) : [];
    const range = laid.length ? G.scanRange(laid[0].from, laid[laid.length - 1].to, date) : [addDays(date, -90), date];
    const streak = G.streak(keysFor, log, date), cur = G.completion(keysFor, date, log);
    // the live app's streak is 0 until today is finished; the screens show the run through yesterday meanwhile (the approved mockup's rule), so a day in progress does not read as a broken streak
    return { streak, streakShown: cur.total > 0 && cur.pct === 100 ? streak : G.streak(keysFor, log, addDays(date, -1)), best: G.bestStreak(keysFor, log, range), daysComplete: G.completeDays(keysFor, log, range), days90: G.completeDays(keysFor, log, [addDays(date, -89), date]), today: G.completion(keysFor, date, log), heat: G.heat(keysFor, log, date, 56), consistency: G.averagePct(keysFor, log, range), range };
  };
  // tick or untick one step: the day's record, the product's stock and the ledger, the opening date; one Undo (the toast's)
  E.tick = async (date, sectionKey, id, on) => {
    await ensure(); const sec = R.sectionsFor(memo.plan, date, overOf(date)).find((s) => s.key === sectionKey), step = sec && sec.steps.find((s) => s.id === id); if (!step || !step.due && on) return { changed: false };
    const key = R.stepKey(date, sectionKey, id), rec = await store.get({ kind: 'skinDone', id: date }), had = !!(rec && rec.steps && rec.steps[sectionKey + ':' + id] && rec.steps[sectionKey + ':' + id].done);
    if (!!on === had) return { changed: false };
    const steps = { ...((rec && rec.steps) || {}) }; if (on) steps[sectionKey + ':' + id] = { done: true, at: now() }; else delete steps[sectionKey + ':' + id];
    if (rec) await store.update({ kind: 'skinDone', id: date }, { steps }); else await store.create('skinDone', { date, steps }, { id: date });
    const p = step.product ? prod(step.product) : null; let low = null;
    if (p) {
      const st = { state: stateOf(), ledger: memo.ledger.entries, log: { [key]: !on } }, before = st.state[p.id].remaining;
      S.setStep(st, key, { product: p.id, weight: step.weight }, !!on); const after = st.state[p.id].remaining, patch = { remaining: after };
      if (on && !p.opened) patch.opened = date;
      await store.update({ kind: 'skinProducts', id: p.id }, patch); Object.assign(p, patch); await writeDoc('ledger', memo.ledger);
      if (before > (S.BUY_SOON / 100) * p.capacity && after <= (S.BUY_SOON / 100) * p.capacity) { low = p; emit('skin.productLow', { skinProductId: p.id }); }
    }
    emit('skin.stepTicked', { date, stepId: id });
    const labelUndo = () => E.tick(date, sectionKey, id, !on);
    return { changed: true, product: p, low, undo: async () => { await labelUndo(); } };
  };
  E.tickAll = async (date, sectionKey, on = true) => {
    await ensure(); const sec = R.sectionsFor(memo.plan, date, overOf(date)).find((s) => s.key === sectionKey); if (!sec) return { changed: 0 }; let n = 0;
    for (const st of sec.steps.filter((s) => s.due)) { const r = await E.tick(date, sectionKey, st.id, on); if (r.changed) n++; }
    return { changed: n, undo: async () => { for (const st of sec.steps.filter((s) => s.due)) await E.tick(date, sectionKey, st.id, !on); } };
  };
  E.nextStep = async (date = today()) => { const d = await E.day(date); for (const s of d.sections) { const n = s.steps.find((x) => x.due && !x.done && !x.optional) || null; if (n) return { section: s, step: n }; } return null; };

  // ---- the day's changes (adaptive) ----
  E.proposals = async (date, { weather = null, training = null } = {}) => { await ensure(); const secs = R.sectionsFor(memo.plan, date, {}), o = overOf(date); return A.propose({ sections: secs, weather, training, table, classesOf: C.classesOf, declined: o.declined || [], accepted: o.accepted || [] }); };
  async function saveOver(date, o) { const before = memo.over.byDate[date]; memo.over.byDate[date] = o; for (const d of Object.keys(memo.over.byDate)) if (daysBetween(d, today()) > OVER_DAYS) delete memo.over.byDate[d]; await writeDoc('over', memo.over); return before; }
  E.accept = async (date, p) => { await ensure(); const before = await saveOver(date, A.apply(overOf(date), p)); pushUndo('Day changed', async () => { await saveOver(date, before || {}); }); return { undo: () => E.undo() }; };
  E.decline = async (date, p) => { await ensure(); const before = await saveOver(date, A.decline(overOf(date), p)); pushUndo('Day changed', async () => { await saveOver(date, before || {}); }); };
  E.undoProposal = async (date, p, all) => { await ensure(); await saveOver(date, A.undo(overOf(date), p, all)); };

  E.table = () => table; E.A = A; E.R = R; E.G = G; E.S = S; E.X = X; E.T = T; E.P = P; E.C = C; E.Sh = Sh; E.B = B; E.St = St; E.Tips = Tips;
  E.helpers = { prod, stateOf, keysFor, doneLog, readDoc, writeDoc, memo, ensure, pushUndo, emit, overOf, saveOver };
  Object.assign(E, createExtras(E, { store, bus, today, now, kv, uid, keystore, page, storage, services, io, whatsMissing, kindInfo, crop }));
  Object.assign(E, createProgress(E, { store, today }));
  E.community = community ? createCommunity({ port: community, now }) : null;      // null: no community here, its buttons are not drawn
  return E;
}
