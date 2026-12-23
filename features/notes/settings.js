// Notes's settings page (Settings v2, SPEC §5 Notes): the rows that are Notes's own. The template (features/settings/template.js) adds the groups
// every app shares: Notifications, Sharing, Make it yours (App icon, Today widget), Automations, Data and About. Rows only (features/settings/rows.js).
// Values are read from and written to the Notes engine (engines/notes: settings() / setSettings(patch), services() / setService, autos() / setAutoMode).
// Notes keeps its own rules (engines/notes/engine-auto.js): they are listed here, with one home each. Tags, templates and files open Notes's own sheets.
import { DEFAULTS } from '../../engines/notes/config.js';
import { AUTOMATIONS, IDS, modeOf } from '../../engines/notes/automations.js';

const on = (s) => !!s.notes;
const st = (s) => s.notes.eng.settings();
const open = (a) => (s) => s.ctx.openApp('notes', a);
async function put(s, patch) {
  const was = Object.fromEntries(Object.keys(patch).map((k) => [k, st(s)[k] ?? DEFAULTS[k] ?? null]));
  await s.notes.eng.setSettings(patch);
  return async () => { await s.notes.eng.setSettings(was); };
}
const seg = (id, label, key, opts, syn, extra = {}) => ({ id, kind: 'seg', label, owner: 'notes.' + key, show: on, syn, opts, value: (s) => String(st(s)[key] ?? DEFAULTS[key]), rec: String(DEFAULTS[key]), set: (s, v) => put(s, { [key]: v }), ...extra });
const sw = (id, label, key, syn, extra = {}) => ({ id, kind: 'toggle', label, owner: 'notes.' + key, show: on, syn, value: (s) => (st(s)[key] == null ? !!DEFAULTS[key] : !!st(s)[key]), rec: !!DEFAULTS[key], set: (s, v) => put(s, { [key]: !!v }), ...extra });
// the outside services: shown only where this Notes can reach the server (fix 4: no greyed row)
const svc = (k, label, key, syn) => ({ id: 'svc-' + k, kind: 'toggle', label, owner: 'notes.' + key, show: (s) => on(s) && !!s.notes.eng.services()[k].ready, syn, value: (s) => !!s.notes.eng.services()[k].on, rec: false,
  set: async (s, v) => { const was = !!s.notes.eng.services()[k].on; await s.notes.eng.setService(k, !!v); return async () => { await s.notes.eng.setService(k, was); }; } });
const MODE = { do: 'Do it', ask: 'Ask me', off: 'Off', show: 'Show' };

export const SETTINGS = {
  app: 'notes',
  help: 'What the list shows and how, locked notes, reminders and Notes’s own rules.',
  soon: 'New items are notes or lists, the colour of a new note, unlock with Face ID, the page Notes opens on, Delete Notes data',
  notifications: [
    seg('push-text', 'Reminder text', 'pushText', [['hidden', 'Hide the title'], ['show', 'Show the title']], 'lock screen title private'),
    svc('push', 'Reminders when the app is closed', 'pushOn', 'push notifications closed'),
  ],
  groups: [
    { id: 'list', title: 'The list', rows: [
      seg('show', 'Show', 'show', [['all', 'Both'], ['notes', 'Notes'], ['lists', 'Lists']], 'filter notes lists'),
      seg('sort', 'Order', 'sort', [['new', 'Newest'], ['edit', 'Edited'], ['old', 'Oldest']], 'sort newest oldest edited'),
      sw('pin', 'Pinned first', 'pinFirst', 'pins top'),
      seg('ticked', 'Ticked items', 'hide', [['keep', 'Stay'], ['sink', 'Sink'], ['hide', 'Hide']], 'done checked items'),
      sw('switch-person', 'Switch person', 'switchPerson', 'partner view', { show: (s) => on(s) && !!s.partner, rec: false, value: (s) => !!st(s).switchPerson }),
    ] },
    { id: 'look', title: 'How notes look', rows: [
      seg('text', 'Note text size', 'textSize', [['s', 'Small'], ['m', 'Medium'], ['l', 'Large']], 'font size bigger'),
      seg('cols', 'Columns on the wide widget', 'cols', [['auto', 'Auto'], ['1', '1'], ['2', '2'], ['3', '3']], 'grid layout'),
      seg('bar', 'Formatting toolbar', 'bar', [['edit', 'When editing'], ['always', 'Always']], 'bold format tools'),
    ] },
    { id: 'help', title: 'Help as you go', rows: [
      sw('learn', 'Learn from my fixes', 'learn', 'sections shelf learn'),
      sw('history', 'Keep a history', 'history', 'changes undo activity'),
      { id: 'relock', kind: 'pick', label: 'Lock again after', owner: 'notes.relockMin', show: on, syn: 'locked notes timeout', opts: [[1, '1 minute'], [5, '5 minutes'], [15, '15 minutes'], [60, '1 hour']],
        value: (s) => +(st(s).relockMin ?? DEFAULTS.relockMin), rec: DEFAULTS.relockMin, set: (s, v) => put(s, { relockMin: +v }) },
    ] },
    { id: 'connections', title: 'Connections', rows: [
      svc('ai', 'AI helper', 'aiOn', 'read photos assistant'), svc('storage', 'Photos and files', 'storageOn', 'attachments upload'), svc('voice', 'Voice by the server', 'voiceServer', 'dictate speech'),
    ] },
  ],
  make: [
    { id: 'folders', kind: 'nav', label: 'Folders', icon: 'folder', open: open('nt.sheet|folders'), syn: 'folders smart folders group organise' },
    { id: 'tags', kind: 'nav', label: 'Tags', icon: 'tag', open: open('nt.sheet|tags'), syn: 'labels' },
  ],
  // Notes's own rules (engines/notes/automations.js): one home each, here (the old Notes settings sheet listed them too)
  automations: IDS.map((id) => { const a = AUTOMATIONS[id], modes = a.mode === 'show' ? ['show', 'off'] : ['do', 'ask', 'off'];
    return { id: 'rule-' + id, kind: 'rule', label: a.name, owner: 'notes.auto.' + id, show: on, syn: a.does, opts: modes.map((m) => [m, MODE[m]]), value: (s) => modeOf(st(s), id), rec: a.mode,
      set: async (s, v) => { const was = modeOf(st(s), id); await s.notes.eng.setAutoMode(id, v); return async () => { await s.notes.eng.setAutoMode(id, was); }; } }; }),
  data: [
    { id: 'io', kind: 'nav', label: 'Import or export', icon: 'download', open: open('nt.sheet|io'), syn: 'keep evernote apple markdown backup file' },
  ],
  setup: [
    { q: 'What do you want to see first?', row: 'show', answers: [['all', 'Notes and lists'], ['notes', 'Notes'], ['lists', 'Lists']] },
    { q: 'Ticked items in a list should…', row: 'ticked', answers: [['sink', 'Go to the bottom'], ['hide', 'Hide'], ['keep', 'Stay where they are']] },
  ],
  load: async (s) => { if (!s.hub || !s.hub.engine) return; try { const eng = await s.hub.engine('notes'); s.notes = { eng }; } catch { s.notes = null; } },
};
