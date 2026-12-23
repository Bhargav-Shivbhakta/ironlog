// Water's settings page (Settings v2, SPEC §5 Water): the rows that are Water's own. The template (features/settings/template.js) adds the groups every
// app shares: Notifications, Sharing, Make it yours (App icon, Today widget), Automations, Data and About. Rows only (features/settings/rows.js).
// Values are read from and written to the Water engine (engines/water: state() and set(patch), clamped there). The unit has one home, Language and
// region (Drinks): Water follows it (features/water/widget.js). Your drinks, the buttons' own names and the pantry stay in Water's own sheet.
import { drinkText } from '../../core/region/region.js';
import { AUTOMATIONS } from '../../engines/water/automations-read.js';
import { DEFAULTS } from '../../engines/water/config.js';

const on = (s) => !!s.water;
const w = (s) => s.water.eng.state();
const open = (a) => (s) => s.ctx.openApp('water', a);
async function put(s, patch) {
  const was = Object.fromEntries(Object.keys(patch).map((k) => [k, JSON.parse(JSON.stringify(w(s)[k] ?? null))]));
  await s.water.eng.set(patch);
  return async () => { await s.water.eng.set(was); };
}
const sw = (id, label, key, syn, extra = {}) => ({ id, kind: 'toggle', label, owner: 'water.' + key, show: on, syn, value: (s) => w(s)[key] !== false, rec: DEFAULTS[key] !== false, set: (s, v) => put(s, { [key]: !!v }), ...extra });
const pick = (id, label, key, opts, extra = {}) => ({ id, kind: 'pick', label, owner: 'water.' + key, show: on, opts, value: (s) => w(s)[key], rec: DEFAULTS[key], set: (s, v) => put(s, { [key]: v }), ...extra });
const withCur = (list, cur) => (cur == null || list.some(([v]) => v === cur) ? list : [...list, [cur, String(cur)]]);
const ml = (v) => drinkText(v);
const GOALS = Array.from({ length: 41 }, (_, i) => 1000 + i * 100);          // 1 to 5 litres in 100 ml steps (the old field took any amount: the current one is kept too)
// a quick button is a name and a size; the presets, plus the one you have now (your own name is kept)
const PRESETS = [['Glass', 250], ['Small glass', 200], ['Cup', 240], ['Mug', 300], ['Can', 330], ['Bottle', 500], ['Big bottle', 750], ['Litre', 1000]];
function quick(id, label, nk, sk, hide = false) {
  const val = (s) => w(s)[nk] + '|' + w(s)[sk];
  return { id, kind: 'pick', label, owner: 'water.' + sk, show: on, syn: 'quick button size glass bottle mug',
    opts: (s) => { const cur = val(s), list = [...(hide ? [['|0', 'Hidden']] : []), ...PRESETS.map(([n, v]) => [n + '|' + v, n + ' · ' + ml(v)])];
      return list.some(([v]) => v === cur) || (hide && +w(s)[sk] === 0) ? list : [[cur, w(s)[nk] + ' · ' + ml(+w(s)[sk])], ...list]; },
    value: (s) => (hide && +w(s)[sk] === 0 ? '|0' : val(s)), rec: DEFAULTS[nk] + '|' + DEFAULTS[sk],
    set: (s, v) => { const [n, size] = String(v).split('|'); return put(s, +size === 0 ? { [sk]: 0 } : { [nk]: n || w(s)[nk], [sk]: +size }); } };
}
// the two outside services: switched on, they run once at once and say plainly when they cannot (as Water's own switch did)
async function service(s, key, v) {
  const undo = await put(s, { [key]: !!v }); if (!v) return undo;
  const r = key === 'weatherGoal' ? await s.water.eng.applyWeather({ force: true }) : await s.water.eng.importHealth();
  if (r && !r.ok) throw new Error(r.message || 'Not available yet. Try again later.');
  return undo;
}
const rule = (k, label, syn) => ({ id: 'rule-' + k, kind: 'rule', label, owner: 'water.auto.' + k, show: on, syn, opts: [['do', 'Do it'], ['ask', 'Ask me'], ['off', 'Off']],
  value: (s) => s.water.eng.modes()[k], rec: AUTOMATIONS[k].mode,
  set: async (s, v) => { const was = s.water.eng.modes()[k]; await s.water.eng.setMode(k, v); return async () => { await s.water.eng.setMode(k, was); }; } });

export const SETTINGS = {
  app: 'water',
  help: 'Your daily goal and day, reminders, the quick buttons and what Water shows.',
  soon: 'Reminder sound, stop reminders once the goal is met, the page Water opens on, Delete Water data',
  summary: (s) => (s.water ? ml(w(s).goal) : ''),
  notifications: [
    sw('rem', 'Reminders', 'rem', 'remind drink nudge'),
    pick('snooze', 'Snooze a reminder', 'snooze', [[5, '5 min'], [10, '10 min'], [15, '15 min'], [20, '20 min'], [30, '30 min']], { show: (s) => on(s) && w(s).rem, syn: 'later minutes' }),
    sw('repeat', 'Repeat the plan every day', 'repeat', 'same plan daily', { show: (s) => on(s) && w(s).rem }),
    pick('every', 'Plan a reminder every', 'every', [[1, '1 hour'], [2, '2 hours'], [3, '3 hours'], [4, '4 hours']], { show: (s) => on(s) && w(s).rem, syn: 'auto plan hours' }),
    { ...sw('notif', 'Notify in this browser', 'notif', 'browser notification while open'), rec: false, value: (s) => !!w(s).notif,
      set: async (s, v) => { const undo = await put(s, { notif: !!v }); if (v) s.ctx.askPermission?.(); return undo; } },          // the permission is asked the one way the app asks it (Notifications)
  ],
  groups: [
    { id: 'goal', title: 'Goal', rows: [
      { ...pick('goal', 'Daily goal', 'goal', (s) => withCur(GOALS.map((v) => [v, ml(v)]), w(s).goal).sort((a, b) => a[0] - b[0]), { syn: 'target litres amount' }), rec: 2000, noReset: true },
      sw('hot', 'Higher goal on a hot day', 'weatherGoal', 'weather heat temperature', { value: (s) => !!w(s).weatherGoal, rec: false, set: (s, v) => service(s, 'weatherGoal', v) }),
      pick('days', 'Days a week to aim for', 'challengeDays', [1, 2, 3, 4, 5, 6, 7].map((n) => [n, n === 7 ? 'Every day' : n + ' days']), { syn: 'challenge week' }),
      { id: 'units', kind: 'link', label: 'Units', to: 'region', row: 'u-drink', where: 'Language and region', value: (s) => (s.region.units.drink || 'ml') },
    ] },
    { id: 'day', title: 'Your day', rows: [
      pick('start', 'Start drinking', 'start', (s) => s.halfHours(w(s).start), { syn: 'wake morning first drink' }),
      pick('end', 'Aim to finish by', 'end', (s) => s.halfHours(w(s).end), { syn: 'evening last drink' }),
      sw('match', 'Match drinks to my plan', 'match', 'tick planned drink'),
    ] },
    { id: 'buttons', title: 'Quick buttons', help: 'Type your own names and sizes in Water: Your drinks and buttons.', rows: [
      quick('b1', 'First', 'ncup', 'cup'), quick('b2', 'Second', 'nbottle', 'bottle'), quick('b3', 'Third', 'nthird', 'third', true),
    ] },
    { id: 'show', title: 'What Water shows', rows: [
      sw('pace', 'Pace line', 'pace', 'behind ahead'), sw('plan', 'Plan for the day', 'showPlan', 'planned drinks'), sw('chart', '30-day chart', 'showChart', 'history month'),
      sw('pattern', 'When you drink', 'showPattern', 'hours pattern'), sw('streak', 'Streak', 'showStreak', 'days in a row'), sw('anim', 'Drinking animation', 'anim', 'motion wave'),
    ] },
    { id: 'drinks', title: 'Drinks', rows: [
      { id: 'caf', kind: 'toggle', label: 'Caffeine limit', owner: 'water.cafOn', show: on, syn: 'coffee tea mg', value: (s) => +w(s).cafLimit > 0, rec: false, set: (s, v) => put(s, { cafLimit: v ? (+w(s).cafLimit || 400) : 0 }) },
      pick('caf-mg', 'Limit', 'cafLimit', (s) => withCur([200, 300, 400, 500, 600].map((v) => [v, v + ' mg']), +w(s).cafLimit).sort((a, b) => a[0] - b[0]), { said: 'Caffeine limit', rec: 400, noReset: true, show: (s) => on(s) && +w(s).cafLimit > 0 }),
    ] },
    { id: 'connections', title: 'Connections', rows: [sw('health', 'Import from Health', 'healthImport', 'apple health google fit', { value: (s) => !!w(s).healthImport, rec: false, set: (s, v) => service(s, 'healthImport', v) })] },
  ],
  make: [
    { id: 'drinks', kind: 'nav', label: 'Your drinks and buttons', icon: 'droplet', open: open('wt.mine'), syn: 'own drinks coffee tea juice names pantry' },
  ],
  automations: [
    rule('follow', 'Follow my day', 'wake sleep schedule'),
    rule('replan', 'Re-plan when behind', 'spread catch up'),
    rule('goal', 'Higher goal on a hot day or after a workout', 'weather workout more water'),
  ],
  data: [
    { id: 'csv', kind: 'button', label: 'Export a spreadsheet', icon: 'download', open: open('wt.csv'), syn: 'csv file' },
    { id: 'backup', kind: 'button', label: 'Save a backup', icon: 'download', open: open('wt.export'), syn: 'save file' },
    { id: 'restore', kind: 'nav', label: 'Restore a backup', icon: 'upload', open: open('wt.mine'), syn: 'load file' },
  ],
  setup: [
    { q: 'How much do you want to drink a day?', row: 'goal', answers: [[2000, '2 litres'], [2500, '2.5 litres'], [3000, '3 litres']] },
    { q: 'When does your day start?', row: 'start', answers: [['06:00', 'Around 6'], ['07:00', 'Around 7'], ['08:00', 'Around 8']] },
    { q: 'Should Water remind you to drink?', row: 'rem', answers: [[true, 'Yes, remind me'], [false, 'No reminders']] },
  ],
  fresh: async (hub) => { const e = await hub.engine('water'); return !e.series(30).some((d) => d.ml > 0); },
  load: async (s) => { if (!s.hub || !s.hub.engine) return; try { s.water = { eng: await s.hub.engine('water') }; } catch { s.water = null; } },
};
