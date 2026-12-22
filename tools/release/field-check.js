'use strict';
// "Every old field arrived" (copiers reviews 2 and 3): EVERY record kind each app writes is compared with the OLD data it came from, through
// its `migratedFrom` pointer, by a second, hand-written mapping here (not the converter's code). One wrong field in one record fails.
// A kind an app writes that has no check here fails too, so a new kind cannot slip past. Counts only, nothing printed.
const { payload } = require('../../src/migration/util');
const { oldWaterState } = require('./old-code');
// canonical JSON: map keys sorted (Firestore returns a map's keys in its own order), undefined = null
const J = (v) => JSON.stringify(v === undefined ? null : v, (k, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.keys(x).sort().reduce((o, key) => { o[key] = x[key]; return o; }, {}) : x));
const list = (old, p) => { const v = payload(old[p]); return Array.isArray(v) ? v : []; };
const pick = (old, ref) => { const s = String(ref || ''), i = s.indexOf('#'); return i < 0 ? [s, ''] : [s.slice(0, i), s.slice(i + 1)]; };
const itemOf = (old, ref) => { const [p, id] = pick(old, ref), l = list(old, p); return l.find((x) => x && String(x.id) === id) || (/^\d+$/.test(id) ? l[+id] : null); };
const jsonOf = (d) => { try { return d && typeof d.json === 'string' ? JSON.parse(d.json) : null; } catch (e) { return null; } };
let OLD_GROCERY = null;
const oldGrocery = () => { if (!OLD_GROCERY) { const { literal } = require('../../src/migration/grocery-code'), src = require('fs').readFileSync(require('path').join(__dirname, '..', '..', 'apps', 'grocery.html'), 'utf8'); OLD_GROCERY = { keys: literal(src, 'MACRO_KEYS'), macros: literal(src, 'PRODUCT_MACROS') }; } return OLD_GROCERY; };
const SKIN_NAMES = {};
const oldSkinNames = (P) => { const k = String(P).toUpperCase().replace(/[^A-Z0-9_]/g, ''); if (!(k in SKIN_NAMES)) { let m = {}; try { const { literal } = require('../../src/migration/grocery-code'); for (const x of literal(require('fs').readFileSync(require('path').join(__dirname, '..', '..', 'apps', 'skin.html'), 'utf8'), 'SKIN_PRODUCTS_' + k) || []) if (x && x.id) m[x.id] = String(x.name || ''); } catch (e) { m = {}; } SKIN_NAMES[k] = m; } return SKIN_NAMES[k]; };
const without = (o, keys) => { const r = { ...o }; for (const k of keys) delete r[k]; return r; };
const ALL7 = [0, 1, 2, 3, 4, 5, 6];
function people(ctx) { const m = {}; for (const [n, u] of Object.entries(ctx.people || {})) m[n.toLowerCase()] = u; for (const [n, u] of Object.entries(ctx.noLogin || {})) m[n.toLowerCase()] = m[n.toLowerCase()] || u; return (n) => (n == null || n === '' ? null : m[String(n).trim().toLowerCase()] || null); }
const ownerOf = (path) => (/^users\/([^/]+)\//.exec(path) || [])[1] || null;
const WATER_KEYS = ['goal', 'unit', 'ncup', 'cup', 'nbottle', 'bottle', 'nthird', 'third', 'start', 'end', 'rem', 'match', 'notif', 'snooze', 'every', 'repeat', 'pace', 'weatherGoal', 'healthImport', 'auto', 'pantryProduct'];
const TP = { exerciseUnits: 'units', exerciseRemovals: 'removals', exerciseOrder: 'order', warmups: 'warmups', startOverride: 'startOverride', dietTargetsOverride: 'targets' };

function dietMenus(old, r) { if (r.migratedFrom !== 'apps/hub/data/plan#diet') return null;        // the private plan's phases as one Diet programme
      const plan = jsonOf(old['apps/hub/data/plan']) || {}, st = payload(old['apps/nourish-diet-v2/data/state']) || {}, on = st.bPhaseApplied !== undefined && st.bPhaseApplied !== null;
      const ph = (plan.phases || []).filter((x) => typeof x.cal === 'number' && typeof x.protein === 'number').map((x) => ({ id: 'phase' + x.n, name: x.name ? String(x.name).slice(0, 60) : 'Phase ' + x.n, from: x.start, to: x.end, kcal: x.cal, protein: x.protein, carbs: x.carbs === undefined ? null : x.carbs, fat: x.fat === undefined ? null : x.fat }));
      const b = on && st.bMenuBackup && st.bMenuBackup.goals && typeof st.bMenuBackup.goals.calories === 'number' ? st.bMenuBackup.goals : null;
      return { programmes: [{ id: 'training-plan', name: 'Training programme', link: { app: 'training', id: 'plan' }, phases: ph }], using: on ? 'training-plan' : null, backup: b ? { kcal: b.calories, protein: b.protein, carbs: b.carbs, fat: b.fat } : null }; }

// Skin routine, EVERY day of the old programme: the old plan code's sections and steps (text, amount, product) per day, against the copy's
// routines and each step's due days read straight from the record (daily = every day, dates = those days). Names, amounts, products,
// routine names, slots and times, and every due day must agree. The old app had no routine times: the new app's defaults (am 07:00, else 21:30).
const SKIN_N = 200, SKIN_T0 = '2026-10-01', dayAt = (i) => { const t = new Date(SKIN_T0 + 'T12:00:00Z'); t.setUTCDate(t.getUTCDate() + i); return t.toISOString().slice(0, 10); };
function skinWant(P, ctx, cache) {
  const SP = cache.skinPlan = cache.skinPlan || require('../../src/migration/convert-plans').oldSkinPlan(ctx.skinPlanFile); if (!SP) return null; SP.setStart(null);
  const out = {};
  for (let i = 0; i < SKIN_N; i++) { const d = dayAt(i);
    for (const sec of SP.sectionsFor(P, d) || []) { const R = out[sec.key] = out[sec.key] || { name: sec.label, slot: sec.key === 'am' ? 'am' : 'pm', time: sec.key === 'am' ? '07:00' : '21:30', steps: {} };
      for (const st of SP.details(P, d, sec.key) || []) { const x = R.steps[st.text] = R.steps[st.text] || { amount: st.qty || '', product: st.product || '', days: [] }; x.days.push(d); } } }
  return out;
}
function skinGot(pl) {
  const out = {}, all = Array.from({ length: SKIN_N }, (_, i) => dayAt(i));
  for (const r of pl.routines || []) { const R = out[r.id] = { name: r.name, slot: r.slot, time: r.time, steps: {} };
    for (const st of r.steps || []) R.steps[st.name] = { amount: st.amount, product: st.product, days: st.freq && st.freq.t === 'daily' ? all : ((st.freq && st.freq.dates) || []).slice().sort() }; }
  return out;
}

// The old programme's months (apps/skin.html) as phases, end to end from the person's start; every ticked milestone still ticked.
function skinProgrammeOk(old, name, pl, ctx) {
  const k = Object.keys(old).find((x) => x.toLowerCase() === 'skin-profiles/' + name + '/data/milestonelog'), ticked = Object.values((k && payload(old[k])) || {}).filter(Boolean).length;
  if (Object.keys(pl.milestoneDone || {}).length > ticked || (ticked && !Object.keys(pl.milestoneDone || {}).length)) return false;
  if (!pl.programme) return !ticked || (pl.milestones || []).length === ticked;
  const { literal } = require('../../src/migration/grocery-code'), file = ctx.skinAppFile || require('path').join(__dirname, '..', '..', 'apps', 'skin.html'), months = literal(require('fs').readFileSync(file, 'utf8'), 'SKIN_MONTHS_TEMPLATE');
  const len = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000) + 1;
  return months.length === pl.programme.length && months.every((m, i) => pl.programme[i].key === m.key && pl.programme[i].name === m.name && pl.programme[i].days === len(...m.range)) && pl.phases[0].from === pl.start && pl.phases.every((p, i) => len(p.from, p.to) === pl.programme[i].days && (!i || len(pl.phases[i - 1].to, p.from) === 2));
}

// app -> kind -> (old, rec, path, ctx, cache) => expected fields (all must equal; `custom: false` fails) or null (no old source: fails)
const SPECS = {
  todo: {
    tasks: (old, r, p, ctx) => { const o = itemOf(old, r.migratedFrom); if (!o) return null; const id = people(ctx), e = without(o, ['id', 'a', 'by', 'doneBy', 'subtasks']);
      if (o.subtasks) e.subtasks = o.subtasks.map((x) => (x && typeof x === 'object' ? { ...without(x, ['text']), title: x.title != null ? x.title : String(x.text || '') } : x));
      if ('a' in o) e.assignees = id(o.a) ? [id(o.a)] : []; if (typeof o.by === 'string') e.givenBy = id(o.by); if (typeof o.doneBy === 'string') e.doneBy = id(o.doneBy); return e; },
    taskLists: (old, r) => { const o = itemOf(old, r.migratedFrom); return o ? { name: String(o.name).slice(0, 40), color: o.color || null } : null; },
  },
  budget: Object.assign(Object.fromEntries(['transactions', 'budgetCategories', 'bills', 'recurring', 'debts', 'accounts', 'investments', 'incomeSources', 'taxReturns'].map((k) => [k, (old, r, p, ctx) => {
    const o = itemOf(old, r.migratedFrom); if (!o) return null; const id = people(ctx), e = without(o, ['id', 'createdAt', 'who']);
    if ('createdAt' in o) e.madeAt = o.createdAt; if (o.who != null && o.who !== '') e.who = id(o.who);
    const key = (/\/data\/([A-Za-z]+)#|^budget-shared\/([A-Za-z]+)#/.exec(r.migratedFrom) || []).slice(1).find(Boolean);
    if (key === 'categories') e.kind = 'expense'; if (key === 'incomeCats') e.kind = 'income'; return e; }])), {
    settings: (old, r) => { const v = payload(old[r.migratedFrom]); return v && typeof v === 'object' ? { acct: v.acct || {}, hide: v.hide || {} } : null; },
  }),
  diet: Object.assign(Object.fromEntries(['diary', 'meals', 'recipes', 'foods'].map((k) => [k, (old, r, p) => {
    const st = payload(old['apps/nourish-diet-v2/data/state']) || {}, m = /#(diary|meals|recipes|foods)\/(.+)$/.exec(r.migratedFrom || ''); if (!m) return null;
    const o = (st[m[1]] || []).find((x) => String(x.id) === m[2]); if (!o) return null; const e = without(o, ['id', 'profileId']);
    if (/^users\//.test(p)) e.profileId = ownerOf(p); return e; }])), {
    goals: (old, r, p, ctx, cache) => { if (/\/goals\/menus$/.test(p)) return dietMenus(old, r);
      const st = payload(old['apps/nourish-diet-v2/data/state']) || {}, m = /#profiles\/(.+)$/.exec(r.migratedFrom || ''); if (!m) return null;
      const pr = (st.profiles || {})[m[1]] || {}, mine = jsonOf(old['apps/hub/data/personal']) || {}, nu = (mine.nutrition || {})[m[1]];
      const g = { ...(pr.goalsPending && nu ? nu : pr.goals) }, ov = old['profiles/' + m[1] + '/meta/dietTargetsOverride'] || {};
      for (const k of Object.keys(ov)) if (typeof ov[k] === 'number') g[k] = ov[k];
      const e = { kcal: g.calories, protein: g.protein, carbs: g.carbs, fat: g.fat };
      const wk = Object.keys(mine.goals || {}).find((k) => k.toLowerCase() === m[1]), w = wk ? mine.goals[wk] : null;   // the private weight goal
      if (w && typeof w.target === 'number') Object.assign(e, { goalWeightKg: w.target, dateFrom: w.startDate || null, dateTo: w.endDate || null });
      return e; },
  }),
  chores: {
    chores: (old, r, p, ctx) => { const o = itemOf(old, r.migratedFrom); if (!o) return null; const id = people(ctx), e = without(o, ['id']);
      if (Array.isArray(o.assignedTo)) e.assignedTo = o.assignedTo.map(id).filter(Boolean); if (Array.isArray(o.rotationMembers)) e.rotationMembers = o.rotationMembers.map(id).filter(Boolean);
      if (o.passedBy) e.passedBy = id(o.passedBy); return e; },
    choreLog: (old, r, p, ctx) => { const o = itemOf(old, r.migratedFrom); if (!o) return null; const id = people(ctx), e = without(o, ['id']);
      const names = Array.isArray(o.doers) ? o.doers : String(o.by || '').split('&').map((x) => x.trim()).filter(Boolean);
      if (!o.kind && names.length) { e.doers = names.map(id).filter(Boolean); e.by = e.doers.join(' & '); } if (o.to) e.to = id(o.to) || o.to; return e; },
  },
  training: {
    workouts: (old, r) => old[r.migratedFrom] || null, checkins: (old, r) => old[r.migratedFrom] || null, body: (old, r) => old[r.migratedFrom] || null,
    cardio: (old, r) => { const [p, rest] = pick(old, r.migratedFrom), d = old[p]; if (!d) return null; const l = Array.isArray(d.entries) ? d.entries : d.machine ? [d] : [], e = l[+String(rest).split('-').pop()]; return e ? { ...e, date: d.date || p.split('/').pop() } : null; },
    trainingPlan: (old, r, p) => { const d = old[r.migratedFrom]; if (!d) return null; const id = r.migratedFrom.split('/').pop(), now = p.split('/').pop();
      if (r.migratedFrom === 'apps/hub/data/plan') return now === 'plan' ? { json: d.json } : null;          // the private programme, as stored
      if (id === 'customExercises') return now === 'custom' ? { byDay: Object.fromEntries(Object.entries(d.byDay || {}).map(([k, l]) => [k, Object.fromEntries((l || []).map((x) => [x.id, x]))])) } : null;
      if (id === 'workoutOverrides') return now === 'overrides' ? { byDate: { ...(d.map || {}) } } : null;
      return now === (TP[id] || 'meta-' + id) ? d : null; },
  },
  today: {
    water: async (old, r, p, ctx, cache) => {
      const [src, rest] = pick(old, r.migratedFrom), d = p.split('/').pop();
      if (src === 'dailyLogs') { const [uid, date] = rest.split('|'), n = Object.keys(ctx.people || {}).find((k) => ctx.people[k] === uid), dl = old['profiles/' + n + '/dailyLogs/' + date]; if (!dl) return null;
        const ml = Math.round(Number(dl.water) * 1000); return { date, plan: null, goalMl: null, bonusMl: 0, totalMl: ml, custom: (r.sips || []).length === 1 && r.sips[0].ml === ml }; }
      if (!old[src]) return null; const o = cache[src] = cache[src] || await oldWaterState(payload(old[src])), sips = o.sips[d] || [];
      return { date: d, sips, plan: Array.isArray(o.plans[d]) ? o.plans[d] : null, goalMl: o.goals[d] || null, bonusMl: o.bonusDate === d ? (o.bonus || 0) : 0, totalMl: sips.reduce((a, x) => a + (Number(x.ml) || 0), 0) }; },
    waterPlan: (old, r, p) => { const [src] = pick(old, r.migratedFrom), raw = payload(old[src]); if (!raw) return null; const id = p.split('/').pop();
      if (id === 'template') return { items: raw.template };
      return id === 'settings' ? Object.fromEntries(WATER_KEYS.filter((k) => raw[k] !== undefined).map((k) => [k, raw[k]])) : null; },
  },
  grocery: (() => {
    const M = 'apps/grocery-v4/data/modernState', st = (old) => payload(old[M]) || {}, ref = (r, kind) => { const m = new RegExp('#' + kind + '/(.+)$').exec(r.migratedFrom || ''); return m ? m[1] : null; };
    return {
      // macros: the old page's ensureProductDetail rule, with its own MACRO_KEYS and PRODUCT_MACROS read from apps/grocery.html
      products: (old, r) => { const o = (st(old).products || []).find((x) => x.id === ref(r, 'products')); if (!o) return null; const G = oldGrocery(), empty = () => Object.fromEntries(G.keys.map((k) => [k[0], 0]));
        let mac; if (!o.macros) mac = Object.assign(empty(), G.macros[o.id] || {}); else { mac = { ...o.macros }; G.keys.forEach((k) => { if (mac[k[0]] == null) mac[k[0]] = 0; }); if (G.macros[o.id] && G.keys.every((k) => !mac[k[0]])) mac = Object.assign(empty(), G.macros[o.id]); }
        return { ...without(o, ['id']), macros: mac }; },
      shopLines: (old, r) => { const [lid, wk] = String(ref(r, 'shopLines') || '').split('@'), o = (((st(old).weeks || {})[wk] || {}).items || []).find((x) => x.id === lid); return o ? { ...without(o, ['id']), week: +wk } : null; },
      pantry: (old, r) => { const pid = ref(r, 'pantry'), inv = payload(old['apps/grocery-v4/data/inventory']) || {}, all = { ...inv, ...(st(old).inventory || {}) }; return pid && all[pid] ? { ...all[pid], productId: pid } : null; },
      pantryMoves: (old, r) => { const m = /^legacy-(\d+)_/.exec(ref(r, 'pantryMoves') || ''), e = m && (st(old).stockLog || [])[+m[1]]; return e ? { productId: e.pid, delta: -Math.abs(e.delta), date: e.date, reason: 'manual', sourceKind: 'legacy' } : null; },
      shopWeeks: (old, r) => { const w = ref(r, 'shopWeeks'), wk = (st(old).weeks || {})[w]; return wk ? { week: +w, completed: !!wk.completed } : null; },
      settings: (old) => { const m = st(old); return { startDate: m.startDate, activeWeek: m.activeWeek || 1, weeklyBudget: m.budget || 150 }; },
    };
  })(),
  pledge: {
    pledges: (old, r) => { const s = payload(old['apps/pledge-v3/data/state']) || {}, id = pick(old, r.migratedFrom)[1], o = (s.pledges || []).find((x) => x && String(x.id) === id); if (!o) return null;
      const days = Array.isArray(o.days) && o.days.length && o.mode !== 'milestone' ? o.days : ALL7;
      const e = { title: String(o.title || '').slice(0, 120), why: String(o.why || '').slice(0, 300), kind: o.kind === 'linked' ? 'linked' : 'own', mode: o.mode || 'days', days, perWeek: o.perWeek || 3, length: o.length || (o.weeks || 4) * 7, start: o.start, misses: o.misses || 0, log: o.log || {}, claimed: o.claimed || null, custom: !!r.deleted === !!o.deleted };
      if (o.src) e.src = o.src; return e; },
  },
  skin: {
    skinProducts: (old, r) => { const [src, id] = pick(old, r.migratedFrom), d = payload(old[src]) || {}, o = d[id]; if (!o) return null; const cap = Number(o.capacity), ps = payload(old[src.replace(/productState$/, 'programStart')]);
      const P = (/^skin-profiles\/([^/]+)\//.exec(src) || [])[1] || '', names = oldSkinNames(P);   // the old app's product names (apps/skin.html SKIN_PRODUCTS_<PROFILE>)
      return { name: names[id] || 'Imported product', capacity: cap, remaining: Math.min(cap, Math.max(0, Number(o.remaining) || 0)), refills: Number(o.refills) || 0, startDate: (ps && typeof ps === 'object' ? ps.startDate : ps) || null }; },
    skinCheckins: (old, r) => { const [src, id] = pick(old, r.migratedFrom), d = payload(old[src]) || {}, [date, kind] = id.split('_'), l = (d[kind] || []).filter((x) => x && x.date === date), o = l[l.length - 1]; return o ? { date, kind, value: Number(o.value) } : null; },
    skinTracking: (old, r) => { const [src, date] = pick(old, r.migratedFrom), d = payload(old[src]) || {}; return d[date] ? { date, fields: JSON.stringify(d[date]) } : null; },
    skinPlan: (old, r, p, ctx, cache) => { const m = /#(.+)$/.exec(r.migratedFrom || ''); if (!m || !/^code:assets\/skin-plan\.js/.test(r.migratedFrom)) return null; let pl; try { pl = JSON.parse(r.json); } catch { return null; }
      const name = m[1].toLowerCase(), k = Object.keys(old).find((x) => x.toLowerCase() === 'skin-profiles/' + name + '/data/programstart'), ps = k ? payload(old[k]) : null;
      const head = pl.templateStart === '2026-10-01' && pl.start === ((ps && typeof ps === 'object' ? ps.startDate : ps) || '2026-10-01') && (ctx.people || {})[name] === ownerOf(p) && Array.isArray(pl.routines) && pl.routines.length > 0;
      return { custom: head && J(skinWant(m[1], ctx, cache)) === J(skinGot(pl)) && skinProgrammeOk(old, name, pl, ctx) }; },
    skinReviews: (old, r) => { const d = payload(old[r.migratedFrom]); if (!d) return null;
      if (/\/monthReviews$/.test(r.migratedFrom)) { const clean = (x) => ({ results: x.results || {}, score: Math.max(0, Math.min(10, Number(x.score) || 0)), note: String(x.note || '').trim() }), got = JSON.parse(r.json || '{}'); return { custom: Object.keys(got).length === Object.keys(d).length && Object.keys(d).every((k) => got[k] && J(got[k]) === J(clean(d[k]))) }; }
      const want = Object.values(d).filter((t) => typeof t === 'string' && t).sort(), got = Object.values(JSON.parse(r.json || '{}')).map((x) => x.improved).sort(); return { custom: J(want) === J(got) }; },
  },
  schedule: {
    events: (old, r, p, ctx) => { const [, id] = pick(old, r.migratedFrom); let o = null;
      // a mirrored event is one record: the copy kept in its owner's OWN old document wins (DATA-MODEL 4.2)
      for (const k of Object.keys(old).filter((x) => /^schedule-profiles\/[^/]+\/data\/events$/.test(x))) for (const e of list(old, k)) if (e && String(e.id) === id) {
        const mine = (ctx.people || {})[k.split('/')[1].toLowerCase()], ownerUid = (ctx.people || {})[String(e.ownerProfile || '').toLowerCase()] || mine;
        if (!o || mine === ownerUid) o = e; }
      if (!o) return null; const e = without(o, ['id', 'shared', 'ownerProfile']); if (o.shared) e.attendees = Object.values(ctx.people || {}); return e; },
    routines: (old, r, p) => { const [src] = pick(old, r.migratedFrom), t = payload(old[src]) || {}, d = p.split('/').pop();
      const tpl = t.MonWed || t.TueThu || t.Fri || t.Sat || t.Sun ? { Monday: t.MonWed, Wednesday: t.MonWed, Tuesday: t.TueThu, Thursday: t.TueThu, Friday: t.Fri, Saturday: t.Sat, Sunday: t.Sun } : t;
      const key = (b) => [b.start, b.end, b.activity].join('|'), want = (tpl[d] || []).map(key).sort(), got = (r.blocks || []).map(key).sort();
      return { weekday: d, set: 'main', custom: J(want) === J(got) }; },
    blockDone: (old, r) => { const [src, rest] = pick(old, r.migratedFrom), log = payload(old[src]) || {}, date = rest.split(':')[0];
      return { date, done: true, custom: Object.keys(log).some((k) => k.startsWith(date + ':') && log[k]) }; },
    settings: (old, r) => { const a = payload(old[r.migratedFrom]); return a ? { auto: { workoutsOn: !!a.workoutsOn, groceryOn: !!a.groceryOn, groceryWeekday: a.groceryWeekday == null ? 6 : a.groceryWeekday } } : null; },
  },
};

// Clock and Calendar, written from the old pages (apps/clock.html, apps/calendar.html), not from the converter
const zoneOk = (tz) => { try { new Intl.DateTimeFormat('en', { timeZone: tz }); return /\//.test(tz) || tz === 'UTC'; } catch (e) { return false; } };
const localDay = (ms, tz) => { const f = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(ms)), g = (t) => f.find((x) => x.type === t).value; return { date: g('year') + '-' + g('month') + '-' + g('day'), startedAt: g('year') + '-' + g('month') + '-' + g('day') + 'T' + g('hour') + ':' + g('minute') + ':' + g('second') }; };
SPECS.clock = {
  alarms: (old, r) => { const o = itemOf(old, r.migratedFrom); if (!o) return null;
    return { id: o.id, time: o.time, label: String(o.label || '').trim(), days: [...new Set(o.days || [])].sort((a, b) => a - b), sound: o.sound || 'chime', on: o.on !== false }; },
  focusSessions: (old, r, p, ctx) => { const [src, i] = pick(old, r.migratedFrom), o = list(old, src)[+i]; if (!o) return null; const at = Date.parse(o.date), t = localDay(at, ctx.zone);
    return { minutes: o.minutes, task: o.task || '', at, date: t.date, startedAt: t.startedAt, source: o.source || 'clock' }; },
  settings: (old, r, p, ctx) => { const m = /^clock-profiles\/([^/]+)\/data#(.+)$/.exec(r.migratedFrom || ''); if (!m) return null; const D = (k) => 'clock-profiles/' + m[1] + '/data/' + k, e = {};
    for (const k of m[2].split(',')) {
      if (k === 'timers') e.timers = list(old, D(k)).filter((t) => t && t.id).map((t) => { const run = !!(t.running && t.startedAt && t.remainingAtStart != null && t.remainingAtStart > 0);   // running: ends at startedAt + remainingAtStart
        return { id: t.id, name: t.name, total: t.total, run, left: run ? t.remainingAtStart : Number(t.remaining), endAt: run ? t.startedAt + t.remainingAtStart * 1000 : 0 }; });
      if (k === 'stopwatch') { const w = payload(old[D(k)]) || {}; e.stopwatch = w.running && w.startTs ? { run: true, startAt: w.startTs, acc: 0, laps: w.laps || [] } : { run: false, startAt: 0, acc: w.elapsedMs || 0, laps: w.laps || [] }; }
      if (k === 'worldCities') e.worldCities = list(old, D(k)).filter((c) => c && c.tz && zoneOk(c.tz)).map((c) => { const x = { id: c.id, label: String(c.label).slice(0, 40), tz: c.tz }; if (Number.isFinite(c.lat) && Number.isFinite(c.lon)) { x.lat = +c.lat.toFixed(2); x.lon = +c.lon.toFixed(2); } return x; });
      if (k === 'focusGoal') { const g = parseInt((old[D(k)] || {}).value, 10); e.focusGoal = g > 0 ? g : 180; }   // old: parseInt(value) || 180
      if (k === 'history') e.history = list(old, D(k)).slice(0, 200);
    }
    return e; },
};
SPECS.calendar = {
  occasions: (old, r) => { const o = itemOf(old, r.migratedFrom); if (!o) return null; const birthdays = /\/birthdays#/.test(r.migratedFrom);
    return { name: String(o.name).trim(), month: Number(o.month), day: Number(o.day), categoryId: birthdays ? 'cat-birthday' : o.categoryId || 'cat-birthday', circle: o.circle === 'C' ? 'close' : 'other', year: null, note: '', remind: 'day' }; },   // the old page had no note or remind: the new app's own defaults
  occasionCategories: (old, r) => { const BUILT = { 'cat-birthday': ['Birthday', 'cake'], 'cat-anniversary': ['Anniversary', 'heart'] }, [src, id] = pick(old, r.migratedFrom);
    if (src === 'default') return BUILT[id] ? { name: BUILT[id][0], icon: BUILT[id][1] } : null;
    const o = itemOf(old, r.migratedFrom); return o ? { name: String(o.name).trim(), icon: BUILT[o.id] ? BUILT[o.id][1] : 'bell' } : null; },
};

async function fieldCheck(name, old, newDocs, ctx = {}) {
  const sp = SPECS[name]; if (!sp) return [{ name: 'Every copied record checked against the old data', old: 'a check', new: 'none for this app', pass: false }];
  let n = 0, bad = 0; const unchecked = new Set(), cache = {};
  for (const p of Object.keys(newDocs)) {
    const m = /^(users|households)\/[^/]+\/([^/]+)\/[^/]+$/.exec(p); if (!m) continue;
    const f = sp[m[2]]; if (!f) { unchecked.add(m[2]); continue; }
    const rec = newDocs[p]; n++;
    let e = null; try { e = rec.migratedFrom ? await f(old, rec, p, ctx, cache) : null; } catch { e = null; }
    if (!e) { bad++; continue; }
    const { custom, ...want } = e;
    if (custom === false || !Object.keys(want).every((k) => J(rec[k]) === J(want[k]))) bad++;
  }
  return [{ name: 'Copied records whose every field matches the old data (checked independently)', old: n, new: n - bad, pass: bad === 0 },
    { name: 'Record kinds written without an independent check', old: 0, new: unchecked.size, pass: unchecked.size === 0 }];
}
module.exports = { fieldCheck, SPECS };
