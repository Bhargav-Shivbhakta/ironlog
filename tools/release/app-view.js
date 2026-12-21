'use strict';
// "What the app shows" checks for --verify and the e2e (copiers review 2026-12-21, fix 2): the copied records are loaded through each new
// app's OWN read code (the same functions its screens use) over a small in-memory store, and what the app would show is compared with
// the old data. A record in a shape the app does not read fails here even when the counts match.
const path = require('path');
const { pathToFileURL } = require('url');
const { payload } = require('../../src/migration/util');
const ROOT = path.join(__dirname, '..', '..');
const esm = (p) => import(pathToFileURL(path.join(ROOT, p)).href);
const FAR = '2099-12-31';

// out: { path: record } (read back) -> a store as the engines call it, for one person (their records + the household's)
function storeFor(out, uid) {
  const recs = (kind, owner) => Object.keys(out).filter((p) => {
    const m = /^(users|households)\/([^/]+)\/([^/]+)\/[^/]+$/.exec(p); if (!m || m[3] !== kind) return false;
    if (owner === null) return m[1] === 'households'; if (owner) return m[1] === 'users' && m[2] === owner;
    return (m[1] === 'users' && m[2] === uid) || m[1] === 'households';
  }).map((p) => ({ id: p.split('/').pop(), ...out[p] })).filter((r) => !r.deleted);
  const ops = { '==': (a, b) => a === b, '>=': (a, b) => a >= b, '>': (a, b) => a > b, '<=': (a, b) => a <= b, '<': (a, b) => a < b, in: (a, b) => b.includes(a) };
  return {
    me: () => uid,
    query: async (kind, f = [], o = {}) => { let r = recs(kind, o && o.owner !== undefined ? o.owner : undefined).filter((x) => (f || []).every(([k, op, v]) => ops[op](x[k], v)));
      if (o && o.orderBy) { const [[k, dir]] = o.orderBy; r.sort((a, b) => (a[k] < b[k] ? -1 : a[k] > b[k] ? 1 : 0) * (dir === 'desc' ? -1 : 1)); } return o && o.limit ? r.slice(0, o.limit) : r; },
    get: async ({ kind, id, owner }) => recs(kind, owner === null ? null : owner || uid).find((x) => x.id === id) || null,
  };
}
const row = (name, old, now) => ({ name: 'App view: ' + name, old, new: now, pass: Object.is(old, now) });
// a health or money sum: compared, never printed (P-9; copiers review 2 fix 7)
const hid = (name, old, now) => ({ name: 'App view: ' + name + ' (not printed)', old: 'hidden', new: Object.is(old, now) ? 'match' : 'differ', pass: Object.is(old, now) });
const { oldWaterState } = require('./old-code');
const people = (ctx) => Object.keys(ctx.people || {}).map((n) => [n, ctx.people[n]]);
const addDay = (d) => { const t = new Date(d + 'T12:00:00Z'); t.setUTCDate(t.getUTCDate() + 1); return t.toISOString().slice(0, 10); };

async function training(old, out, ctx) {
  const { createRead } = await esm('engines/training/read.js'), { lastExerciseLog } = await esm('engines/training/history-core.js');
  let oldW = 0, newW = 0, exOld = 0, exSeen = 0, wOld = 0, wSeen = 0, bodyOld = 0, bodySeen = 0, setOld = 0, setSeen = 0; const { META_IDS } = await esm('engines/training/backup.js');
  for (const [n, uid] of people(ctx)) {
    const st = storeFor(out, uid), R = createRead({ store: st, today: () => FAR }), lifts = await R.lifts({ days: 100000, today: FAR });
    const logs = Object.keys(old).filter((p) => p.startsWith('profiles/' + n + '/workoutLogs/')).map((p) => old[p]);
    oldW += logs.length; newW += lifts.length;
    const last = {}; for (const l of logs) for (const e of l.exercises || []) if (!last[e.id] || last[e.id].date <= l.date) last[e.id] = { date: l.date, sets: (e.sets || []).length, name: e.name };
    for (const [id, x] of Object.entries(last)) { exOld++; const got = lastExerciseLog(lifts, id, addDay(x.date), x.name); if (got && got.date === x.date) exSeen++; }
    for (const p of Object.keys(old).filter((k) => k.startsWith('profiles/' + n + '/dailyLogs/'))) {
      const d = old[p]; if (d.weight == null) continue; wOld++; const c = await R.checkin(d.date || p.split('/').pop()); if (c && Number(c.weight) === Number(d.weight)) wSeen++;
    }
    if (old['profiles/' + n]) { bodyOld++; if (await st.get({ kind: 'body', id: 'stats' })) bodySeen++; }
    const u = old['profiles/' + n + '/meta/exerciseUnits']; if (u) { setOld++; if (JSON.stringify(await R.units.all()) === JSON.stringify(Object.fromEntries(Object.entries(u.byId || {}).filter(([, v]) => v != null)))) setSeen++; }
    for (const id of ['exerciseRemovals', 'exerciseOrder', 'warmups', 'startOverride', 'dietTargetsOverride']) if (old['profiles/' + n + '/meta/' + id]) { setOld++; if (await st.get({ kind: 'trainingPlan', id: META_IDS[id] })) setSeen++; }
  }
  return [row('workouts the history lists', oldW, newW), row('exercises whose last time the app finds', exOld, exSeen), row('check-in weights the app reads', wOld, wSeen), row('body stats the app reads', bodyOld, bodySeen), row('training settings the app reads (units, removals, order, warm-ups, start, targets)', setOld, setSeen)];
}

async function water(old, out, ctx) {
  const { stateFrom } = await esm('engines/water/read.js'), { total, goalFor } = await esm('engines/water/totals.js');
  let goals = 0, goalsOk = 0, units = 0, unitsOk = 0, tpl = 0, tplNew = 0, days = 0, daysOk = 0, dayGoals = 0, dayGoalsOk = 0;
  for (const [n, uid] of people(ctx)) {
    const key = Object.keys(old).find((p) => /^hub-profiles\/[^/]+\/(data\/)?water$/.test(p) && p.split('/')[1].toLowerCase() === n); if (!key) continue;
    const o = await oldWaterState(payload(old[key])), st = storeFor(out, uid);                      // the old Hub's own load of the old document
    const w = stateFrom({ set: await st.get({ kind: 'waterPlan', id: 'settings' }), tpl: await st.get({ kind: 'waterPlan', id: 'template' }), days: await st.query('water'), today: FAR });
    goals++; if (w.goal === o.goal) goalsOk++; units++; if (w.unit === o.unit) unitsOk++; tpl += o.template.length; tplNew += w.template.length;
    for (const d of Object.keys(o.sips)) { days++; if (total(w, d) === (o.sips[d] || []).reduce((a, x) => a + (Number(x.ml) || 0), 0)) daysOk++; }
    for (const d of Object.keys(o.goals || {})) { dayGoals++; if (Number(w.goals[d]) === Number(o.goals[d])) dayGoalsOk++; }
  }
  return [row('daily goal the app uses', goals, goalsOk), row('unit the app uses', units, unitsOk), row('drink plan template items', tpl, tplNew), row('days whose drunk total equals the old Hub\'s', days, daysOk), row('days with their own goal', dayGoals, dayGoalsOk)];
}

const jsonDoc = (d) => { try { return d && typeof d.json === 'string' ? JSON.parse(d.json) : null; } catch (e) { return null; } };
// the old Diet's goals: a profile still waiting for its goals (goalsPending) uses the private values (old diet.html adoptPersonalGoals)
async function diet(old, out, ctx) {
  const { readBase } = await esm('engines/diet/read.js'), { diaryNutrients } = await esm('engines/diet/diary.js');
  const st0 = payload(old['apps/nourish-diet-v2/data/state']) || {}; let gOld = 0, gOk = 0, kOld = 0, kNew = 0, dOld = 0, dNew = 0;
  for (const [n, uid] of people(ctx)) {
    const { S, targets } = await readBase(storeFor(out, uid), { today: FAR, days: 100000 });
    const pr = (st0.profiles || {})[n] || {}, nu = ((jsonDoc(old['apps/hub/data/personal']) || {}).nutrition || {})[n], g = pr.goalsPending && nu ? nu : pr.goals, ov = old['profiles/' + n + '/meta/dietTargetsOverride'], want = ov && typeof ov.calories === 'number' ? ov.calories : g && g.calories;
    if (want != null) { gOld++; if (targets && S.profiles[uid].goals.calories === want) gOk++; }
    const mine = (st0.diary || []).filter((x) => String(x.profileId || '').toLowerCase() === n); dOld += mine.length; dNew += S.diary.filter((x) => x.profileId === uid).length;
    for (const date of [...new Set(mine.map((x) => x.date))]) { kOld += Math.round(diaryNutrients({ diary: mine.map((x) => ({ ...x, profileId: uid })) }, uid, date).calories); kNew += Math.round(diaryNutrients(S, uid, date).calories); }
  }
    let itOld = 0, itNew = 0; for (const r of st0.recipes || []) { itOld += JSON.stringify(r.items || []).length; const k = Object.keys(out).find((p) => /\/recipes\//.test(p) && out[p].migratedFrom && out[p].migratedFrom.endsWith('#recipes/' + r.id)); if (k) itNew += JSON.stringify(out[k].items || []).length; }
  return [row('daily calorie target the app uses', gOld, gOk), row('diary entries on each person\'s days', dOld, dNew), hid('calories eaten per day, as the day view adds them', kOld, kNew), hid('recipe ingredients', itOld, itNew)];
}

async function chores(old, out, ctx) {
  const { isCompletion } = await esm('engines/chores/rules.js'), { normalizeLite } = await esm('engines/chores/infer-lite.js');
  const oc = payload(old['apps/chores/data/chores']) || [], oh = payload(old['apps/chores/data/history']) || [];
  const recs = (k) => Object.keys(out).filter((p) => new RegExp('^households/[^/]+/' + k + '/').test(p)).map((p) => ({ id: p.split('/').pop(), ...out[p] }));
  const nc = recs('chores'), nh = recs('choreLog'); let same = 0;
  for (const c of oc) { const x = nc.find((r) => r.id === c.id); if (!x) continue; normalizeLite({ ...x });
    if (['name', 'freqType', 'freqDays', 'startDate', 'dueTime', 'rotationEnabled', 'rotationIndex', 'lastCompleted'].every((k) => JSON.stringify(x[k]) === JSON.stringify(c[k]))) same++; }
  // the people as the real door passes them (doors/door.js: me = uid, people = member uids and person ids), mapped from the old names
  const idOf = (name) => (ctx.people || {})[String(name || '').toLowerCase()] || (ctx.noLogin || {})[String(name || '').toLowerCase()] || null;
  let mineOld = 0, mineNew = 0, doneOld = 0, doneNew = 0;
  for (const name of [...Object.keys(ctx.people || {}), ...Object.keys(ctx.noLogin || {})]) {
    const id = idOf(name), lc = (a) => (a || []).map((x) => String(x).toLowerCase());
    mineOld += oc.filter((c) => lc(c.assignedTo).includes(name)).length; mineNew += nc.filter((c) => (c.assignedTo || []).includes(id)).length;
    doneOld += oh.filter((h) => !h.kind && String(h.by || '').split('&').map((x) => x.trim().toLowerCase()).includes(name)).length; doneNew += nh.filter((h) => isCompletion(h) && (h.doers || []).includes(id)).length;
  }
  return [row('chores with the same name, schedule, rotation and last done', oc.length, same), row('completions the app counts', oh.filter((h) => !h.kind).length, nh.filter(isCompletion).length),
    row('chores each person sees as theirs (by uid / person id)', mineOld, mineNew), row('completions credited to each person (by uid / person id)', doneOld, doneNew)];
}

async function todo(old, out, ctx) {
  let inList = 0, seen = 0, all = 0, allNew = 0, stOld = 0, stNew = 0, titlesOld = 0, titlesNew = 0, mineOld = 0, mineNew = 0; const { owner } = await esm('engines/todo/logic.js');
  for (const [n, uid] of people(ctx)) {
    const st = storeFor(out, uid), tasks = await st.query('tasks', [], { owner: uid }), lists = await st.query('taskLists');
    const key = Object.keys(old).find((p) => p.toLowerCase() === 'todo-profiles/' + n + '/data/tasks'), lk = Object.keys(old).find((p) => p.toLowerCase() === 'todo-profiles/' + n + '/data/lists');
    const ot = key ? payload(old[key]) || [] : [], ol = lk ? payload(old[lk]) || [] : [];
    all += ot.length; allNew += tasks.length;
    const ids = new Set(ol.map((l) => l.id)); inList += ot.filter((t) => t.listId && ids.has(t.listId)).length;
    seen += tasks.filter((t) => t.listId && lists.some((l) => l.id === t.listId)).length;
    for (const t of ot) { stOld += (t.subtasks || []).length; titlesOld += ot.filter((x) => x.id === t.id && x.title).length; }
    for (const t of tasks) { stNew += (t.subtasks || []).filter((x) => x && String(x.title || '').length).length; titlesNew += t.title ? 1 : 0; }
    const sh = payload(old['todo-shared/tasks']) || [], shNew = await st.query('tasks', [], { owner: null });
    mineOld += sh.filter((t) => String(t.a || '').toLowerCase() === n).length; mineNew += shNew.filter((t) => owner({ t, sh: true }, uid) === 'mine').length;
  }
  return [row('tasks the app lists', all, allNew), row('tasks shown under their list (the list exists)', inList, seen), row('task titles', titlesOld, titlesNew), row('sub-steps shown with their text', stOld, stNew), row('shared tasks each person sees as theirs', mineOld, mineNew)];
}
async function pledge(old, out) {
  const st = payload(old['apps/pledge-v3/data/state']) || {}; let n = 0, ok = 0;
  for (const p of st.pledges || []) { const k = Object.keys(out).find((x) => /\/pledges\//.test(x) && out[x].legacyId === p.id); if (!k) continue; n++; const r = out[k];
    if (r.title === String(p.title || '').slice(0, 120) && r.why === String(p.why || '').slice(0, 300) && r.start === p.start && JSON.stringify(r.log || {}) === JSON.stringify(p.log || {}) && (r.claimed || null) === (p.claimed || null)) ok++; }
  return [row('pledges with the same title, reason, start, days and prize claim', n, ok)];
}
async function skin(old, out, ctx) {
  let n = 0, ok = 0;
  for (const p of Object.keys(old)) { const m = /^skin-profiles\/([^/]+)\/data\/programStart$/.exec(p); if (!m) continue; const uid = ctx.uidOf(m[1]); const want = (old[p] && old[p].startDate) || payload(old[p]);
    for (const k of Object.keys(out).filter((x) => x.startsWith('users/' + uid + '/skinProducts/'))) { n++; if (out[k].startDate === want) ok++; } }
  return [row('products that start on the old programme start', n, ok)];
}
async function schedule(old, out, ctx) {
  const B = await require('../../src/migration/convert-schedule').loadBlocks(); let blocks = 0, same = 0, ticks = 0, onBlock = 0;
  for (const p of Object.keys(old)) {
    const m = /^schedule-profiles\/([^/]+)\/data\/dayTemplates$/.exec(p); if (!m) continue; const uid = ctx.uidOf(m[1]); if (!uid) continue;
    const tpl = B.migrateOld(payload(old[p]) || {}) || {};
    for (const d of B.WEEK_ORDER) { const r = out['users/' + uid + '/routines/' + d], nb = (r && r.blocks) || [];
      for (const b of tpl[d] || []) { blocks++; if (nb.some((x) => x.start === b.start && x.end === b.end && x.activity === b.activity)) same++; } }
    for (const k of Object.keys(out).filter((x) => x.startsWith('users/' + uid + '/blockDone/'))) { ticks++; const t = out[k], r = out['users/' + uid + '/routines/' + B.dayName(t.date)]; if (r && (r.blocks || []).some((b) => b.id === t.blockId)) onBlock++; }
  }
  return [row('routine blocks with the same start, end and activity', blocks, same), row('ticks that point at a block of that weekday', ticks, onBlock)];
}
// the owners' own programmes (CEO 2026-12-21): what the new app builds from the copied plan equals what the OLD app's own code shows
async function trainingProgramme(old, out) {
  const raw = old['apps/hub/data/plan']; if (!raw || typeof raw.json !== 'string') return [];
  const k = Object.keys(out).find((p) => /\/trainingPlan\/plan$/.test(p)); if (!k) return [row('training programme copied', 1, 0)];
  const { buildPlan } = await esm('engines/training/plan.js'), vm = require('vm'), fs = require('fs');
  const c = vm.createContext({ window: {}, JSON, Math, Object, Array, String, Number, Date, isFinite }); vm.runInContext(fs.readFileSync(path.join(ROOT, 'assets/plan-engine.js'), 'utf8'), c, { timeout: 2000 });
  const D = JSON.parse(raw.json), oldP = c.window.PlanEngine.build(JSON.parse(raw.json)), newP = buildPlan(JSON.parse(out[k].json)); if (!oldP) return [row('training programme the app builds', 0, newP ? 1 : 0)];
  let days = 0, same = 0; const key = (r) => (r ? JSON.stringify(Object.fromEntries(Object.entries(r.workouts).map(([d, l]) => [d, l.map((e) => [e.name, e.sets, e.a, e.b].join('|'))]))) : null);
  for (let d = D.effective; d <= D.end; d = addDay(addDay(addDay(d)))) { days++; if (key(newP.resolve(d)) === key(oldP.resolve(d))) same++; }
  return [row('programme days whose exercises match the old app (every 3rd day)', days, same)];
}
// the private plan's daily numbers: old plan-engine phaseFor (what the old Diet's "Use Phase n menu" applied) vs the new Diet's programme
// record read and cleaned by its own code (engines/diet/programme.js cleanPhase + phaseFor), every 3rd day of the plan
async function dietProgramme(old, out) {
  const raw = old['apps/hub/data/plan']; if (!raw || typeof raw.json !== 'string') return [];
  const D = JSON.parse(raw.json); if (!(D.phases || []).some((x) => typeof x.cal === 'number')) return [];
  const k = Object.keys(out).find((p) => /\/goals\/menus$/.test(p)); if (!k) return [row('diet programme copied', 1, 0)];
  const P = await esm('engines/diet/programme.js'), vm = require('vm'), fs = require('fs');
  const c = vm.createContext({ window: {}, JSON, Math, Object, Array, String, Number, Date, isFinite }); vm.runInContext(fs.readFileSync(path.join(ROOT, 'assets/plan-engine.js'), 'utf8'), c, { timeout: 2000 });
  const oldP = c.window.PlanEngine.build(JSON.parse(raw.json)), M = P.attach(P.emptyMenus(), out[k].programmes[0]), prog = M.programmes[0];
  let days = 0, same = 0;
  for (let d = D.effective; d <= D.end; d = addDay(addDay(addDay(d)))) {
    const o = oldP.phaseFor(d), n = P.phaseFor(prog, d); days++;
    if (o && n && n.kcal === o.cal && n.protein === o.protein && (o.carbs == null || n.carbs === o.carbs) && (o.fat == null || n.fat === o.fat)) same++;
  }
  return [row('programme days whose daily calories and protein match the old Diet plan (every 3rd day)', days, same)];
}
async function skinRoutine(old, out, ctx) {
  const { isDue } = await esm('engines/skin/routine-core.js'), { oldSkinPlan, SKIN_TEMPLATE_START, SKIN_DAYS } = require('../../src/migration/convert-plans');
  const SP = oldSkinPlan(ctx.skinPlanFile); if (!SP) return []; let days = 0, same = 0;
  for (const [name, uid] of people(ctx)) {
    const r = out['users/' + uid + '/skinPlan/plan']; if (!r) continue; const pl = JSON.parse(r.json), P = name.charAt(0).toUpperCase() + name.slice(1); SP.setStart(null);
    for (let i = 0; i < SKIN_DAYS; i++) {                                                  // every day (review 4: a skipped day was never compared)
      const d = addDays0(SKIN_TEMPLATE_START, i), shifted = addDays0(d, Math.round((Date.parse(pl.start) - Date.parse(pl.templateStart)) / 86400000)); days++;
      const want = (SP.sectionsFor(P, d) || []).map((sec) => sec.key + ':' + (SP.details(P, d, sec.key) || []).map((x) => x.text + '=' + (x.qty || '')).join('|')).sort();
      const got = pl.routines.map((rt) => rt.id + ':' + rt.steps.filter((st) => isDue(st, shifted, pl)).map((st) => st.name + '=' + (st.amount || '')).join('|')).filter((x) => !/:$/.test(x) || want.includes(x)).sort();
      if (JSON.stringify(want) === JSON.stringify(got)) same++;
    }
  }
  return days ? [row('routine days whose steps and amounts match the old app (every day)', days, same)] : [];
}
const addDays0 = (d, n) => { const t = new Date(d + 'T12:00:00Z'); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };
const trainingAll = async (old, out, ctx) => [...(await training(old, out, ctx)), ...(await trainingProgramme(old, out))];
const skinAll = async (old, out, ctx) => [...(await skin(old, out, ctx)), ...(await skinRoutine(old, out, ctx))];
// Clock, through the new Clock engine itself (engines/clock createClock + load on the copied records), against the old page's own rules
// (apps/clock.html: loadTimers / loadStopwatch / todayFocusMinutes / parseInt(goal) || 180), at the copy time in the owners' zone
async function clock(old, out, ctx) {
  const { createClock, timers: TM, stopwatch: SW, focuslog: FL } = await esm('engines/clock/index.js'), now = Date.parse(ctx.time), zone = ctx.zone;
  const day = (ms) => new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(ms));
  let al = [0, 0], tm = [0, 0], sw = [0, 0], fm = [0, 0], gl = [0, 0], wc = [0, 0];
  for (const [n, uid] of people(ctx)) {
    const P = (k) => { const key = Object.keys(old).find((p) => p.toLowerCase() === ('clock-profiles/' + n + '/data/' + k).toLowerCase()); return key ? old[key] : null; }, L = (k) => { const v = payload(P(k)); return Array.isArray(v) ? v : []; };
    if (!Object.keys(old).some((p) => p.toLowerCase().startsWith('clock-profiles/' + n + '/'))) continue;
    const E = createClock({ store: storeFor(out, uid), now: () => now, zone: () => zone }); await E.load();
    // reminders: time, days and on/off as the list shows them
    const key = (a) => [a.id, a.time, (a.days || []).slice().sort().join(''), a.on !== false].join('|');
    const want = L('alarms').filter((a) => /^\d{1,2}:\d{2}$/.test(String(a.time || ''))).map(key).sort(), got = E.s.alarms.map(key).sort(); al[0] += want.length; al[1] += want.filter((k, i) => got[i] === k).length === want.length && got.length === want.length ? want.length : 0;
    // timers: seconds left now
    for (const t of L('timers').filter((x) => x && x.id)) { tm[0]++; const left = t.running && t.startedAt && t.remainingAtStart != null ? Math.max(0, t.remainingAtStart - Math.floor((now - t.startedAt) / 1000)) : Number(t.remaining), x = E.timers().find((y) => y.id === t.id); if (x && TM.left(x, now) === left) tm[1]++; }
    const w = payload(P('stopwatch')); if (w) { sw[0]++; if (SW.elapsed(E.stopwatch(), now) === (w.running && w.startTs ? now - w.startTs : w.elapsedMs || 0)) sw[1]++; }
    // focus minutes per day, as the old page added them (new Date(s.date) on the owner's device) and as the new Clock adds them
    const byDay = {}; for (const f of L('focusSessions')) if (f && +f.minutes > 0 && Number.isFinite(Date.parse(f.date))) { const d = day(Date.parse(f.date)); byDay[d] = (byDay[d] || 0) + f.minutes; }
    for (const d of Object.keys(byDay)) { fm[0] += byDay[d]; fm[1] += FL.minutesOn(E.s.sessions, d, zone) === byDay[d] ? byDay[d] : 0; }
    const g = P('focusGoal'); if (g) { gl[0]++; if (E.focusMeter().goal === (parseInt(g.value, 10) || 180)) gl[1]++; }
    const okZone = (tz) => { try { new Intl.DateTimeFormat('en', { timeZone: tz }); return true; } catch (e) { return false; } };
    const cw = L('worldCities').filter((c) => c && c.tz && okZone(c.tz) && /\//.test(c.tz)).map((c) => c.id + '|' + c.tz).sort(), cn = E.cities().map((c) => c.id + '|' + c.tz).sort(); wc[0] += cw.length; wc[1] += JSON.stringify(cw) === JSON.stringify(cn) ? cw.length : 0;
  }
  return [row('reminders the list shows (time, days, on/off)', al[0], al[1]), row('timers with the same time left', tm[0], tm[1]), row('stopwatch time', sw[0], sw[1]),
    row('focus minutes on each day', fm[0], fm[1]), row('focus goal', gl[0], gl[1]), row('world clock cities', wc[0], wc[1])];
}
// Calendar, through the new Calendar engine (createCalendar + load + occItems), against the old page's rule (reminderHitsDate: same month
// and day; Feb 29 on Feb 28 in other years) and its kind names, for every day of two years (one a leap year)
async function calendar(old, out, ctx) {
  const { createCalendar } = await esm('engines/calendar/index.js'), [, uid] = people(ctx)[0], C = createCalendar({ store: storeFor(out, uid), today: () => '2027-01-01', me: uid });
  await C.load();
  const rem = old['apps/calendar/data/reminders'], cat = old['apps/calendar/data/reminderCategories'], none = !rem && !cat;
  const list = (none ? (payload(old['apps/calendar/data/birthdays']) || []).map((b) => ({ ...b, categoryId: 'cat-birthday' })) : payload(rem) || []).filter((r) => r && String(r.name || '').trim() && +r.month >= 1 && +r.month <= 12 && +r.day >= 1 && +r.day <= [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][+r.month - 1]);
  const cats = none || !(payload(cat) || []).length ? [{ id: 'cat-birthday', name: 'Birthday' }, { id: 'cat-anniversary', name: 'Anniversary' }] : payload(cat), kind = (id) => (cats.find((c) => c.id === id) || {}).name || 'Reminder';
  const leap = (y) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0, want = [];
  for (const y of [2027, 2028]) for (const r of list) { const m = +r.month, d = +r.day, dd = m === 2 && d === 29 && !leap(y) ? 28 : d; want.push(`${y}-${String(m).padStart(2, '0')}-${String(dd).padStart(2, '0')}|${String(r.name).trim()}|${kind(r.categoryId || 'cat-birthday')}|${r.circle === 'C' ? 'Close' : 'Other'}`); }
  const got = C.occItems('2027-01-01', '2028-12-31').map((x) => { const o = C.state().occasions.find((y) => y.id === x.ref) || {}; return `${x.date}|${o.name}|${x.kind}|${o.circle === 'close' ? 'Close' : 'Other'}`; });
  want.sort(); got.sort(); const same = want.filter((k, i) => got[i] === k).length;
  return [row('birthdays and yearly days on the calendar, two years (date, name, kind, circle)', want.length, got.length === want.length ? same : -1)];
}
const dietAll = async (old, out, ctx) => [...(await diet(old, out, ctx)), ...(await dietProgramme(old, out))];
module.exports = { training: trainingAll, water, diet: dietAll, clock, calendar, chores, todo, pledge, skin: skinAll, schedule, storeFor };
