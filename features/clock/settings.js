// Clock's settings page (Settings v2, SPEC §5 Clock): the rows that are Clock's own. The template (features/settings/template.js) adds the groups every
// app shares: Notifications, Sharing, Make it yours (App icon, Today widget), Automations, Data and About. Values are read from and written to the Clock
// engine (engines/clock: C.prefs() / E.setPrefs(patch) -> {undo}). The time format has one home, Language and region (the old 24-hour switch wrote the
// same hub setting). Alarms ringing with the app closed (they need this phone's permission) and Clock's own rules stay in Clock's own sheet for now.
import { CFG } from '../../engines/clock/config.js';
import { DEFAULT_PREFS } from '../../engines/clock/core.js';
import { DEFAULT_MODES, RULE_TEXT } from '../../engines/clock/rules.js';

const on = (s) => !!s.clock;
const pr = (s) => s.clock.eng.C.prefs();
const open = (a) => (s) => s.ctx.openApp('clock', a);
async function put(s, patch) { const r = await s.clock.eng.setPrefs(patch); return r && r.undo ? r.undo : null; }
const focus = (s, k, v) => put(s, { focus: { ...pr(s).focus, [k]: v } });
// Clock's own rules (engines/clock/rules.js): their modes are kept in Clock's prefs (autoModes), read and written the way Clock's own screen did
const ON_OFF = ['CLK-bed', 'CLK-pledge', 'CLK-focusTick', 'CLK-lock', 'CLK-label'], LABEL = { do: 'Do it', ask: 'Ask me', off: 'Off' };
const modeOf = (s, id) => s.clock.eng.autoMode(id);
const setMode = async (s, id, v) => { const was = { ...(pr(s).autoModes || {}) }; await s.clock.eng.setPrefs({ autoModes: { ...was, [id]: v } }); return async () => { await s.clock.eng.setPrefs({ autoModes: was }); }; };
const ruleRow = (id) => ({ id: 'rule-' + id, kind: 'rule', label: RULE_TEXT[id][0], owner: 'clock.auto.' + id, show: on, syn: RULE_TEXT[id][1], opts: (ON_OFF.includes(id) ? ['do', 'off'] : ['do', 'ask', 'off']).map((m) => [m, LABEL[m]]),
  value: (s) => modeOf(s, id), rec: DEFAULT_MODES[id], set: (s, v) => setMode(s, id, v) });
// ringing with the app closed needs this phone's permission (web push) or the phone's own alarm: a plain reason when it cannot
const service = (fn) => async (s, v) => { const r = await fn(s, !!v); if (r && r.error) throw new Error(r.message || 'Not available on this phone.'); return null; };

export const SETTINGS = {
  app: 'clock',
  help: 'Snooze, focus rounds and sound, and your alarms and reminders.',
  soon: 'Alarm sound, get louder slowly, vibrate, stop ringing after, timer sound, focus and break lengths as one choice, Export reminders, Delete Clock data',
  notifications: [
    { id: 'snooze', kind: 'seg', label: 'Snooze', owner: 'clock.snooze', show: on, syn: 'alarm snooze minutes', opts: CFG.snooze.options.map((m) => [m, m + ' min']), value: (s) => +pr(s).snooze, rec: DEFAULT_PREFS.snooze, set: (s, v) => put(s, { snooze: +v }) },
    { id: 'ring', kind: 'toggle', label: 'Alarms with the app closed', owner: 'clock.push', show: on, syn: 'push notifications phone alarm closed', value: (s) => !!pr(s).push.on, rec: false, noReset: true,
      set: service((s, v) => (v ? s.clock.eng.enablePush() : s.clock.eng.disablePush())) },
    { id: 'native', kind: 'toggle', label: 'Use the phone’s own alarm', owner: 'clock.native', show: (s) => on(s) && !!s.clock.eng.native().available, syn: 'alarmkit iphone alarm', value: (s) => !!s.clock.eng.native().on, rec: false, noReset: true,
      set: service((s, v) => s.clock.eng.useNative(v, 'alarmkit')) },
    { id: 'lock-buttons', kind: 'toggle', label: RULE_TEXT['CLK-lock'][0], owner: 'clock.auto.CLK-lock', show: on, syn: RULE_TEXT['CLK-lock'][1], value: (s) => modeOf(s, 'CLK-lock') !== 'off', rec: DEFAULT_MODES['CLK-lock'] !== 'off', set: (s, v) => setMode(s, 'CLK-lock', v ? 'do' : 'off') },
  ],
  groups: [
    { id: 'focus', title: 'Focus', rows: [
      { id: 'rounds', kind: 'seg', label: 'Rounds', owner: 'clock.focus.rounds', show: on, syn: 'pomodoro rounds', opts: [2, 3, 4, 6].map((n) => [n, String(n)]), value: (s) => +pr(s).focus.rounds, rec: DEFAULT_PREFS.focus.rounds, set: (s, v) => focus(s, 'rounds', +v) },
      { id: 'ambient', kind: 'seg', label: 'Sound while you focus', owner: 'clock.focus.ambient', show: on, syn: 'rain noise brown pink fan', opts: [['', 'Off'], ['rain', 'Rain'], ['brown', 'Brown'], ['pink', 'Pink'], ['fan', 'Fan']],
        value: (s) => pr(s).focus.ambient || '', rec: '', set: (s, v) => focus(s, 'ambient', v) },
      { id: 'hours', kind: 'link', label: 'Time format', to: 'region', row: 'hours', where: 'Language and region', value: (s) => (s.hour24 ? '24-hour' : '12-hour') },
    ] },
  ],
  make: [
    { id: 'sleep', kind: 'nav', label: 'Sleep and wake', icon: 'bed', open: open('ck.sheet|sleep'), syn: 'bedtime wake' },
    { id: 'goal', kind: 'nav', label: 'Focus goal', icon: 'target', open: open('ck.sheet|goal'), syn: 'minutes a day' },
    { id: 'world', kind: 'nav', label: 'World time', icon: 'globe', open: open('ck.sheet|world'), syn: 'cities zones' },
  ],
  automations: Object.keys(RULE_TEXT).filter((id) => id !== 'CLK-lock' && id in DEFAULT_MODES).map(ruleRow),
  data: [{ id: 'history', kind: 'nav', label: 'History', icon: 'history', open: open('ck.sheet|history'), syn: 'past focus alarms' }],
  setup: [
    { q: 'How long should snooze be?', row: 'snooze', answers: [[5, '5 min'], [9, '9 min'], [15, '15 min']] },
    { q: 'How many focus rounds in a row?', row: 'rounds', answers: [[2, 'Two'], [4, 'Four'], [6, 'Six']] },
  ],
  load: async (s) => { if (!s.hub || !s.hub.engine) return; try { s.clock = { eng: await s.hub.engine('clock') }; } catch { s.clock = null; } },
};
