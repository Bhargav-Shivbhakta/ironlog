// To-Do's settings page (Settings v2, SPEC §5 To-Do): the rows that are To-Do's own. The template (features/settings/template.js) adds the groups every
// app shares: Notifications, Sharing, Make it yours (App icon, Today widget), Automations, Data and About. Rows only (features/settings/rows.js).
// Values are read from and written to the To-Do engine (engines/todo: settings() / setSettings(patch), setAutoMode). To-Do's own rules are listed
// here; the ones another app starts (a bill, a trip, a block) are on that app's page. The outside services and the lists open To-Do's own sheets.
import { DEFAULTS } from '../../engines/todo/config.js';
import { cfg } from '../../engines/todo/reminders.js';
import { AUTOMATIONS, IDS, MODE_LABEL, modeOf } from '../../engines/todo/automations.js';

const on = (s) => !!s.todo;
const st = (s) => s.todo.eng.settings();
const open = (a) => (s) => s.ctx.openApp('todo', a);
async function put(s, patch) {
  const was = Object.fromEntries(Object.keys(patch).map((k) => [k, JSON.parse(JSON.stringify(st(s)[k] ?? DEFAULTS[k] ?? null))]));
  await s.todo.eng.setSettings(patch);
  return async () => { await s.todo.eng.setSettings(was); };
}
const sw = (id, label, key, syn) => ({ id, kind: 'toggle', label, owner: 'todo.' + key, show: on, syn, value: (s) => (st(s)[key] == null ? !!DEFAULTS[key] : !!st(s)[key]), rec: !!DEFAULTS[key], set: (s, v) => put(s, { [key]: !!v }) });
// reminders keep one object (engines/todo/reminders.js cfg); a row changes one field of it
const rem = (s) => cfg(st(s).remind);
const remPut = (s, path, v) => { const r = JSON.parse(JSON.stringify(st(s).remind || {})), [a, b] = path.split('.'); if (b) r[a] = { ...(r[a] || {}), [b]: v }; else r[a] = v; return put(s, { remind: r }); };
const OWN = IDS.filter((id) => AUTOMATIONS[id].app === 'todo' && AUTOMATIONS[id].mode !== 'show');

export const SETTINGS = {
  app: 'todo',
  help: 'Reminders, where a new task goes, what To-Do shows, and its own rules.',
  soon: 'A default reminder time, the app badge, new tasks go to a list, add at the top, understand dates as you type, swipe actions, Delete To-Do data',
  notifications: [
    { id: 'remind', kind: 'toggle', label: 'Remind me when a task is due', owner: 'todo.remind.on', show: on, syn: 'reminder due alert', value: (s) => !!rem(s).on, rec: false, set: (s, v) => remPut(s, 'on', !!v) },
    { id: 'title', kind: 'toggle', label: 'Show the task title on the lock screen', owner: 'todo.remind.showTitle', show: (s) => on(s) && !!rem(s).on, syn: 'private lock screen', value: (s) => !!rem(s).showTitle, rec: false, set: (s, v) => remPut(s, 'showTitle', !!v) },
    { id: 'digest', kind: 'toggle', label: 'Morning summary', owner: 'todo.remind.digest.on', show: on, syn: 'morning list overdue', value: (s) => !!rem(s).digest.on, rec: true, set: (s, v) => remPut(s, 'digest.on', !!v) },
    { id: 'digest-at', kind: 'pick', label: 'At', said: 'Morning summary at', owner: 'todo.remind.digest.at', show: (s) => on(s) && !!rem(s).digest.on, opts: (s) => s.halfHours(rem(s).digest.at), value: (s) => rem(s).digest.at, rec: '07:30', set: (s, v) => remPut(s, 'digest.at', v) },
  ],
  sharing: [{ id: 'share-list', kind: 'nav', label: 'Share a list', icon: 'users', open: open('td.sheet|share'), syn: 'invite code household list' }],
  groups: [
    { id: 'how', title: 'How it works', rows: [
      { id: 'view', kind: 'seg', label: 'Opens on', owner: 'todo.view', show: on, syn: 'start page today upcoming week', opts: [['today', 'Today'], ['upcoming', 'Upcoming'], ['week', 'Week']], value: (s) => st(s).view || DEFAULTS.view, rec: DEFAULTS.view, set: (s, v) => put(s, { view: v }) },
      sw('no-day', 'A task with no day goes to Today', 'defaultToday', 'undated someday'),
      sw('done-today', 'Show what I finished today', 'showDoneToday', 'done finished list'),
      sw('cheer', 'A small cheer when I finish', 'cheer', 'celebrate animation'),
      sw('backup', 'Keep a copy of my tasks every night', 'nightlyBackup', 'backup copy restore'),
      { id: 'dates', kind: 'link', label: 'Date format', to: 'region', row: 'date', where: 'Language and region', value: () => '' },
    ] },
    // AI, voice, maps, files and reminders with the app closed need a server key or this phone's permission: To-Do's own sheet shows what works here
    { id: 'connections', title: 'Connections', rows: [{ id: 'services', kind: 'nav', label: 'Outside services', icon: 'link', open: open('td.sheet|settings'), syn: 'ai voice maps files push email' }] },
  ],
  make: [
    { id: 'areas', kind: 'nav', label: 'Areas', icon: 'layers', open: open('td.sheet|filters'), syn: 'areas home work group lists' },
    { id: 'lists', kind: 'nav', label: 'Lists and filters', icon: 'list', open: open('td.sheet|filters'), syn: 'lists filters smart views' },
    { id: 'templates', kind: 'nav', label: 'Templates', icon: 'copy-plus', open: open('td.sheet|templates'), syn: 'reusable checklist' },
  ],
  automations: OWN.map((id) => ({ id: 'rule-' + id, kind: 'rule', label: AUTOMATIONS[id].name, owner: 'todo.auto.' + id, show: on, syn: AUTOMATIONS[id].does,
    opts: ['do', 'ask', 'off'].map((m) => [m, MODE_LABEL[m]]), value: (s) => modeOf(st(s), id), rec: AUTOMATIONS[id].mode,
    set: async (s, v) => { const was = modeOf(st(s), id); await s.todo.eng.setAutoMode(id, v); return async () => { await s.todo.eng.setAutoMode(id, was); }; } })),
  data: [
    { id: 'exchange', kind: 'nav', label: 'Import and export', icon: 'file-spreadsheet', open: open('td.sheet|exchange'), syn: 'csv todoist things file' },
    { id: 'bin', kind: 'nav', label: 'Recently deleted', icon: 'trash-2', open: open('td.sheet|bin'), syn: 'undo restore' },
  ],
  setup: [
    { q: 'A task you add with no day goes to…', row: 'no-day', answers: [[false, 'Someday'], [true, 'Today']] },
    { q: 'Remind you when a task is due?', row: 'remind', answers: [[true, 'Yes, remind me'], [false, 'No reminders']] },
    { q: 'Which page first?', row: 'view', answers: [['today', 'Today'], ['upcoming', 'Upcoming'], ['week', 'Week']] },
  ],
  load: async (s) => { if (!s.hub || !s.hub.engine) return; try { s.todo = { eng: await s.hub.engine('todo') }; } catch { s.todo = null; } },
};
