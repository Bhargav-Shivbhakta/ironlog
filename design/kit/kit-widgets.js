// Demo widgets for the kit page: made-up sample data, bodies per size built from kit components only.
// A real widget (features/<app>/widget/) has the same shape: {type, app, title, icon, load(size)}.
import { icon } from '../../core/ui/icon.js';
import { rowFit } from '../../core/widgets/layout.js';
import { createRegistry } from '../../core/widgets/registry.js';

const bar = (name, text, v) => `<div class="meter"><div class="meter-top"><b>${name}</b><span>${text}</span></div><div class="bar"><span style="--v:${v}%"></span></div></div>`;
const rows = (items, base = 102) => items.map((t, i) => `<div class="wrow${rowFit(base + i * 30)}"><span class="t">${t[0]}</span><span class="tm">${t[1]}</span></div>`).join('');
const ring = (n, label, pct, px = 96) => { const r = px / 2 - 8, c = 2 * Math.PI * r; return `<div class="ring" role="img" aria-label="${n} ${label}"><svg width="${px}" height="${px}" viewBox="0 0 ${px} ${px}" aria-hidden="true"><circle class="track" cx="${px / 2}" cy="${px / 2}" r="${r}" fill="none" stroke-width="9"/><circle class="value" cx="${px / 2}" cy="${px / 2}" r="${r}" fill="none" stroke-width="9" stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${(c * (1 - pct)).toFixed(1)}"/></svg><div class="ring-label"><b>${n}</b><small>${label}</small></div></div>`; };

const MEALS = [['Breakfast, oats and banana', '420'], ['Lunch, lentil soup', '510'], ['Snack, yoghurt', '140'], ['Dinner, tray bake', '650'], ['Evening tea', '20'], ['Fruit', '90']];
const TASKS = [['Call the dentist', '9:00'], ['Pay the water bill', '12:00'], ['Plan Saturday dinner', '18:00'], ['Back up photos', 'Fri'], ['Water the plants', 'Sat'], ['Renew library books', 'Sun'], ['Order a birthday card', 'Mon']];
const SETS = [['Squat, 4 × 6', '80 kg'], ['Romanian deadlift, 3 × 8', '70 kg'], ['Split squat, 3 × 10', '16 kg'], ['Calf raise, 3 × 12', '40 kg'], ['Plank, 3 × 45 s', ''], ['Stretch, 5 min', '']];

const wait = ms => new Promise(r => setTimeout(r, ms));
const d = (type, app, title, ic, load) => ({ type, app, title, icon: ic, load: async s => { await wait(120); return load(s); } });

export function demoRegistry() {
  const r = createRegistry();
  r.register(d('diet', 'diet', 'Diet', 'utensils', s => s === 'S' ? `<p class="widget-big">760</p><p class="widget-sub">kcal left</p>`
    : s === 'M' ? `<div class="wb-row">${ring('760', 'kcal left', .62, 88)}<div class="stack">${bar('Protein', '68 of 120 g', 57)}${bar('Carbs', '140 of 220 g', 64)}</div></div>`
    : `<div class="wb-row">${ring('760', 'kcal left', .62, 112)}<div class="stack">${bar('Protein', '68 of 120 g', 57)}${bar('Carbs', '140 of 220 g', 64)}${bar('Fat', '31 of 65 g', 48)}</div></div>${rows(MEALS, 246)}<div class="widget-foot"><button type="button" class="btn btn--secondary btn--s" data-act="noop">${icon('plus')}Add a meal</button></div>`));
  r.register(d('todo', 'todo', 'To-Do', 'circle-check-big', s => s === 'S' ? `<p class="widget-big">4</p><p class="widget-sub">left today</p>`
    : `<p class="widget-sub">4 left today</p>${rows(TASKS, s === 'M' ? 102 : 154)}${s === 'M' ? '' : `<div class="widget-foot"><button type="button" class="btn btn--secondary btn--s" data-act="noop">${icon('plus')}Add a task</button></div>`}`));
  r.register(d('training', 'training', 'Training', 'dumbbell', s => s === 'S' ? `<p class="widget-big">Lower</p><p class="widget-sub">next, 6:30 pm</p>`
    : `<p class="widget-sub">Lower body, 6 exercises</p>${rows(SETS, 154)}<div class="widget-foot"><button type="button" class="btn btn--primary btn--s" data-act="noop">${icon('play')}Start</button></div>`));
  r.register(d('water', 'diet', 'Water', 'droplet', s => `<p class="widget-big">1,250<small class="widget-sub"> ml</small></p>${bar('Goal', '1,250 of 2,000 ml', 62)}${s === 'S' || s === 'M' ? '' : `<div class="widget-foot"><button type="button" class="chip" data-act="noop">${icon('plus', 'icon--s')}+250 ml</button></div>`}`));
  r.register(d('budget', 'budget', 'Budget', 'wallet', s => `<p class="widget-big">£412</p><p class="widget-sub">left this month</p>${s === 'S' ? '' : bar('Groceries', '£188 of £400', 47)}`));
  r.register({ type: 'broken', app: 'skin', title: 'Skin', icon: 'sparkles', load: async () => { throw new Error('offline'); } });
  return r;
}

export const DEMO_LAYOUT = [
  { id: 'training-1', type: 'training', size: 'T' }, { id: 'todo-1', type: 'todo', size: 'W' }, { id: 'diet-1', type: 'diet', size: 'L' },
  { id: 'water-1', type: 'water', size: 'M' }, { id: 'diet-2', type: 'diet', size: 'S' }, { id: 'budget-1', type: 'budget', size: 'S' }, { id: 'todo-2', type: 'todo', size: 'M' },
];
