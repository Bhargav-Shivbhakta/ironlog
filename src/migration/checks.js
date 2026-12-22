'use strict';
// Before/after count checks (DATA-MODEL 4.3). Old numbers come from the export itself, new numbers from the converted
// documents, so a converter bug cannot hide in both. The report holds counts and pass/fail only, never values (P-9).
const { payload } = require('./util');
const { SHAREABLE } = require('./kinds');

const under = (docs, re) => Object.keys(docs).filter(p => re.test(p));
const count = (docs, re) => under(docs, re).length;
const sum = (arr, f) => arr.reduce((n, x) => n + f(x), 0);
const arr = (docs, p) => payload(docs[p]) || [];

function runChecks(exp, out, cfg, reported) {
  const d = exp.docs, o = out.docs, rows = [], kindIn = k => Object.keys(o).filter(p => new RegExp('^(users/[^/]+|households/[^/]+)/' + k + '/').test(p));
  const add = (name, oldN, newN, note) => rows.push({ name, old: oldN, new: newN, pass: oldN === newN, note: note || '' });
  const st = payload(d['apps/nourish-diet-v2/data/state']) || {};
  const wl = under(d, /^profiles\/[^/]+\/workoutLogs\//);
  const setsIn = x => sum(x.exercises || [], e => (e.sets || []).length);
  add('Workouts', wl.length, kindIn('workouts').length);
  add('Workout sets', sum(wl, p => setsIn(d[p])), sum(kindIn('workouts'), p => sum(Object.values(o[p].exercises), e => e.sets.length)));
  add('Cardio sessions', sum(under(d, /\/cardioLogs\//), p => (d[p].entries || []).length), kindIn('cardio').length);
  add('Check-ins', count(d, /\/dailyLogs\//), kindIn('checkins').length);
  const hubDays = sum(under(d, /^hub-profiles\/[^/]+\/(?:data\/)?water$/), p => Object.keys((payload(d[p]) || {}).sips || {}).length);
  const hub = name => { const k = Object.keys(d).find(p => (p.toLowerCase() === 'hub-profiles/' + name + '/water' || p.toLowerCase() === 'hub-profiles/' + name + '/data/water')); return k ? ((payload(d[k]) || {}).sips || {}) : {}; };
  const gymOnly = under(d, /\/dailyLogs\//).filter(p => d[p].water && !hub(p.split('/')[1])[d[p].date]).length;
  add('Water days (Hub days + Training-only days)', hubDays + gymOnly, kindIn('water').length);
  add('Diary entries', (st.diary || []).length, kindIn('diary').length);
  add('Calories, all diary entries (sum)', sum(st.diary || [], x => (x.nutrition || {}).calories || 0), sum(kindIn('diary'), p => (o[p].nutrition || {}).calories || 0), 'exact');
  add('Foods', (st.foods || []).length, kindIn('foods').length);
  add('Recipes', (st.recipes || []).length, kindIn('recipes').length);
  add('Meals', (st.meals || []).length, kindIn('meals').length);
  add('Chores', arr(d, 'apps/chores/data/chores').length, kindIn('chores').length);
  add('Chore completions', arr(d, 'apps/chores/data/history').length, kindIn('choreLog').length);
  const ev = new Set(); under(d, /^schedule-profiles\/[^/]+\/data\/events$/).forEach(p => arr(d, p).forEach(e => ev.add(e.id)));
  add('Events (unique ids)', ev.size, kindIn('events').length);
  const tasks = sum(under(d, /^todo-profiles\/[^/]+\/data\/tasks$|^todo-shared\/tasks$/), p => arr(d, p).length);
  add('Tasks (personal + shared)', tasks, kindIn('tasks').length);
  add('Tasks done / open (done count)', sum(under(d, /^todo-profiles\/[^/]+\/data\/tasks$|^todo-shared\/tasks$/), p => arr(d, p).filter(t => t.done).length), kindIn('tasks').filter(p => o[p].done).length);
  const shared = arr(d, 'todo-shared/tasks').length;
  add('Shared tasks are household records with owner null', shared, kindIn('tasks').filter(p => /^households\//.test(p) && o[p].owner === null).length);
  // Every new record has the five fields (exceptions 1-2: user doc, households, members, people).
  const exempt = p => /^households\/[^/]+(\/members\/[^/]+|\/people\/[^/]+)?$/.test(p);
  const bad = Object.keys(o).filter(p => !exempt(p) && ['owner', 'createdBy', 'createdAt', 'updatedBy', 'updatedAt'].some(f => !(f in o[p])));
  add('Records missing owner or stamps', 0, bad.length);
  add('Personal records whose owner is not the space owner', 0, Object.keys(o).filter(p => /^users\//.test(p) && o[p].owner !== p.split('/')[1]).length);
  const people = new Set(Object.keys(o).filter(p => /\/people\//.test(p)).map(p => p.split('/').pop()));
  add('Household records whose owner is not null or a household person', 0, Object.keys(o).filter(p => /^households\/[^/]+\/[^/]+\/[^/]+$/.test(p) && !exempt(p) && !(o[p].owner === null || people.has(o[p].owner))).length);
  add('Share docs (one per shareable kind per person, all view only)', cfg.people ? Object.keys(cfg.people).length * SHAREABLE.length : 0, Object.keys(o).filter(p => /^users\/[^/]+\/shares\//.test(p) && o[p].level === 'view').length);
  add('Records without migratedFrom', 0, Object.keys(o).filter(p => !o[p].migratedFrom).length);
  return { rows, reported, pass: rows.every(r => r.pass) };
}
module.exports = { runChecks };
