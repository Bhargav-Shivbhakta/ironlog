// The Water engine on the store and the bus. One `water` record a day (kind water, id = the date: drinks, the day's plan, its goal and total),
// two fixed `waterPlan` records (`settings`, `template`). A change copies the state, runs a pure function from the sibling files, writes only
// the records that differ, then emits water.logged. Reads of the partner's day go through the store (its permit decides what is shared).
import { RULES, DEFAULTS, NEUTRAL_GOAL } from './config.js';
import { addDays, instant } from '../time/civil.js';
import { total, goalFor, streak, series, stats, hourPattern, sipsOf } from './totals.js';
import { fmt } from './units.js';
import { pace } from './pace.js';
import * as P from './plan.js';
import * as S from './sips.js';
import { due, snoozeNext } from './reminders.js';
import { shared } from './partner.js';
import { bonusFor } from './weather-goal.js';
import { applyImport } from './health-import.js';
import { modeOf, MODES, AUTOMATIONS, followShape, replanProposal, goalProposal, eveningNudge } from './automations.js';
import { pantryDelta, trimLedger } from './pantry.js';
import { createWeatherClient, createHealthClient, fail, codeOf } from './adapters.js';

import { SETTING_KEYS, stateFrom } from './read.js';
import { loadOlder } from './older.js';
import { drinkById, sipFields, countedMl, extrasOf, quickDrinks, cleanDrink, drinksOf, OWN_MAX } from './drinks.js';
import { exportData, toCSV, parseBackup } from './backup.js';
import { recap, lowRun } from './recap.js';
const clone = (x) => JSON.parse(JSON.stringify(x));

// deps: {store, bus, today: () => 'YYYY-MM-DD', nowMin: () => minutes since midnight, personalGoal?: () => ml | null, partnerUid?, ids?, call?: (name, payload) => Promise (the server adapters), place?: () => {lat, lon, tz} | null}
export function createWater({ store, bus, today, nowMin, personalGoal = () => null, partnerUid = null, members = null, pantry = null, ids = null, call = null, place = () => null, weatherClient = null, healthClient = null }) {
  let w = null, seq = 0; const snoozed = {}, status = { weather: null, health: null };
  const weatherC = weatherClient || createWeatherClient({ call, enabled: () => !!(w && w.weatherGoal) }), healthC = healthClient || createHealthClient({ call, enabled: () => !!(w && w.healthImport) });
  const newId = ids || (() => 's' + Date.now().toString(36) + (seq++).toString(36));
  const ctx = () => ({ today: today(), now: nowMin(), id: newId });
  const emit = (type, data) => bus && bus.emit(type, data);
  const others = () => (members ? members() : partnerUid ? [{ uid: partnerUid, name: 'Partner' }] : []);
  let ledger = {}, hh = [], pantryChain = Promise.resolve();
  const pend = { weather: null, workoutMin: 0, dismissed: new Set(), applied: [] };
  if (bus && bus.on) bus.on('workout.finished', (e) => { if (e.data && e.data.date === today()) { pend.workoutMin += Math.round((e.data.durationSec || 0) / 60); pend.dismissed.delete('goal'); } });
  if (bus && bus.on) bus.on('day.shapeChanged', (e) => { if (e.data && e.data.wake && e.data.sleep) api.followDay(e.data).catch(() => {}); });
  const mine = () => { if (!w) throw new Error('Water: call load() first'); return w; };

  async function load() {
    const t = today(), from = addDays(t, -RULES.windowDays);
    const [set, tpl, days, led] = await Promise.all([store.get({ kind: 'waterPlan', id: 'settings' }), store.get({ kind: 'waterPlan', id: 'template' }), store.query('water', [['date', '>=', from]]), store.get({ kind: 'waterPlan', id: 'pantryLedger' })]);
    ledger = (led && led.map) || {};
    w = await loadOlder(store, stateFrom({ set, tpl, days, today: t, personalGoal }), t); return w;
  }
  const dayRecord = (n, d) => ({ date: d, sips: n.sips[d] || [], plan: Array.isArray(n.plans[d]) ? n.plans[d] : null, goalMl: n.goals[d] || null, bonusMl: n.bonusDate === d ? n.bonus : 0, totalMl: total(n, d) });
  // run fn on a copy; write what differs; keep the copy
  // a person only viewing someone's Water changes nothing (the screen offers nothing either): guardWrites(() => false) makes every change a no-op
  let canWrite = () => true;
  async function change(fn) {
    if (!canWrite()) return false;
    const before = mine(), n = clone(before), res = fn(n, ctx());
    if (res === false) return null;
    const dates = new Set([...Object.keys(n.sips), ...Object.keys(n.plans), ...Object.keys(n.goals), ...Object.keys(before.sips), ...Object.keys(before.plans)]);
    for (const d of dates) { const a = JSON.stringify(dayRecord(before, d)), b = JSON.stringify(dayRecord(n, d)); if (a !== b) await store.create('water', dayRecord(n, d), { id: d }); }
    if (SETTING_KEYS.some((k) => JSON.stringify(before[k]) !== JSON.stringify(n[k]))) await store.create('waterPlan', Object.fromEntries(SETTING_KEYS.map((k) => [k, n[k]])), { id: 'settings' });
    if (JSON.stringify(before.template) !== JSON.stringify(n.template)) await store.create('waterPlan', { items: n.template }, { id: 'template' });
    w = n; await loadOlder(store, w, today()); return res;
  }
  const goalNow = () => { const x = mine(), t = today(); if (!x.weatherGoal && !pend.workoutMin) return null; const hot = pend.weather && pend.weather.date === t ? pend.weather : {};
    const b = bonusFor({ tempMaxC: hot.tempMaxC, humidityPct: hot.humidityPct, workoutMin: pend.workoutMin }); return goalProposal(x, b, hot.tempMaxC >= 30 ? 'Hot day' : 'You trained'); };
  const setBonus = (bonus) => change((n, t) => { n.bonus = bonus; n.bonusDate = t.today; n.goals[t.today] = n.goal + bonus; });
  async function applyAuto(id, text, fn) { const snap = clone(mine()); const r = await change((n, t) => { fn(n, t); }); if (r === false) return null; pend.applied.push({ id, text, snap }); return { id, text }; }
  const logged = (d) => { emit('water.logged', { date: d, ml: 0, totalMl: total(w, d) }); syncPantry(d); };
  // pantry: take the difference out of the linked product, one at a time; a failure keeps the ledger so the next change retries
  function syncPantry(d) {
    if (!pantry || !w.pantryProduct || d < addDays(today(), -RULES.pantryDays)) return pantryChain;
    pantryChain = pantryChain.then(async () => { const ml = total(w, d), delta = pantryDelta(ledger, d, ml); if (!delta) return;
      try { await pantry.apply(w.pantryProduct, delta, d); ledger = trimLedger({ ...ledger, [d]: ml }); await store.create('waterPlan', { map: ledger }, { id: 'pantryLedger' }); status.pantry = { ok: true }; }
      catch (e) { status.pantry = fail(codeOf(e) === 'unknown' ? 'unavailable' : codeOf(e)); } });
    return pantryChain;
  }

  const api = {
    load, state: mine, ctx, guardWrites: (f) => { canWrite = typeof f === 'function' ? f : () => true; },
    // reads
    total: (d = today()) => total(mine(), d), goal: (d = today()) => goalFor(mine(), d, today()),
    streak: () => streak(mine(), today()), series: (n = 30, end) => series(mine(), today(), n, end), stats,
    pattern: (days = 7) => hourPattern(mine(), Array.from({ length: days }, (_, i) => addDays(today(), -i))),
    pace: (o = {}) => { const t = today(), x = mine(); return pace(x, { total: total(x, t), goal: goalFor(x, t, t), now: nowMin(), isToday: true, paceOn: x.pace !== false, ...o }); },
    plan: (d = today()) => P.planList(mine(), d, ctx()).slice().sort((a, b) => a.time - b.time).map((p) => ({ ...p, ...P.status(mine(), p, d, ctx()) })),
    next: (d = today()) => P.next(mine(), d, ctx()), sips: (d = today()) => sipsOf(mine(), d),
    due: () => due(mine(), ctx(), snoozed),
    // writes
    async add(ml, o = {}) {
      const d = o.date || today(), t = ctx(); let r = null;
      // o.drink: ml is the volume of that drink; what counts as water is stored as the sip's ml (drinks.js)
      await change((n) => { const before = total(n, d), drink = drinkById(n, o.drink); r = S.addSip(n, d, countedMl(drink, ml), o.at === undefined ? (d === t.today ? t.now : null) : o.at, o.plan, o.src, t); Object.assign(r.s, sipFields(drink, ml)); r.reached = S.reached(n, d, t, before); });
      logged(d); return r;
    },
    // ---- drink types ----
    drinks: () => drinksOf(mine()), extras: (d = today()) => extrasOf(sipsOf(mine(), d)), quickDrinks: (n) => quickDrinks(mine(), Array.from({ length: 30 }, (_, i) => addDays(today(), -i)), n),
    low: () => lowRun(series(mine(), today(), 30)),
    async addDrinkType(d) { let out = null; await change((n, t) => { const x = cleanDrink({ ...d, id: 'own-' + t.id() }); if (!x || (n.drinks || []).length >= OWN_MAX) return false; out = x; n.drinks = [...(n.drinks || []), x]; }); return out; },
    async removeDrinkType(id) { let out = null; await change((n) => { out = (n.drinks || []).find((x) => x.id === id) || null; if (!out) return false; n.drinks = n.drinks.filter((x) => x.id !== id); }); return out; },
    // ---- backup, export, the year ----
    // the newest body weight from check-ins (Training and Diet write them), for the suggested goal; null when there is none or it cannot be read
    async workouts28() { try { return (await store.query('workouts', [['date', '>=', addDays(today(), -28)]])).length; } catch { return 0; } },
    async weight() { try { const { latestWeight } = await import('./goal-weight.js'); return latestWeight(await store.query('checkins', [['date', '>=', addDays(today(), -60)]])); } catch { return null; } },
    async exportAll() { return exportData({ settings: Object.fromEntries(SETTING_KEYS.map((k) => [k, mine()[k]])), template: mine().template, days: await store.query('water', []), now: instant(Date.now()) }); },
    async exportCSV() { return toCSV(await api.exportAll()); },
    // only adds: drinks already here (by id) are skipped. One Undo: the returned function
    async importAll(text) {
      const p = parseBackup(text); if (!p.ok) return p;
      const have = new Map((await store.query('water', [])).map((r) => [r.date, r])), before = []; let drinks = 0;
      const write = (rec) => store.create('water', { date: rec.date, sips: rec.sips || [], plan: rec.plan || null, goalMl: rec.goalMl || null, bonusMl: rec.bonusMl || 0, totalMl: (rec.sips || []).reduce((a, s) => a + s.ml, 0) }, { id: rec.date });
      for (const d of p.days) {
        const cur = have.get(d.date), ids = new Set(((cur && cur.sips) || []).map((s) => s.id)), add = d.sips.filter((s) => !ids.has(s.id)); if (!add.length) continue;
        before.push(cur || { date: d.date, sips: [] }); drinks += add.length;
        await write({ ...(cur || d), date: d.date, sips: [...((cur && cur.sips) || []), ...add] });
      }
      await load(); for (const r of before) emit('water.logged', { date: r.date, ml: 0, totalMl: total(w, r.date) });
      return { ok: true, drinks, days: before.length, undo: async () => { for (const r of before) await write(r); await load(); } };
    },
    async year() {
      const y = today().slice(0, 4), days = await store.query('water', [['date', '>=', y + '-01-01']]);
      return { year: +y, ...recap(days.filter((d) => d.date <= today()), (d) => d.goalMl || mine().goal) };
    },
    // "Drank it": the rest of that planned drink. A missed one (or one on a past day) is logged at its planned time, else now; atPlanned overrides
    async drinkPlanned(id, o = {}) {
      const t = ctx(), d = o.date || t.today; let r = null;
      await change((n) => { const p = P.planList(n, d, t).find((z) => z.id === id); if (!p || P.status(n, p, d, t).s === 'done') return false;
        const atPlan = d !== t.today || (o.atPlanned ?? t.now >= p.time + RULES.dueWindowMin), rest = Math.max(RULES.minDrinkMl, p.ml - P.fill(n, p, d)), before = total(n, d); r = S.addSip(n, d, rest, atPlan ? p.time : t.now, p.id, 'plan', t); r.reached = S.reached(n, d, t, before); });
      delete snoozed[id]; if (r) logged(d); return r;
    },
    async untick(id, d = today()) {
      let gone = [];
      await change((n, t) => { const ids = sipsOf(n, d).filter((s) => s.plan === id).map((s) => s.id); if (!ids.length) return false; gone = S.removeSips(n, d, ids, t); });
      if (gone.length) logged(d); return gone;
    },
    // the bell on one planned drink of today
    async toggleRemind(id) { let on = null; await change((n, t) => { const q = P.planList(n, t.today, t).find((z) => z.id === id); if (!q) return false; q.remind = q.remind === false; on = q.remind; P.remember(n, t); }); return on; },
    async remove(idList, d = today()) { let gone = []; await change((n, t) => { gone = S.removeSips(n, d, idList, t); }); logged(d); return gone; },
    async restore(gone, d = today()) { await change((n, t) => { S.restoreSips(n, d, gone, t); }); logged(d); },
    async undoLast(d = today()) { const l = sipsOf(mine(), d); if (!l.length) return null; return (await api.remove([l[l.length - 1].id], d))[0]; },
    async setDayTotal(d, ml) { await change((n, t) => { S.setTotal(n, d, ml, t); n.goals[t.today] = n.goal; }); logged(d); },
    async snooze() { const p = P.next(mine(), today(), ctx()); if (!p) return null; let to = 0; await change((n, t) => { to = snoozeNext(P.planList(n, t.today, t).find((z) => z.id === p.id), n); P.remember(n, t); }); return { id: p.id, time: to }; },
    async skip(id, d = today()) {
      const p = id ? P.planList(mine(), d, ctx()).find((z) => z.id === id) : P.next(mine(), d, ctx()); if (!p) return null;
      await change((n, t) => { const q = P.planList(n, d, t).find((z) => z.id === p.id); q.skipped = !q.skipped; if (d === t.today) P.remember(n, t); }); return { id: p.id, time: p.time, skipped: !p.skipped };
    },
    async autoPlan() { const before = clone(P.planList(mine(), today(), ctx())); let r = null; await change((n, t) => { r = P.autoPlan(n, t); if (!r) return false; }); return r ? { ...r, before } : null; },
    async setPlan(list) { await change((n, t) => { n.plans[t.today] = list; P.remember(n, t); }); },
    async addPlan(time, ml) { let p = null; await change((n, t) => { p = P.addPlanned(n, time, ml, t); }); return p; },
    async removePlan(id) { let r = null; await change((n, t) => { r = P.removePlanned(n, id, t); if (!r) return false; }); return r; },
    async restorePlan(p, i) { await change((n, t) => { P.planList(n, t.today, t); (n.plans[t.today] = n.plans[t.today] || []).splice(i, 0, p); P.remember(n, t); }); },
    async set(patch) {
      await change((n, t) => {
        const clamp = (v, lo, hi, dflt) => Math.max(lo, Math.min(hi, Math.round(Number(v)) || dflt));
        for (const k of Object.keys(patch)) if (SETTING_KEYS.includes(k)) n[k] = patch[k];
        n.unit = n.unit === 'oz' ? 'oz' : 'ml'; n.goal = clamp(n.goal, RULES.goalMin, RULES.goalMax, NEUTRAL_GOAL);
        if ('snooze' in patch) n.snooze = clamp(n.snooze, 1, RULES.snoozeMax, DEFAULTS.snooze);
        if ('cafLimit' in patch) n.cafLimit = Math.max(0, Math.min(2000, Math.round(Number(n.cafLimit)) || 0));
        if ('challengeDays' in patch) n.challengeDays = clamp(n.challengeDays, 1, 7, DEFAULTS.challengeDays);
        if ('every' in patch) n.every = clamp(n.every, 1, RULES.everyMax, DEFAULTS.every);
        if (patch.repeat) P.remember(n, t);
      });
    },
    // the live Reset: every setting back to its default and the goal to the person's own; drinks and plans stay
    async reset() { await change((n) => { for (const k of SETTING_KEYS) n[k] = k in DEFAULTS ? clone(DEFAULTS[k]) : n[k]; const g = Number(personalGoal()); n.goal = g > 0 ? g : NEUTRAL_GOAL; }); },
    // undo of any change: the state before it, written back; days read after the snapshot (older than it) are left as they are
    snapshot: () => clone(mine()),
    async revert(snap) {
      await change((n) => {
        for (const k of ['sips', 'plans', 'goals', 'log']) n[k] = { ...Object.fromEntries(Object.entries(n[k]).filter(([d]) => d < snap.from)), ...clone(snap[k]) };
        for (const k of ['template', 'bonus', 'bonusDate', ...SETTING_KEYS]) n[k] = clone(snap[k]);
      }); logged(today());
    },
    // Snooze as live: the reminder and its banner stay quiet for `w.snooze` minutes (in memory); the drink keeps its time. unsnooze = Undo
    snoozeReminder: (id, minutes = mine().snooze) => { snoozed[id] = ctx().now + minutes; return minutes; },
    unsnooze: (id) => { delete snoozed[id]; },
    // the partner's day (read through the store: nothing comes back if it is not shared); null = not shared
    // household: every other member's day through the store (its permit decides; nothing comes back for a member who has not shared water)
    async partnerDay(d = today(), uid) {
      const m = uid ? { uid } : others()[0]; if (!m) return null;
      const r = await store.get({ kind: 'water', id: d, owner: m.uid }, { owner: m.uid, source: 'server' }).catch(() => null);
      return r ? { ml: Number(r.totalMl) || 0, goal: Number(r.goalMl) || 0 } : null;
    },
    async household(d = today()) {
      const rows = await Promise.all(others().map(async (m) => { const r = await api.partnerDay(d, m.uid); return r ? { uid: m.uid, name: m.name || 'Member', ml: r.ml, goal: r.goal } : null; }));
      hh = rows.filter(Boolean); return api.householdNow();
    },
    householdNow() { const t = today(), x = mine(), me = { ml: total(x, t), goal: goalFor(x, t, t) }; return { mine: me, others: hh, together: me.ml + hh.reduce((a, o) => a + o.ml, 0), count: hh.length + 1 }; },
    async sharedToday() { const t = today(), x = mine(); return shared({ ml: total(x, t), goal: goalFor(x, t, t) }, await api.partnerDay(t)); },
    nudge: () => eveningNudge(mine(), ctx()),
    pantryProducts: () => (pantry && pantry.products ? pantry.products() : []),
    async syncPantryNow() { for (let i = 0; i <= RULES.pantryDays; i++) syncPantry(addDays(today(), -i)); await pantryChain; return status.pantry; },
    // ---- automations (AUT-041, AUT-042): each has a mode; Ask lists a proposal, Do applies it and offers one Undo ----
    modes: () => Object.fromEntries(Object.keys(AUTOMATIONS).map((k) => [k, modeOf(mine(), k)])),
    async setMode(rule, mode) { if (!AUTOMATIONS[rule] || !MODES.includes(mode)) return; await change((n) => { n.auto = { ...(n.auto || {}), [rule]: mode }; }); },
    async followDay(shape) { const m = modeOf(mine(), 'follow'), f = followShape(mine(), shape); if (!f || m === 'off') return null; pend.follow = { ...f, shape };
      if (m === 'ask') return { proposed: true, text: f.text }; return applyAuto('follow', f.text, (n, t) => { n.start = f.start; n.end = f.end; P.autoPlan(n, t); }); },
    proposals() {        // what Ask mode shows, computed now: [{id, text}]
      const x = mine(), c = ctx(), out = [];
      if (modeOf(x, 'follow') === 'ask' && pend.follow && followShape(x, pend.follow.shape)) out.push({ id: 'follow', text: pend.follow.text });
      if (modeOf(x, 'replan') === 'ask') { const r = replanProposal(x, c); if (r) out.push({ id: 'replan', text: r.text }); }
      if (modeOf(x, 'goal') === 'ask') { const g = goalNow(); if (g) out.push({ id: 'goal', text: g.text }); }
      return out.filter((o) => !pend.dismissed.has(o.id));
    },
    async evaluate() {   // run the Do rules now; returns [{id, text}] applied (the caller shows one toast with Undo: engine.undoAuto())
      const x = mine(), c = ctx(), done = [];
      if (modeOf(x, 'replan') === 'do') { const r = replanProposal(x, c); if (r) done.push(await applyAuto('replan', r.text, (n, t) => { P.autoPlan(n, t); })); }
      if (modeOf(x, 'goal') === 'do') { const g = goalNow(); if (g) done.push(await applyAuto('goal', 'Hot day: ' + fmt(x, g.bonus) + ' more water today', (n, t) => { n.bonus = g.bonus; n.bonusDate = t.today; n.goals[t.today] = n.goal + g.bonus; })); }
      return done.filter(Boolean);
    },
    async accept(id) {   // Ask mode: the person said yes
      const c = ctx(), x = mine();
      if (id === 'follow' && pend.follow) { const f = followShape(x, pend.follow.shape); if (f) return applyAuto('follow', f.text, (n, t) => { n.start = f.start; n.end = f.end; P.autoPlan(n, t); }); }
      if (id === 'replan') { const r = replanProposal(x, c); if (r) return applyAuto('replan', r.text, (n, t) => { P.autoPlan(n, t); }); }
      if (id === 'goal') { const g = goalNow(); if (g) return applyAuto('goal', 'Goal raised by ' + fmt(x, g.bonus), (n, t) => { n.bonus = g.bonus; n.bonusDate = t.today; n.goals[t.today] = n.goal + g.bonus; }); }
      return null;
    },
    dismiss: (id) => { pend.dismissed.add(id); },        // "Not today"
    async undoAuto() { const a = pend.applied.pop(); if (!a) return false; await api.revert(a.snap); return true; },   // the one Undo of the last automatic change
    // the two outside services: complete on the client, off until their setting is on and the server has its key (README "Server contract")
    status: () => ({ ...status }),
    async applyWeather(o = {}) {         // fetch today's weather; the goal rule (mode Do / Ask / Off) decides what happens; {force: true} = the person asked now, so apply
      const t = today(), p = o.place || place();
      if (!w.weatherGoal) return (status.weather = fail('off'));
      if (pend.weather && pend.weather.date === t && !o.force) return status.weather;
      const r = await weatherC.forecast({ lat: p && p.lat, lon: p && p.lon, date: t, tz: p && p.tz });
      if (!r.ok) return (status.weather = r);
      pend.weather = r; const bonus = bonusFor({ ...r, workoutMin: pend.workoutMin });
      status.weather = { ok: true, bonus, tempMaxC: r.tempMaxC, humidityPct: r.humidityPct, why: bonus ? `Hot day: +${bonus} ml` : 'No change today' };
      if (o.force) { await setBonus(bonus); return status.weather; }
      await api.evaluate(); return status.weather;
    },
    async importHealth() {
      if (!w.healthImport) return (status.health = fail('off'));
      const r = await healthC.read({ days: RULES.importDays });
      if (!r.ok) return (status.health = r);
      const days = []; await change((n, t) => { days.push(...applyImport(n, r.days, t)); if (!days.length) return false; });
      for (const d of days) logged(d);
      return (status.health = { ok: true, source: r.source, days: days.length, totalMl: days.reduce((a, d) => a + total(w, d), 0) });
    },
  };
  return api;
}
