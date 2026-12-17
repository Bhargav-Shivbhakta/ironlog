// A library of 40 plain pledges (pledge-ten #15), each with the right source preset; suggestions from a title (keyword table first, AI only to help), from a goal,
// and a rewrite of a vague promise into a measurable one (#20). Rules decide; AI only suggests (pledge-next §5). All text is plain (U-10).
// A template: {id, title, goal, kind 'own'|'linked', src?, mode?, days?, perWeek?, len, misses?, quit?, target?}.
import { sourceDefaults } from './sources.js';
const ALL = [0, 1, 2, 3, 4, 5, 6], WK = [1, 2, 3, 4, 5];
const T = (id, title, goal, o = {}) => ({ id, title, goal, kind: o.src ? 'linked' : 'own', mode: 'days', days: ALL, len: 21, misses: 2, ...o });
const S = (type, o = {}) => ({ ...sourceDefaults(type), ...o });
export const TEMPLATES = [
  T('walk8k', 'Walk 8,000 steps', 'move', { src: S('steps', { min: 8000 }), len: 21 }),
  T('walk10k', 'Walk 10,000 steps', 'move', { src: S('steps', { min: 10000 }), len: 14 }),
  T('train4', 'Train 4 times a week', 'move', { src: S('gym'), mode: 'perweek', perWeek: 4, len: 28 }),
  T('train3', 'Train 3 times a week', 'move', { src: S('gym'), mode: 'perweek', perWeek: 3, len: 28 }),
  T('cardio2', 'Cardio twice a week', 'move', { src: S('cardio'), mode: 'perweek', perWeek: 2, len: 28 }),
  T('lift', 'Lift more than last time', 'move', { src: S('volume'), mode: 'perweek', perWeek: 2, len: 28 }),
  T('stretch', 'Stretch for 10 minutes', 'move', { len: 30, misses: 3, target: { value: 10, unit: 'min', dir: 'up' } }),
  T('weigh', 'Weigh in every morning', 'body', { src: S('weigh'), len: 30 }),
  T('pace', 'Stay on my weight plan', 'body', { src: S('pace'), len: 28 }),
  T('goalweight', 'Reach my goal weight', 'body', { src: S('weightgoal'), mode: 'milestone', len: 60 }),
  T('water2', 'Drink my water', 'body', { src: S('water'), len: 14 }),
  T('water25', 'Water 2.5 L', 'body', { src: S('watern', { litres: 2.5 }), len: 14 }),
  T('meals', 'Eat every planned meal', 'food', { src: S('diet'), len: 14 }),
  T('protein', 'Hit my protein', 'food', { src: S('protein'), len: 14 }),
  T('calories', 'Stay in my calorie range', 'food', { src: S('calories'), len: 14 }),
  T('nosugar', 'No sugar after dinner', 'food', { quit: true, len: 14 }),
  T('nosnack', 'No late-night snacks', 'food', { quit: true, len: 14 }),
  T('breakfast', 'Eat breakfast', 'food', { len: 7, misses: 1 }),
  T('cook', 'Cook at home 5 nights', 'food', { mode: 'perweek', perWeek: 5, len: 28 }),
  T('skin', 'Skin routine every day', 'skin', { src: S('skin'), len: 14, misses: 1 }),
  T('skinfull', 'Do my full skin routine', 'skin', { src: S('skinfull'), len: 14 }),
  T('sunscreen', 'Sunscreen every morning', 'skin', { len: 21 }),
  T('sleep7', 'Sleep 7 hours', 'sleep', { src: S('sleep', { hours: 7 }), len: 21 }),
  T('bed', 'In bed by 11 pm', 'sleep', { len: 21, misses: 3 }),
  T('up7', 'Up by 7:00', 'sleep', { len: 30, misses: 3 }),
  T('nophone', 'No phone in bed', 'sleep', { quit: true, len: 21 }),
  T('mornings', 'Own my mornings', 'plan', { src: S('morning', { before: '08:00' }), days: WK, len: 21 }),
  T('day', 'Finish the day\'s blocks', 'plan', { src: S('daypct'), days: WK, len: 14 }),
  T('focus', 'Focus for an hour', 'plan', { src: S('focus', { minutes: 60 }), days: WK, len: 21 }),
  T('tasks', 'Finish three tasks', 'plan', { src: S('todon', { n: 3 }), days: WK, len: 14 }),
  T('todo', 'Clear my to-do list', 'plan', { src: S('todo'), days: WK, len: 14 }),
  T('chores', 'Do every chore due', 'home', { src: S('chores_all'), len: 14 }),
  T('tidy', 'Tidy for 10 minutes', 'home', { len: 14, target: { value: 10, unit: 'min', dir: 'up' } }),
  T('read', 'Read 20 minutes', 'mind', { len: 28, target: { value: 20, unit: 'min', dir: 'up' } }),
  T('journal', 'Write in my journal', 'mind', { len: 21 }),
  T('meditate', 'Meditate for 10 minutes', 'mind', { len: 21, target: { value: 10, unit: 'min', dir: 'up' } }),
  T('call', 'Call a friend or family', 'mind', { mode: 'perweek', perWeek: 1, len: 28 }),
  T('learn', 'Learn something new', 'mind', { mode: 'perweek', perWeek: 3, len: 28 }),
  T('save', 'Put money aside', 'money', { mode: 'perweek', perWeek: 1, len: 28 }),
  T('nospend', 'No spending on takeaway', 'money', { quit: true, len: 14 }),
];
export const GOALS = { move: 'Move', body: 'Body', food: 'Food', skin: 'Skin', sleep: 'Sleep', plan: 'Plan', home: 'Home', mind: 'Mind', money: 'Money' };
export const byId = (id) => TEMPLATES.find((t) => t.id === id) || null;
// the pledge fields a template fills in
export function fromTemplate(t, today) {
  const p = { title: t.title, why: '', kind: t.kind, mode: t.mode, days: t.days.slice(), perWeek: t.perWeek || 3, length: t.len, start: today, misses: t.misses, src: t.src ? JSON.parse(JSON.stringify(t.src)) : null };
  if (t.quit) p.quit = true; if (t.target) p.target = { ...t.target };
  if (t.mode === 'milestone') p.days = ALL.slice(); return p;
}
// keyword table: words in a title -> a source (first match wins; most specific first)
const KEYS = [
  [/\b(steps?|walk(ing)?\s*\d|10,?000|8,?000)\b/i, 'steps'], [/\bweigh[- ]?in|\bweigh myself\b/i, 'weigh'], [/\b(goal|target) weight\b|\blose \d+/i, 'weightgoal'], [/\bwater|hydrat|drink \d/i, 'water'],
  [/\b(lift|gym|workout|train(ing)?|exercise|run|jog|swim|cycle|bike)\b/i, 'gym'], [/\bcardio\b/i, 'cardio'], [/\bprotein\b/i, 'protein'], [/\bcalor(ie|y)/i, 'calories'], [/\b(meals?|eat every|breakfast plan)\b/i, 'diet'],
  [/\bskin|sunscreen|moisturi[sz]|cleanse/i, 'skin'], [/\bsleep|bed(time)?\b/i, 'sleep'], [/\bfocus|deep work|pomodoro\b/i, 'focus'], [/\bchores?|dishes|laundry|vacuum\b/i, 'chores_all'], [/\b(to-?do|tasks?|inbox zero)\b/i, 'todo'], [/\bmorning\b/i, 'morning'],
];
export function suggestSource(title) { const t = String(title || ''); for (const [re, type] of KEYS) if (re.test(t)) { const s = sourceDefaults(type); const n = /(\d[\d,]*)\s*(steps)?/.exec(t); if (type === 'steps' && n && /steps|walk/i.test(t)) s.min = Math.max(1000, Number(n[1].replace(/,/g, ''))); return s; } return null; }
// goals other apps hold -> a proposal for a pledge (pledge-ten #14); each is one tap to accept. goals: {weight:{target,dir}, steps, waterMl, protein, skin:true, sleepHours, workoutsPerWeek}
export function fromGoals(goals = {}, have = []) {
  const has = (type) => have.some((p) => p.src && p.src.type === type), out = [];
  if (goals.steps && !has('steps')) out.push({ ...fromTemplate(byId('walk8k'), ''), title: 'Walk ' + Number(goals.steps).toLocaleString('en-US') + ' steps', src: S('steps', { min: goals.steps }), why: 'From your Training goal.' });
  if (goals.workoutsPerWeek && !has('gym')) out.push({ ...fromTemplate(byId('train4'), ''), title: 'Train ' + goals.workoutsPerWeek + ' times a week', perWeek: goals.workoutsPerWeek, why: 'From your Training plan.' });
  if (goals.waterMl && !has('water')) out.push({ ...fromTemplate(byId('water2'), ''), title: 'Water ' + (Math.round(goals.waterMl / 100) / 10) + ' L', src: S('water'), why: 'From your Water goal.' });
  if (goals.protein && !has('protein')) out.push({ ...fromTemplate(byId('protein'), ''), why: 'From your Diet goal.' });
  if (goals.skin && !has('skin')) out.push({ ...fromTemplate(byId('skin'), ''), why: 'From your Skin plan.' });
  if (goals.sleepHours && !has('sleep')) out.push({ ...fromTemplate(byId('sleep7'), ''), title: 'Sleep ' + goals.sleepHours + ' hours', src: S('sleep', { hours: goals.sleepHours }), why: 'From your sleep goal.' });
  if (goals.weight && Number(goals.weight.target) > 0 && !has('weightgoal')) out.push({ ...fromTemplate(byId('goalweight'), ''), src: S('weightgoal', { dir: goals.weight.dir || 'down', target: Number(goals.weight.target) }), why: 'From your weight goal.' });
  return out;
}
// "exercise more" -> "Train 3 times a week". Plain rules; the AI (adapters.js) may offer a better line, the person picks. Returns null when the promise is already measurable.
const VAGUE = [
  [/^(exercise|work ?out|train|move|be active|get fit)( more| regularly| daily)?\.?$/i, () => ({ title: 'Train 3 times a week', src: S('gym'), mode: 'perweek', perWeek: 3 })],
  [/^(eat|be) (healthier?|better)\.?$|^eat healthy\.?$/i, () => ({ title: 'Eat every planned meal', src: S('diet') })],
  [/^(drink|hydrate)( more)?( water)?\.?$/i, () => ({ title: 'Drink my water', src: S('water') })],
  [/^(sleep|rest)( more| better)?\.?$/i, () => ({ title: 'Sleep 7 hours', src: S('sleep', { hours: 7 }) })],
  [/^(read|learn)( more)?\.?$/i, () => ({ title: 'Read 20 minutes', target: { value: 20, unit: 'min', dir: 'up' } })],
  [/^(lose|drop) weight\.?$/i, () => ({ title: 'Weigh in every morning', src: S('weigh') })],
  [/^(save|spend less)( money)?\.?$/i, () => ({ title: 'Put money aside', mode: 'perweek', perWeek: 1 })],
  [/^(relax|destress|be calm|meditate)( more)?\.?$/i, () => ({ title: 'Meditate for 10 minutes', target: { value: 10, unit: 'min', dir: 'up' } })],
  [/^(be )?(more )?(productive|organi[sz]ed)\.?$/i, () => ({ title: 'Finish three tasks', src: S('todon', { n: 3 }) })],
];
export function rewriteVague(text) { const t = String(text || '').trim(); if (!t) return null; for (const [re, f] of VAGUE) if (re.test(t)) return f(); return null; }
// how many ticks does this promise make a week? (for "is it measurable")
export const isMeasurable = (p) => !!(p && (p.kind === 'linked' || p.target || p.mode === 'perweek' || p.quit || /\d/.test(p.title || '')));
