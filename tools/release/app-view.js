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
const people = (ctx) => Object.keys(ctx.people || {}).map((n) => [n, ctx.people[n]]);
const addDay = (d) => { const t = new Date(d + 'T12:00:00Z'); t.setUTCDate(t.getUTCDate() + 1); return t.toISOString().slice(0, 10); };

async function training(old, out, ctx) {
  const { createRead } = await esm('engines/training/read.js'), { lastExerciseLog } = await esm('engines/training/history-core.js');
  let oldW = 0, newW = 0, exOld = 0, exSeen = 0, wOld = 0, wSeen = 0, bodyOld = 0, bodySeen = 0;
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
  }
  return [row('workouts the history lists', oldW, newW), row('exercises whose last time the app finds', exOld, exSeen), row('check-in weights the app reads', wOld, wSeen), row('body stats the app reads', bodyOld, bodySeen)];
}

async function water(old, out, ctx) {
  const { stateFrom } = await esm('engines/water/read.js'), { total } = await esm('engines/water/totals.js');
  let goals = 0, goalsOk = 0, units = 0, unitsOk = 0, tpl = 0, tplNew = 0, mlOld = 0, mlNew = 0;
  for (const [n, uid] of people(ctx)) {
    const st = storeFor(out, uid), days = await st.query('water'), w = stateFrom({ set: await st.get({ kind: 'waterPlan', id: 'settings' }), tpl: await st.get({ kind: 'waterPlan', id: 'template' }), days, today: FAR });
    const key = Object.keys(old).find((p) => new RegExp('^hub-profiles/[^/]+/(data/)?water$').test(p) && p.split('/')[1].toLowerCase() === n); const o = key ? payload(old[key]) : null;
    if (o) { if (o.goal) { goals++; if (w.goal === Number(o.goal)) goalsOk++; } if (o.unit) { units++; if (w.unit === o.unit) unitsOk++; } tpl += (o.template || []).length; tplNew += w.template.length;
      for (const d of Object.keys(o.sips || {})) { mlOld += (o.sips[d] || []).reduce((a, x) => a + (Number(x.ml) || 0), 0); mlNew += total(w, d); } }
  }
  return [row('daily goal the app uses', goals, goalsOk), row('unit the app uses', units, unitsOk), row('drink plan template items', tpl, tplNew), row('ml drunk on the old Hub days (sum)', mlOld, mlNew)];
}

async function diet(old, out, ctx) {
  const { readBase } = await esm('engines/diet/read.js'), { diaryNutrients } = await esm('engines/diet/diary.js');
  const st0 = payload(old['apps/nourish-diet-v2/data/state']) || {}; let gOld = 0, gOk = 0, kOld = 0, kNew = 0, dOld = 0, dNew = 0;
  for (const [n, uid] of people(ctx)) {
    const { S, targets } = await readBase(storeFor(out, uid), { today: FAR, days: 100000 });
    const g = ((st0.profiles || {})[n] || {}).goals, ov = old['profiles/' + n + '/meta/dietTargetsOverride'], want = ov && typeof ov.calories === 'number' ? ov.calories : g && g.calories;
    if (want != null) { gOld++; if (targets && S.profiles[uid].goals.calories === want) gOk++; }
    const mine = (st0.diary || []).filter((x) => String(x.profileId || '').toLowerCase() === n); dOld += mine.length; dNew += S.diary.filter((x) => x.profileId === uid).length;
    for (const date of [...new Set(mine.map((x) => x.date))]) { kOld += Math.round(diaryNutrients({ diary: mine.map((x) => ({ ...x, profileId: uid })) }, uid, date).calories); kNew += Math.round(diaryNutrients(S, uid, date).calories); }
  }
  return [row('daily calorie target the app uses', gOld, gOk), row('diary entries on each person\'s days', dOld, dNew), row('calories eaten per day, as the day view adds them (sum)', kOld, kNew)];
}

async function chores(old, out) {
  const { isCompletion } = await esm('engines/chores/rules.js'), { normalizeLite } = await esm('engines/chores/infer-lite.js');
  const oc = payload(old['apps/chores/data/chores']) || [], oh = payload(old['apps/chores/data/history']) || [];
  const recs = (k) => Object.keys(out).filter((p) => new RegExp('^households/[^/]+/' + k + '/').test(p)).map((p) => ({ id: p.split('/').pop(), ...out[p] }));
  const nc = recs('chores'), nh = recs('choreLog'); let same = 0;
  for (const c of oc) { const x = nc.find((r) => r.id === c.id); if (!x) continue; normalizeLite({ ...x });
    if (['freqType', 'freqDays', 'startDate', 'dueTime', 'rotationEnabled', 'rotationIndex', 'lastCompleted'].every((k) => JSON.stringify(x[k]) === JSON.stringify(c[k])) && JSON.stringify(x.assignedTo || []) === JSON.stringify(c.assignedTo || [])) same++; }
  return [row('chores with the same schedule, rotation, people and last done', oc.length, same), row('completions the app counts', oh.filter((h) => !h.kind).length, nh.filter(isCompletion).length)];
}

async function todo(old, out, ctx) {
  let inList = 0, seen = 0, all = 0, allNew = 0;
  for (const [n, uid] of people(ctx)) {
    const st = storeFor(out, uid), tasks = await st.query('tasks', [], { owner: uid }), lists = await st.query('taskLists');
    const key = Object.keys(old).find((p) => p.toLowerCase() === 'todo-profiles/' + n + '/data/tasks'), lk = Object.keys(old).find((p) => p.toLowerCase() === 'todo-profiles/' + n + '/data/lists');
    const ot = key ? payload(old[key]) || [] : [], ol = lk ? payload(old[lk]) || [] : [];
    all += ot.length; allNew += tasks.length;
    const ids = new Set(ol.map((l) => l.id)); inList += ot.filter((t) => t.listId && ids.has(t.listId)).length;
    seen += tasks.filter((t) => t.listId && lists.some((l) => l.id === t.listId)).length;
  }
  return [row('tasks the app lists', all, allNew), row('tasks shown under their list (the list exists)', inList, seen)];
}
module.exports = { training, water, diet, chores, todo, storeFor };
