// Setup, targets, the weekly check and the faster-pace record, on the store. Records live in `goals` (fixed ids setup, targets, pace, proposal).
// The safety-screen answers are used once and never stored; only the resulting mode (with version and date) is kept, on the device (kv).
import { RULES } from './config.js';
import { ageOf, computeTargets, restingEnergy } from './targets.js';
import { paceLimits, calorieFloor } from './limits.js';
import { weeklyCheck } from './adaptive.js';
import { confirmFaster, emptyPace, fasterToday, returnToRecommended, answerWeekly as answerWeeklyState, cardShown } from './pace-state.js';
import { totals } from './diary.js';
import { loadState, plain } from './engine-state.js';
import { GOALS_IDS as ID, DEVICE_KEY } from './keys.js';
import { addDays } from '../time/civil.js';

export const SAFETY_VERSION = 1;
export function createSetup({ store, today, kv, emit, appVersion = '', textVersion = 'draft-1' }) {   // (undefined from the caller falls back to these)
  const rec = (id, o) => store.get({ kind: 'goals', id, owner: o && o.owner }, o && o.owner ? { source: 'server' } : {});
  const put = (id, data) => store.create('goals', plain(data), { id });   // records read back carry the store's stamps: not written again
  const memMode = { v: null };
  const setMode = async (mode) => { const v = { mode, version: SAFETY_VERSION, date: today() }; memMode.v = v; if (kv) { try { await kv.set(DEVICE_KEY, v); } catch { /* memory copy stays */ } } return v; };
  const getMode = async () => { if (kv) { try { const v = await kv.get(DEVICE_KEY); if (v) return v; } catch { /* fall through */ } } return memMode.v; };

  // "Before we start": year of birth + the tick boxes. Returns the mode; the ticks are not kept.
  async function screen({ birthYear, birthdate, flags = {} }) {
    const age = ageOf({ birthYear, birthdate }, today()), any = !!(flags.pregnant || flags.condition || flags.eatingDisorder);
    const mode = age == null ? 'needsInfo' : age < RULES.minAge ? 'blocked' : any ? 'logOnly' : 'targets';
    if (mode !== 'needsInfo') await setMode(mode);
    return { mode, support: !!flags.eatingDisorder, showTotals: !flags.eatingDisorder };
  }
  const compute = (answers) => computeTargets(answers, today());

  async function save(a) {
    const t = compute(a);
    if (t.mode !== 'targets') { if (t.mode !== 'needsInfo') await setMode(t.mode); return { saved: false, mode: t.mode, result: t }; }
    if (t.needs.includes('highProtein') && !a.ackProtein) return { saved: false, mode: 'targets', needs: ['highProtein'], result: t };
    await setMode('targets');
    const first = a.birthYear || (a.birthdate ? +a.birthdate.slice(0, 4) : null);    // the year only, never the birth date
    await put(ID.setup, { ver: 1, birthYear: first, heightCm: a.heightCm, sex: a.sex, activity: a.activity || RULES.defaultActivity, goal: t.goal, goalWeightKg: t.goalWeightKg, paceKgWeek: t.pace, proteinRule: t.proteinRule, proteinGPerKg: t.proteinGPerKg, startWeightKg: a.weightKg, startedOn: today() });
    await put(ID.targets, { kcal: t.kcal, protein: t.protein, carbs: t.carbs, fat: t.fat, floor: t.floor, goal: t.goal, pace: t.pace, burn: t.burn, bmr: t.bmr, factor: t.factor, offset: t.offset, goalWeightKg: t.goalWeightKg, proteinRule: t.proteinRule, gPerKg: t.proteinGPerKg, dateFrom: t.dateRange ? t.dateRange.from : null, dateTo: t.dateRange ? t.dateRange.to : null, computedOn: today(), fasterOn: t.fasterOn });
    const cur = (await rec(ID.pace)) || emptyPace();
    if (t.fasterOn) { const c = confirmFaster(cur, { pace: t.pace, today: today(), limits: t.limits, appVersion, textVersion }); if (c.ok) await put(ID.pace, c.state); }
    else if (cur.pace != null) await put(ID.pace, returnToRecommended(cur, { today: today(), reason: 'chosen' }));
    emit('nutrition.goalsChanged', {});
    return { saved: true, mode: 'targets', result: t };
  }
  const targets = () => rec(ID.targets);

  // ---- the weekly check ----
  async function inputs() {
    const [tg, pc, { me, S }] = [await rec(ID.targets), (await rec(ID.pace)) || emptyPace(), await loadState(store, { today: today() })];
    const from = addDays(today(), -13), cks = await store.query('checkins', [['date', '>=', from]]);
    const weights = cks.filter((c) => c.weight > 0).map((c) => ({ date: c.date || c.id, kg: +c.weight }));
    const intake = []; for (let i = 13; i >= 0; i--) { const d = addDays(today(), -i); intake.push({ date: d, kcal: Math.round(totals(S, me, d, today()).calories) }); }
    return { tg, pc, weights, intake };
  }
  const weekly = {
    async check() {
      const { tg, weights, intake } = await inputs(); if (!tg) return { status: 'noTargets' };
      const old = await rec(ID.proposal);
      const r = weeklyCheck({ today: today(), goal: tg.goal, pace: tg.pace, kcal: tg.kcal, floor: tg.floor, weights, intake, kgToGo: Math.max(0, (weights.length ? weights[weights.length - 1].kg : 0) - tg.goalWeightKg), lastW7: old && old.w7On || null, capKgWeek: tg.goal === 'lose' ? paceCapFor(weights, tg) : null });
      await put(ID.proposal, { ...r, laterRange: r.laterRange || null, createdOn: today(), state: 'open', w7On: r.w7 ? today() : (old && old.w7On) || null });
      return r;
    },
    // The only way a target changes: the person accepts the open proposal. Never below the floor.
    async accept() {
      const p = await rec(ID.proposal), tg = await rec(ID.targets);
      if (!p || p.state !== 'open' || p.status !== 'propose' || !tg) return { accepted: false };
      if (p.proposed < tg.floor) return { accepted: false, reason: 'floor' };
      const prot = tg.protein, fat = Math.round(RULES.fatShare * p.proposed / RULES.kcalPerG.fat), carbs = Math.max(0, Math.round((p.proposed - RULES.kcalPerG.protein * prot - RULES.kcalPerG.fat * fat) / RULES.kcalPerG.carbs));
      await put(ID.targets, { ...tg, kcal: p.proposed, fat, carbs, offset: tg.burn - p.proposed, adaptedOn: today() }); await put(ID.proposal, { ...p, state: 'accepted' });
      emit('nutrition.goalsChanged', {}); return { accepted: true, kcal: p.proposed };
    },
    async keep() { const p = await rec(ID.proposal); if (p) await put(ID.proposal, { ...p, state: 'kept' }); return { kept: !!p }; },
    open: async () => { const p = await rec(ID.proposal); return p && p.state === 'open' ? p : null; },
  };
  // hard pace cap now: the faster zone's maximum for the current weight (C 2.6.2), else the recommended maximum
  function paceCapFor(weights, tg) { const kg = weights.length ? weights[weights.length - 1].kg : null; if (!kg) return null; return RULES.pace.fasterAbsoluteKgPerWeek && Math.min(kg * RULES.pace.fasterPctPerWeek / 100, RULES.pace.fasterAbsoluteKgPerWeek); }

  // ---- the faster-pace record ----
  async function limitsNow() {
    const [su, tg] = [await rec(ID.setup), await rec(ID.targets)]; if (!su || !tg) return null;
    const cks = await store.query('checkins', [['date', '>=', addDays(today(), -60)]]), w = cks.filter((c) => c.weight > 0).sort((a, b) => ((a.date || a.id) < (b.date || b.id) ? -1 : 1)), kg = w.length ? +w[w.length - 1].weight : su.startWeightKg;
    return { limits: paceLimits({ weightKg: kg, heightCm: su.heightCm, flags: false, goalWeightKg: su.goal === 'lose' ? su.goalWeightKg : null }), tg, kg };
  }
  const pace = {
    async today({ overCap = false } = {}) {
      const st = (await rec(ID.pace)) || emptyPace(), l = await limitsNow();
      const r = fasterToday(st, { today: today(), limits: l && l.limits, overCap, floor: l && l.tg.floor });
      if (r.changed) await put(ID.pace, r.state);
      return r;
    },
    async confirm(p) { const st = (await rec(ID.pace)) || emptyPace(), l = await limitsNow(); if (!l) return { ok: false, reason: 'noSetup' }; const c = confirmFaster(st, { pace: p, today: today(), limits: l.limits, appVersion, textVersion }); if (c.ok) { await put(ID.pace, c.state); emit('nutrition.goalsChanged', {}); } return c; },
    async returnNow() { const st = (await rec(ID.pace)) || emptyPace(); await put(ID.pace, returnToRecommended(st, { today: today(), reason: 'chosen' })); emit('nutrition.goalsChanged', {}); return { ok: true }; },
    async answerWeekly(yes) { const st = (await rec(ID.pace)) || emptyPace(); await put(ID.pace, answerWeeklyState(st, { yes, today: today() })); return { returned: !!yes }; },
    async cardShown() { const st = (await rec(ID.pace)) || emptyPace(); await put(ID.pace, cardShown(st, today())); },
  };
  // the allergy answer (required) and the likes profile: fixed records in `goals`
  // `share` (default yes): household members may read this list, and only this list. `of(uid)` reads another person's list for Cook together: {hidden: true} when they keep it private or the rules refuse.
  const allergies = { get: async () => (await rec(ID.allergies)) || null, set: async (a) => { await put(ID.allergies, { answered: !!a.answered, none: !!a.none, items: a.items || [], share: a.share !== false }); emit('nutrition.goalsChanged', {}); },
    async of(uid) { try { const r = await rec(ID.allergies, { owner: uid }); if (!r || r.share === false) return { hidden: true }; return { answered: !!r.answered, none: !!r.none, items: (r.items || []).map((i) => ({ key: i.key, strength: i.strength })), share: true }; } catch { return { hidden: true }; } } };
  // habits (the person's own list and the day ticks) and the one pinned food: records in `goals`, so they sync and follow the person across devices
  const habits = { get: async () => (await rec(ID.habits)) || { list: [], log: {} }, set: (h) => { const keep = Object.keys(h.log || {}).sort().slice(-120), log = {}; keep.forEach((k) => { log[k] = h.log[k]; }); return put(ID.habits, { list: h.list || [], log }); } };
  const pin = { get: async () => ((await rec(ID.pin)) || {}).foodId || null, set: (foodId) => put(ID.pin, { foodId: foodId || null }) };
  const prefs = { get: async () => (await rec(ID.prefs)) || null, set: (p) => put(ID.prefs, p) };
  return { screen, compute, save, targets, weekly, pace, allergies, prefs, habits, pin, mode: getMode, rec, put, restingEnergy, calorieFloor };
}
