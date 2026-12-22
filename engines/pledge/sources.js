// What a pledge can tick itself from. The catalogue is the live `SRC` (22 sources, ids and rules kept) plus two new ones (`sleep`, `focus`).
// `evaluate(src, facts, ctx)` is the live `sourceDone` with the reading taken out: it gets plain facts (see readers.js) and returns the Set of
// dates that count. The logic of each branch is copied from apps/pledge.html (golden-sources.test.js proves it on the same data).
// Words follow U-10: a name, and one short line.
import { addDays, dow, between } from './core.js';

export const SRC_GROUPS = ['Schedule', 'Training', 'Diet', 'Skin', 'Home', 'Health', 'Outside', 'Overall'];
// app: the app that ticks it (its colour and icon in the UI); needs: what the person must have
export const SRC = {
  schedule: { g: 'Schedule', app: 'schedule', icon: 'calendar-clock', label: 'One block', sub: 'Ticks when you tick that block.' },
  daypct: { g: 'Schedule', app: 'schedule', icon: 'calendar-clock', label: 'Whole day', sub: 'Ticks when enough of the day is done.', p: 'pct' },
  morning: { g: 'Schedule', app: 'schedule', icon: 'calendar-clock', label: 'Morning blocks', sub: 'Ticks when the early blocks are done.', p: 'before' },
  gym: { g: 'Training', app: 'training', icon: 'dumbbell', label: 'Session', sub: 'Ticks when you log a workout.' },
  cardio: { g: 'Training', app: 'training', icon: 'dumbbell', label: 'Cardio', sub: 'Ticks when you log cardio.' },
  volume: { g: 'Training', app: 'training', icon: 'dumbbell', label: 'Lift more than last time', sub: 'Ticks when you lift more than last time.' },
  weigh: { g: 'Training', app: 'training', icon: 'dumbbell', label: 'Weigh-in', sub: 'Ticks when you log your weight.' },
  pace: { g: 'Training', app: 'training', icon: 'dumbbell', label: 'On weight pace', sub: 'Ticks when your weight is on the plan line.' },
  weightgoal: { g: 'Training', app: 'training', icon: 'dumbbell', label: 'Reach a weight', sub: 'One goal: get to your target weight.' },
  steps: { g: 'Training', app: 'training', icon: 'dumbbell', label: 'Steps', sub: 'Ticks when you reach your step count.', p: 'steps' },
  diet: { g: 'Diet', app: 'diet', icon: 'apple', label: 'All meals', sub: 'Ticks when every planned meal is eaten.' },
  protein: { g: 'Diet', app: 'diet', icon: 'apple', label: 'Protein target', sub: 'Ticks when you reach your protein goal.' },
  calories: { g: 'Diet', app: 'diet', icon: 'apple', label: 'Calorie range', sub: 'Ticks when a finished day is in range.' },
  skin: { g: 'Skin', app: 'skin', icon: 'sparkles', label: 'Any step', sub: 'Ticks when you do a routine step.' },
  skinfull: { g: 'Skin', app: 'skin', icon: 'sparkles', label: 'Full routine', sub: 'Ticks when you do your fullest routine.' },
  chore: { g: 'Home', app: 'chores', icon: 'spray-can', label: 'One chore', sub: 'Ticks when that chore is done.' },
  chores_all: { g: 'Home', app: 'chores', icon: 'spray-can', label: 'All chores due', sub: 'Ticks when every chore due is done.' },
  todo: { g: 'Home', app: 'todo', icon: 'circle-check-big', label: 'To-do all done', sub: 'Ticks when the day\'s tasks are done.' },
  todon: { g: 'Home', app: 'todo', icon: 'circle-check-big', label: 'Finish N tasks', sub: 'Ticks when you finish enough tasks.', p: 'n' },
  water: { g: 'Home', app: 'water', icon: 'droplet', label: 'Water goal', sub: 'Ticks when you reach your water goal.' },
  watern: { g: 'Home', app: 'water', icon: 'droplet', label: 'Water amount', sub: 'Ticks when you drink enough litres.', p: 'litres' },
  sleep: { g: 'Health', app: 'clock', icon: 'moon', label: 'Sleep', sub: 'Ticks when you sleep long enough.', p: 'hours', isNew: true },
  focus: { g: 'Health', app: 'clock', icon: 'timer', label: 'Focus time', sub: 'Ticks when you focus long enough.', p: 'minutes', isNew: true },
  github: { g: 'Outside', app: 'github', icon: 'link', label: 'GitHub activity', sub: 'Ticks when you push code or open a pull request.', isNew: true },
  strava: { g: 'Outside', app: 'strava', icon: 'footprints', label: 'Strava activity', sub: 'Ticks when you record an activity.', isNew: true },
  overall: { g: 'Overall', app: 'today', icon: 'house', label: 'Overall score', sub: 'Ticks when your day score is high enough.', p: 'opct' },
};
export const TYPES = Object.keys(SRC);
export function srcText(s) {
  if (!s) return ''; const d = SRC[s.type]; if (!d) return '';
  if (s.type === 'schedule') return 'Schedule · ' + (s.name || '');
  if (s.type === 'chore') return 'Chore · ' + (s.name || '');
  if (s.type === 'steps') return 'Steps · ' + Number(s.min || 10000).toLocaleString('en-US') + '+';
  if (s.type === 'weightgoal') return 'Weight · ' + (s.dir === 'up' ? 'up to ' : 'down to ') + s.target + ' kg';
  if (s.type === 'daypct') return 'Schedule · ' + (s.pct || 80) + '% of the day';
  if (s.type === 'morning') return 'Schedule · before ' + (s.before || '07:00');
  if (s.type === 'todon') return 'To-do · ' + (s.n || 3) + '+ tasks';
  if (s.type === 'watern') return 'Water · ' + (s.litres || 3) + ' L';
  if (s.type === 'sleep') return 'Sleep · ' + (s.hours || 7) + '+ h';
  if (s.type === 'focus') return 'Focus · ' + (s.minutes || 60) + '+ min';
  if (s.type === 'overall') return 'Overall · ' + (s.pct || 80) + '%+';
  return d.g + ' · ' + d.label;
}
// the options a source starts with when it is picked (live `pickSrc`)
export function sourceDefaults(t) {
  const s = { type: t };
  if (t === 'steps') s.min = 10000; if (t === 'daypct' || t === 'overall') s.pct = 80; if (t === 'morning') s.before = '07:00';
  if (t === 'todon') s.n = 3; if (t === 'watern') s.litres = 3; if (t === 'sleep') s.hours = 7; if (t === 'focus') s.minutes = 60; if (t === 'weightgoal') s.dir = 'down';
  return s;
}
// a plain name for a new pledge made from this source (live `dflt`, widened)
export const DEFAULT_TITLES = { daypct: 'Finish the day\'s blocks', morning: 'Own my mornings', cardio: 'Do my cardio', volume: 'Lift more than last time', pace: 'Stay on weight pace', protein: 'Hit my protein', calories: 'Stay in my calorie range', skinfull: 'Do my full skin routine', chores_all: 'Do every chore due', todon: 'Finish my tasks', watern: 'Drink enough water', overall: 'Keep my day on track', gym: 'Train as planned', weigh: 'Weigh in every day', water: 'Hit my water goal', diet: 'Eat every planned meal', steps: 'Hit my steps', todo: 'Finish my to-dos', skin: 'Do my skin routine', weightgoal: 'Reach my goal weight', sleep: 'Sleep enough', focus: 'Focus every day', github: 'Code every day', strava: 'Record an activity' };
// the live submit checks (plain messages); returns null when fine
export function checkSource(s) {
  if (!s || !s.type || !SRC[s.type]) return 'Choose what it tracks';
  if (s.type === 'schedule' && !s.name) return 'Choose a Schedule block';
  if (s.type === 'chore' && !s.id && !s.name) return 'Choose a chore';
  if (s.type === 'steps' && !(s.min > 0)) return 'Enter a step count';
  if (s.type === 'weightgoal' && !(Number(s.target) > 0)) return 'Enter your target weight';
  if (s.type === 'sleep' && !(Number(s.hours) > 0)) return 'Enter the hours of sleep';
  if (s.type === 'focus' && !(Number(s.minutes) > 0)) return 'Enter the minutes of focus';
  return null;
}
// which facts a source needs (the reader loads only these)
export const NEEDS = { schedule: ['blocks'], daypct: ['blocks'], morning: ['blocks'], gym: ['gym'], weigh: ['gym'], steps: ['gym'], weightgoal: ['gym'], pace: ['gym'], cardio: ['cardio'], volume: ['lifts'], water: ['water'], watern: ['water'],
  diet: ['diet'], protein: ['diet'], calories: ['diet'], todo: ['tasks'], todon: ['tasks'], skin: ['skin'], skinfull: ['skin'], chore: ['chores'], chores_all: ['chores'], overall: ['scores'], sleep: ['sleep'], focus: ['focus'], github: ['github'], strava: ['strava'] };

// weight plan line (live `planPath` / `planExpected`), made general: one straight line from the start weight to the target between two dates, with a band.
// goal = {start, startDate, target, endDate, band}; the live code also read the first owner's own phase table, which is not ported (P-1, README).
export function planPath(goal) {
  if (!goal || !goal.startDate || !goal.endDate) return null; const b = goal.band || 1;
  return [{ date: goal.startDate, w: goal.start, lo: goal.start, hi: goal.start }, { date: goal.endDate, w: goal.target, lo: goal.target - b, hi: goal.target + b }];
}
export function planExpected(pts, date) {
  if (date <= pts[0].date) return { w: pts[0].w, lo: pts[0].lo, hi: pts[0].hi };
  for (let i = 1; i < pts.length; i++) {
    if (date <= pts[i].date) { const a = pts[i - 1], b = pts[i], span = between(a.date, b.date) || 1, t = between(a.date, date) / span, L = (x, y) => x + (y - x) * t; return { w: L(a.w, b.w), lo: L(a.lo, b.lo), hi: L(a.hi, b.hi) }; }
  }
  const e = pts[pts.length - 1]; return { w: e.w, lo: e.lo, hi: e.hi };
}

const each = (a, fn) => { for (const k of Object.keys(a || {})) fn(k, a[k]); };
// facts: see readers.js. ctx: {start, today, goal, dietGoal(date)->{kcal, protein}}. Returns {dates: Set, meta?}
export function evaluate(s, f, ctx) {
  const out = new Set(), T = ctx.today, start = ctx.start; let meta;
  const after = (d) => d >= start;
  switch (s.type) {
    case 'schedule': { const want = String(s.name || '').trim().toLowerCase();
      for (let d = start; d <= T; d = addDays(d, 1)) { const bl = (f.blocks && f.blocks[d]) || []; for (const b of bl) if (String(b.name || '').trim().toLowerCase() === want && b.done) { out.add(d); break; } } break; }
    case 'gym': (f.trained || []).forEach((d) => after(d) && out.add(d)); break;
    case 'weigh': (f.weighed || []).forEach((d) => after(d) && out.add(d)); break;
    case 'steps': { const min = Number(s.min) || 10000; each(f.steps, (d, v) => after(d) && v >= min && out.add(d)); break; }
    case 'weightgoal': { const ds = Object.keys(f.weights || {}).filter(after).sort(), t = Number(s.target);
      ds.forEach((d) => { if (s.dir === 'up' ? f.weights[d] >= t : f.weights[d] <= t) out.add(d); });
      meta = { first: ds.length ? f.weights[ds[0]] : null, now: ds.length ? f.weights[ds[ds.length - 1]] : null }; break; }
    case 'water': each(f.water, (d, w) => after(d) && w.total >= w.goal && out.add(d)); break;
    case 'watern': { const need = (Number(s.litres) || 1) * 1000; each(f.water, (d, w) => after(d) && w.total >= need && out.add(d)); break; }
    case 'diet': each(f.dietMeals, (d, r) => after(d) && r.t && r.e === r.t && out.add(d)); break;
    case 'todo': each(f.tasksDue, (d, r) => after(d) && r.t && r.d === r.t && out.add(d)); break;
    case 'skin': each(f.skinCnt, (d) => after(d) && out.add(d)); break;
    case 'chore': { const cd = f.choreDone || {}; [cd[s.id], cd['n:' + s.name]].forEach((set) => set && set.forEach((d) => after(d) && out.add(d))); break; }
    case 'daypct': case 'morning':
      for (let d = start; d <= T; d = addDays(d, 1)) {
        const blocks = (f.blocks && f.blocks[d]) || []; let idx = blocks.map((b, i) => i);
        if (s.type === 'morning') { const cut = s.before || '07:00'; idx = idx.filter((i) => String(blocks[i].start || '99:99') < cut); }
        if (!idx.length) continue;
        const dn = idx.filter((i) => blocks[i].done).length;
        if (s.type === 'morning' ? dn === idx.length : dn / idx.length >= (Number(s.pct) || 80) / 100) out.add(d);
      } break;
    case 'cardio': (f.cardio || []).forEach((d) => after(d) && out.add(d)); break;
    case 'volume': { const rows = (f.lifts || []).slice().sort((a, b) => (a.date < b.date ? -1 : 1)), last = {};
      rows.forEach((r) => { const prev = last[r.label]; if (prev != null && r.vol > prev && r.date >= start) out.add(r.date); last[r.label] = r.vol; }); break; }
    case 'pace': { const pts = planPath(ctx.goal);
      if (pts) for (let d = start; d <= T; d = addDays(d, 1)) {
        const ws = []; for (let k = 0; k < 7; k++) { const w = (f.weights || {})[addDays(d, -k)]; if (w) ws.push(w); }
        if (!ws.length) continue;
        const avg = ws.reduce((x, y) => x + y, 0) / ws.length, e = planExpected(pts, d), half = Math.max(0.4, (e.hi - e.lo) / 2);
        if (avg <= e.w + half) out.add(d);
      } break; }
    case 'protein': case 'calories':
      each(f.dietNutrition, (d, n) => {
        if (d < start) return; const g = ctx.dietGoal ? ctx.dietGoal(d) || {} : {}, gk = g.kcal || 0, gp = g.protein || 0;
        if (s.type === 'protein') { if (gp && n.p >= gp * 0.9) out.add(d); } else if (d < T && gk && n.k >= gk * 0.88 && n.k <= gk * 1.06) out.add(d);
      }); break;
    case 'skinfull': { const cnt = f.skinCnt || {}, peak = Math.max(0, ...Object.keys(cnt).map((d) => cnt[d])); if (peak) Object.keys(cnt).forEach((d) => { if (d >= start && cnt[d] >= peak) out.add(d); }); break; }
    case 'chores_all': {
      const list = f.chores || [], doneBy = f.choreDone || {};
      for (let d = start; d <= T; d = addDays(d, 1)) {
        let total = 0, done = 0;
        list.forEach((c) => {
          const set = doneBy[c.id] || doneBy['n:' + c.name], did = !!(set && set.has(d)); let due = false;
          if (c.freqType === 'daily') due = true;
          else if (c.freqType === 'specificDays') due = (c.days || []).includes(dow(d));
          else if (c.freqType === 'everyNDays') { if (did) due = true; else { let lastD = null; if (set) set.forEach((x) => { if (x < d && (!lastD || x > lastD)) lastD = x; }); due = lastD != null && between(lastD, d) >= (Number(c.freqDays) || 1); } }
          if (due) { total++; if (did) done++; }
        });
        if (total && done === total) out.add(d);
      } break; }
    case 'todon': each(f.doneOn, (d, n) => after(d) && n >= (Number(s.n) || 1) && out.add(d)); break;
    case 'github': case 'strava': (f[s.type] || []).forEach((d) => after(d) && out.add(d)); break;
    case 'sleep': { const need = Number(s.hours) || 7; each(f.sleep, (d, h) => after(d) && h >= need && out.add(d)); break; }
    case 'focus': { const need = Number(s.minutes) || 60; each(f.focus, (d, m) => after(d) && m >= need && out.add(d)); break; }
    case 'overall': { const need = Number(s.pct) || 80; each(f.scores, (d, v) => after(d) && Number(v) >= need && out.add(d)); break; }
    default: break;
  }
  return meta ? { dates: out, meta } : { dates: out };
}
