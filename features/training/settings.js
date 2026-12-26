// Training's settings page (Settings v2, SPEC §5 Training): the rows that are Training's own. The template (features/settings/template.js) adds the
// groups every app shares. kg or lb is chosen per exercise (each keeps its own); this page holds the unit a new exercise starts in (engines/training
// meta-tools units.default). The programme, equipment, circle and connections open Training's own sheets.
import { PRESETS } from './library.js';
import { starterDraft } from '../../engines/training/programmes.js';
import { buildProgramme } from './programme.js';
import { dateKey } from '../../engines/time/civil.js';
import { readPrefs, PREFS, BARS, PLATE_CHOICES, platesFor, REST_CHOICES } from './prefs.js';

const on = (s) => !!s.training;
const open = (a) => (s) => s.ctx.openApp('training', a);
const go = (route) => (s) => s.ctx.goRoute(route);
const kvRow = (id, label, key, rec, syn) => ({ id, kind: 'toggle', label, owner: 'training.' + key, show: on, syn, value: (s) => (s.training[key] == null ? rec : !!s.training[key]), rec,
  set: async (s, v) => { const was = s.training[key]; await s.hub.kv.set('training.' + key, !!v); s.training[key] = !!v; return async () => { await s.hub.kv.set('training.' + key, was == null ? rec : was); s.training[key] = was; }; } });

// the prefs in prefs.js (training.<key> on the device): one writer here, the open Training screen rereads them on the hub:settings event
const pref = (s, k) => (s.training.prefs || PREFS)[k];
async function setPref(s, k, v) {
  const P = s.training.prefs = s.training.prefs || { ...PREFS }, was = P[k] === undefined ? null : P[k];
  await s.hub.kv.set('training.' + k, v); P[k] = v;
  return async () => { await s.hub.kv.set('training.' + k, was); P[k] = was == null ? PREFS[k] : was; };
}
const prefToggle = (id, label, k, syn) => ({ id, kind: 'toggle', label, owner: 'training.' + k, show: on, syn, value: (s) => !!pref(s, k), rec: PREFS[k], set: (s, v) => setPref(s, k, !!v) });
// the first workout: with no programme yet (or only the one setup made), the 3-day full-body starter for this equipment, its first day today.
// "No programme" is the server's word only (a strict server read): offline, on a new device's empty cache or after a failed read, nothing is written,
// so a programme the person has on the server is never replaced.
async function starter(s, kit) {
  const st = s.hub && s.hub.store; if (!st) return null;
  let cur; try { cur = await st.get({ kind: 'trainingPlan', id: 'plan' }, { source: 'server', strict: true }); } catch { return null; }
  let json = null; try { json = cur && !cur.deleted && cur.json ? (typeof cur.json === 'string' ? JSON.parse(cur.json) : cur.json) : null; } catch { return null; }
  if (cur && !cur.deleted && !json) return null;
  if (json && !json.starter) return null;
  const d = starterDraft(kit, dateKey(Date.now()));
  await st.create('trainingPlan', { json: JSON.stringify({ ...buildProgramme(d), starter: d.starter }) }, { id: 'plan' }); planChanged();
  return async () => { if (json) await st.create('trainingPlan', { json: typeof cur.json === 'string' ? cur.json : JSON.stringify(cur.json) }, { id: 'plan' }); else await st.softDelete({ kind: 'trainingPlan', id: 'plan' }); planChanged(); };
}
// an open Training screen reads its day again (features/training/widget.js listens)
const planChanged = () => { try { dispatchEvent(new CustomEvent('hub:plan', { detail: 'training' })); } catch { /* no window (tests) */ } };
const restText = (v) => (!v ? 'Each exercise\u2019s own' : v % 60 ? Math.floor(v / 60) + ' min ' + (v % 60) + ' s' : v / 60 + ' min');
// the plates you have: one switch a plate, for kg and for lb (a page of its own, opened from Training › Bar and plates)
const plateRows = (u) => PLATE_CHOICES[u].map((x) => ({ id: 'pl-' + u + '-' + String(x).replace('.', '_'), kind: 'toggle', label: x + ' ' + u, owner: 'training.plates.' + u + '.' + x, show: on, syn: 'plates discs weights ' + u,
  value: (s) => platesFor(s.training.prefs, u).includes(x), rec: platesFor(null, u).includes(x),
  set: (s, v) => { const cur = platesFor(s.training.prefs, u), next = v ? [...new Set([...cur, x])] : cur.filter((y) => y !== x), all = { ...((pref(s, 'plates')) || {}) };
    all[u] = next.length ? next.sort((a, b) => b - a) : null; if (!all.kg && !all.lb) return setPref(s, 'plates', null); return setPref(s, 'plates', all); } }));

export const SETTINGS = {
  app: 'training',
  help: 'How workouts are logged, your programme and equipment, and who you train with.',
  soon: 'Workout reminder, rest timer sound, warm-up suggestions for every exercise, Delete Training data',
  sharing: [{ id: 'circle', kind: 'nav', label: 'My circle', icon: 'users', open: open('t.sheet|circle'), syn: 'buddies partner coach trainer group' }],
  groups: [
    { id: 'workouts', title: 'Workouts', help: 'Each exercise keeps its own kg or lb. A new exercise starts in the unit you pick here.', rows: [
      { id: 'unit', kind: 'seg', label: 'New exercises in', owner: 'training.units.default', show: on, syn: 'kg lb kilos pounds weight units', opts: [['kg', 'kg'], ['lb', 'lb']],
        value: (s) => s.training.unit, rec: (s) => (s.region.system === 'us' ? 'lb' : 'kg'),
        set: async (s, v) => { const was = s.training.unit; await s.training.eng.units.setDefault(v); s.training.unit = v; return async () => { await s.training.eng.units.setDefault(was); s.training.unit = was; }; } },
      kvRow('media', 'Exercise pictures', 'media', false, 'images photos how to'),
      prefToggle('pb', 'Tell me about a new best', 'pbAlert', 'personal best pb record trophy pr alert'),
      prefToggle('wake', 'Keep the screen on during a workout', 'wake', 'screen sleep lock awake display'),
    ] },
    { id: 'rest', title: 'Rest timer', help: 'The timer starts when you log a set. Each exercise has its own rest in your programme; pick one length here to use it for all.', rows: [
      prefToggle('rest-auto', 'Start the timer after a set', 'restAuto', 'rest timer countdown between sets'),
      { id: 'rest-len', kind: 'pick', label: 'Rest between sets', owner: 'training.restSec', show: (s) => on(s) && !!pref(s, 'restAuto'), syn: 'rest timer length seconds minutes',
        opts: REST_CHOICES.map((v) => [v, restText(v)]), value: (s) => +pref(s, 'restSec') || 0, rec: 0, set: (s, v) => setPref(s, 'restSec', +v) },
    ] },
    { id: 'bar', title: 'Bar and plates', help: 'The plate calculator uses these.', rows: [
      { id: 'bar', kind: 'pick', label: 'Bar', owner: 'training.bar', show: on, syn: 'barbell bar weight olympic', opts: Object.entries(BARS).map(([k, b]) => [k, b.kg + ' kg · ' + b.lb + ' lb']),
        value: (s) => pref(s, 'bar') || 'std', rec: 'std', set: (s, v) => setPref(s, 'bar', v) },
      { id: 'plates', kind: 'nav', label: 'Plates you have', icon: 'disc', to: 'training-plates', show: on, syn: 'plates discs plate calculator',
        value: (s) => (pref(s, 'plates') ? 'Your own' : 'Standard') },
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
      apply: async (s, v) => { const was = s.training.equipment; await s.hub.kv.set('training.equipment', PRESETS[v]); s.training.equipment = PRESETS[v]; const back = await starter(s, v);
        const undo = async () => { await s.hub.kv.set('training.equipment', was); if (back) await back(); };
        if (back) undo.added = { msg: 'Full body starter added, first workout today', undo: back };      // the setup's Done shows it with Undo (features/settings/setup.js)
        return undo; } },
    { q: 'What do you lift in?', row: 'unit', answers: [['kg', 'Kilograms'], ['lb', 'Pounds']] },
  ],
  pages: [{ id: 'training-plates', title: 'Plates you have', help: 'Switch off a plate you do not have; the calculator then makes each weight without it.', syn: 'plates discs',
    groups: [{ id: 'kg', title: 'Kilograms', rows: plateRows('kg') }, { id: 'lb', title: 'Pounds', rows: plateRows('lb') }] }],
  fresh: async (hub) => { const e = await hub.engine('training'); return !((await e.lifts()) || []).length; },
  load: async (s) => {
    if (!s.hub || !s.hub.engine) return;
    try {
      const eng = await s.hub.engine('training'), [unit, media, equipment] = await Promise.all([eng.units.default(), s.hub.kv.get('training.media').catch(() => null), s.hub.kv.get('training.equipment').catch(() => null)]);
      s.training = { eng, unit, media, equipment: Array.isArray(equipment) ? equipment : null, prefs: await readPrefs(s.hub.kv) };
    } catch { s.training = null; }
  },
};
