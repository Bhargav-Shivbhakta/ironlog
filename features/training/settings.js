// Training's settings page (Settings v2, SPEC §5 Training): the rows that are Training's own. The template (features/settings/template.js) adds the
// groups every app shares. kg or lb is chosen per exercise (each keeps its own); this page holds the unit a new exercise starts in (engines/training
// meta-tools units.default). The programme, equipment, circle and connections open Training's own sheets.
import { PRESETS } from './library.js';

const on = (s) => !!s.training;
const open = (a) => (s) => s.ctx.openApp('training', a);
const go = (route) => (s) => s.ctx.goRoute(route);
const kvRow = (id, label, key, rec, syn) => ({ id, kind: 'toggle', label, owner: 'training.' + key, show: on, syn, value: (s) => (s.training[key] == null ? rec : !!s.training[key]), rec,
  set: async (s, v) => { const was = s.training[key]; await s.hub.kv.set('training.' + key, !!v); s.training[key] = !!v; return async () => { await s.hub.kv.set('training.' + key, was == null ? rec : was); s.training[key] = was; }; } });

export const SETTINGS = {
  app: 'training',
  help: 'How workouts are logged, your programme and equipment, and who you train with.',
  soon: 'Workout reminder, rest timer length and sound, personal best alerts, warm-up suggestions for every exercise, keep the screen on, bar and plates you have, Delete Training data',
  sharing: [{ id: 'circle', kind: 'nav', label: 'My circle', icon: 'users', open: open('t.sheet|circle'), syn: 'buddies partner coach trainer group' }],
  groups: [
    { id: 'workouts', title: 'Workouts', help: 'Each exercise keeps its own kg or lb. A new exercise starts in the unit you pick here.', rows: [
      { id: 'unit', kind: 'seg', label: 'New exercises in', owner: 'training.units.default', show: on, syn: 'kg lb kilos pounds weight units', opts: [['kg', 'kg'], ['lb', 'lb']],
        value: (s) => s.training.unit, rec: (s) => (s.region.system === 'us' ? 'lb' : 'kg'),
        set: async (s, v) => { const was = s.training.unit; await s.training.eng.units.setDefault(v); s.training.unit = v; return async () => { await s.training.eng.units.setDefault(was); s.training.unit = was; }; } },
      kvRow('media', 'Exercise pictures', 'media', false, 'images photos how to'),
    ] },
    { id: 'programme', title: 'Programme', rows: [
      { id: 'start', kind: 'nav', label: 'Programme start date', icon: 'calendar-days', open: open('t.sheet|start'), syn: 'starts on phases move' },
      { id: 'equipment', kind: 'nav', label: 'My equipment', icon: 'dumbbell', open: open('t.sheet|equipment'), syn: 'gym home barbell dumbbell', value: (s) => (s.training && s.training.equipment ? s.training.equipment.length + ' kinds' : '') },
    ] },
    { id: 'connections', title: 'Connections', rows: [{ id: 'connect', kind: 'nav', label: 'Strava and Garmin', icon: 'activity', open: open('t.sheet|connect'), syn: 'watch sync import' }] },
  ],
  make: [
    { id: 'programmes', kind: 'nav', label: 'My programme', icon: 'list-checks', open: open('t.sheet|programme'), syn: 'workout days phases deload week' },
    { id: 'library', kind: 'nav', label: 'My exercises', icon: 'search', open: open('t.sheet|library'), syn: 'exercise library custom' },
  ],
  data: [
    { id: 'files', kind: 'nav', label: 'Import and export', icon: 'download', open: open('t.sheet|csv'), syn: 'spreadsheet csv strong hevy file' },
    { id: 'backup', kind: 'nav', label: 'Backup and restore', icon: 'download', open: go('training-backup'), syn: 'save restore' },
    { id: 'trash', kind: 'nav', label: 'Recently deleted', icon: 'trash-2', open: go('training-trash') },
  ],
  setup: [
    { q: 'Where do you train?', answers: [['gym', 'At a gym'], ['home', 'At home'], ['none', 'No equipment']], rec: 'gym',
      apply: async (s, v) => { const was = s.training.equipment; await s.hub.kv.set('training.equipment', PRESETS[v]); s.training.equipment = PRESETS[v]; return async () => s.hub.kv.set('training.equipment', was); } },
    { q: 'What do you lift in?', row: 'unit', answers: [['kg', 'Kilograms'], ['lb', 'Pounds']] },
  ],
  fresh: async (hub) => { const e = await hub.engine('training'); return !((await e.lifts()) || []).length; },
  load: async (s) => {
    if (!s.hub || !s.hub.engine) return;
    try {
      const eng = await s.hub.engine('training'), [unit, media, equipment] = await Promise.all([eng.units.default(), s.hub.kv.get('training.media').catch(() => null), s.hub.kv.get('training.equipment').catch(() => null)]);
      s.training = { eng, unit, media, equipment: Array.isArray(equipment) ? equipment : null };
    } catch { s.training = null; }
  },
};
