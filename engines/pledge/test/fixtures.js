// Seeded random made-up pledges (no personal data), shaped like the live records.
export function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
const pick = (r, a) => a[Math.floor(r() * a.length)];
const p2 = (n) => String(n).padStart(2, '0');
const key = (dt) => dt.getFullYear() + '-' + p2(dt.getMonth() + 1) + '-' + p2(dt.getDate());
const add = (k, n) => { const d = new Date(k + 'T12:00:00'); d.setDate(d.getDate() + n); return key(d); };
export const shift = add;
export function randomPledge(r, T) {
  const mode = pick(r, ['days', 'days', 'perweek', 'milestone']), length = pick(r, [7, 14, 21, 28, 30, 60]);
  const start = add(T, -Math.floor(r() * (length + 8)) + 4), days = r() < 0.4 ? [0, 1, 2, 3, 4, 5, 6] : [0, 1, 2, 3, 4, 5, 6].filter(() => r() < 0.6);
  const p = { id: 'p' + Math.floor(r() * 1e6), title: 'Made-up pledge', kind: pick(r, ['own', 'linked']), mode, days: days.length ? days : [1, 3], perWeek: 1 + Math.floor(r() * 7), length, start, misses: Math.floor(r() * 4), log: {}, claimed: r() < 0.08 ? 1 : null };
  const p0 = r() < 0.5 ? 0.85 : 0.4;
  for (let d = start; d <= add(T, 2); d = add(d, 1)) if (r() < p0) p.log[d] = 1;
  if (mode === 'milestone' && r() < 0.6) p.log = {};
  if (r() < 0.1) { delete p.length; p.weeks = 1 + Math.floor(r() * 6); }
  return p;
}

// ---- a made-up person's world, in the LIVE shapes (what apps/pledge.html reads), and the same facts in the NEW record shapes ----
const D = (T, n) => add(T, n);
export function randomWorld(r, T) {
  const w = { workouts: {}, daily: {}, cardio: {}, tpl: {}, tlog: {}, water: null, diary: [], goals: { calories: 2000, protein: 120 }, tasks: [], shared: [], skin: {}, chores: [], history: [], overall: {} };
  const FULL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], labels = ['Push', 'Pull', 'Legs'];
  for (let i = 0; i < 70; i++) {
    const d = D(T, -i);
    if (r() < 0.35) w.workouts[d + ':main:' + pick(r, labels)] = { date: d, day: undefined, exercises: [{ id: 'x', name: 'Lift', sets: [{ weight: 20 + Math.floor(r() * 60), reps: 5 + Math.floor(r() * 6) }, { weight: 20 + Math.floor(r() * 60), reps: 5 }] }] };
    const dl = {}; if (r() < 0.5) dl.weight = 70 + Math.round(r() * 100) / 10; if (r() < 0.6) dl.steps = Math.floor(r() * 16000); if (r() < 0.1) dl.habits = { workout: true };
    if (Object.keys(dl).length) w.daily[d] = { date: d, ...dl };
    if (r() < 0.2) w.cardio[d] = { date: d, entries: r() < 0.5 ? [{ k: 1 }] : [], machine: r() < 0.5 ? 'Bike' : undefined };
    if (r() < 0.5) { w.tlog = w.tlog; }
  }
  for (const k of Object.keys(w.workouts)) { const m = k.split(':'); w.workouts[k].day = m[2]; }
  for (const fn of FULL) w.tpl[fn] = [{ start: '06:00', activity: 'Wake' }, { start: '07:30', activity: 'Walk' }, { start: '12:00', activity: 'Lunch' }, { start: '21:00', title: 'Read' }].filter(() => r() < 0.8);
  for (let i = 0; i < 70; i++) { const d = D(T, -i), dn = new Date(d + 'T12:00:00').getDay(); (w.tpl[FULL[dn]] || []).forEach((b, j) => { if (r() < 0.6) w.tlog[d + ':' + j] = true; }); }
  const log = {}; for (let i = 0; i < 70; i++) if (r() < 0.6) { const n = r() < 0.5 ? 1 : 2; log[D(T, -i)] = Array.from({ length: n }, () => 250 * (1 + Math.floor(r() * 4))); }
  w.water = { log, goal: r() < 0.5 ? 2000 : 0, goals: { [D(T, -3)]: 3000 } };
  for (let i = 0; i < 70; i++) { const d = D(T, -i); if (r() < 0.6) for (let m = 0; m < 3; m++) w.diary.push({ profileId: 'ana', date: d, status: r() < 0.8 ? 'eaten' : 'skipped', servings: 1, recipeServings: r() < 0.5 ? 1 : 2, replaced: r() < 0.05, nutrition: { calories: 500 + Math.floor(r() * 400), protein: 20 + Math.floor(r() * 50) } }); }
  for (let i = 0; i < 70; i++) { const d = D(T, -i); if (r() < 0.5) for (let m = 0; m < 3; m++) w.tasks.push({ id: 't' + i + m, due: d, done: r() < 0.7, completedOn: r() < 0.7 ? d : undefined }); if (r() < 0.3) w.shared.push({ id: 's' + i, done: true, completedOn: d }); }
  for (let i = 0; i < 70; i++) { const d = D(T, -i); if (r() < 0.6) for (let m = 0; m < (r() < 0.5 ? 2 : 4); m++) w.skin[d + ':s' + m] = true; }
  w.chores = [{ id: 'c1', name: 'Dishes', freqType: 'daily', assignedTo: ['Ana'] }, { id: 'c2', name: 'Bins', freqType: 'specificDays', days: [2, 5], assignedTo: ['Ana', 'Bo'] }, { id: 'c3', name: 'Floors', freqType: 'everyNDays', freqDays: 3, assignedTo: ['Ana'] }, { id: 'c4', name: 'Other', freqType: 'daily', assignedTo: ['Bo'] }, { id: 'c5', name: 'Gone', freqType: 'daily', active: false }];
  for (let i = 0; i < 70; i++) { const d = D(T, -i); for (const c of w.chores) if (r() < 0.55) w.history.push(r() < 0.8 ? { choreId: c.id, task: c.name, date: d } : { task: c.name, date: d }); if (r() < 0.05) w.history.push({ kind: 'pass', choreId: 'c1', date: d }); }
  for (let i = 0; i < 70; i++) if (r() < 0.6) w.overall[D(T, -i)] = Math.floor(r() * 100);
  return w;
}
export const GOAL = { start: 82, startDate: '2026-01-01', target: 74, endDate: '2026-12-31', band: 1 };
// the same world as new-shape records
export function toRecords(w, T) {
  const rec = { checkins: [], workouts: [], cardio: [], water: [], diary: [], tasks: [], skinDone: [], chores: [], choreLog: [], dailyScores: [] };
  for (const [d, v] of Object.entries(w.daily)) rec.checkins.push({ date: d, weight: v.weight, steps: v.steps, habits: v.habits });
  for (const v of Object.values(w.workouts)) rec.workouts.push({ date: v.date, day: v.day, exercises: v.exercises });
  for (const v of Object.values(w.cardio)) rec.cardio.push(v);
  for (const [d, a] of Object.entries(w.water.log)) rec.water.push({ date: d, sips: a.map((ml) => ({ ml })), goalMl: w.water.goals[d] || undefined });
  w.diary.forEach((x) => rec.diary.push(x));
  w.tasks.concat(w.shared).forEach((x) => rec.tasks.push(x));
  for (const k of Object.keys(w.skin)) rec.skinDone.push({ date: k.split(':')[0], done: true });
  w.chores.forEach((c) => rec.chores.push(c)); w.history.forEach((x) => rec.choreLog.push(x));
  for (const [d, v] of Object.entries(w.overall)) rec.dailyScores.push({ date: d, score: v });
  return rec;
}
export function fakeStore(rec) {
  const ok = (v, [f, op, x]) => (op === '>=' ? v[f] >= x : op === '==' ? v[f] === x : true);
  return { me: () => 'ana', query: async (kind, where = []) => (rec[kind] || []).filter((v) => where.every((c) => ok(v, c))).map((v) => ({ ...v })) };
}
// a Firestore-like tree of the live document paths, enough for the live `sourceDone` (collection().doc().collection().doc().get(), where(FieldPath.documentId(), '>=', x).get())
export function liveDb(w, owner) {
  const j = (v) => ({ json: JSON.stringify(v) }), docs = {};
  const lc = owner.toLowerCase();
  for (const [k, v] of Object.entries(w.workouts)) docs[`profiles/${lc}/workoutLogs/${k}`] = v;
  for (const [d, v] of Object.entries(w.daily)) docs[`profiles/${lc}/dailyLogs/${d}`] = v;
  for (const [d, v] of Object.entries(w.cardio)) docs[`profiles/${lc}/cardioLogs/${d}`] = v;
  docs[`schedule-profiles/${owner}/data/dayTemplates`] = j(w.tpl); docs[`schedule-profiles/${owner}/data/templateLog`] = j(w.tlog);
  docs[`hub-profiles/${owner}/data/water`] = j(w.water); docs[`hub-profiles/${owner}/data/overallLog`] = j(w.overall);
  docs[`apps/nourish-diet-v2/data/state`] = j({ diary: w.diary, profiles: { [lc]: { goals: w.goals } } });
  docs[`todo-profiles/${owner}/data/tasks`] = j(w.tasks); docs[`todo-shared/tasks`] = j(w.shared);
  docs[`skin-profiles/${owner}/data/stepLog`] = j(w.skin);
  docs[`apps/chores/data/chores`] = j(w.chores); docs[`apps/chores/data/history`] = j(w.history);
  const snap = (path, data) => ({ id: path.split('/').pop(), exists: data !== undefined, data: () => data });
  const node = (path) => ({
    collection: (n) => node(path + (path ? '/' : '') + n), doc: (n) => node(path + '/' + n),
    get: async () => { if (docs[path] !== undefined || !Object.keys(docs).some((q) => q.startsWith(path + '/'))) return snap(path, docs[path]); const out = Object.keys(docs).filter((q) => q.startsWith(path + '/') && !q.slice(path.length + 1).includes('/')).map((q) => snap(q, docs[q])); return { forEach: (fn) => out.forEach(fn) }; },
    where: (f, op, x) => ({ get: async () => { const out = Object.keys(docs).filter((p) => p.startsWith(path + '/') && !p.slice(path.length + 1).includes('/') && p.slice(path.length + 1) >= x).map((p) => snap(p, docs[p])); return { forEach: (fn) => out.forEach(fn) }; } }),
  });
  return { uref: () => node(''), docs };
}
