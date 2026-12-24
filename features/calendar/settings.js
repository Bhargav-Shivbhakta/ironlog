// Calendar's settings page (Settings v2, SPEC §5 Calendar): the rows that are Calendar's own. The template (features/settings/template.js) adds the groups
// every app shares: Notifications, Sharing, Make it yours (App icon, Today widget), Automations, Data and About. Values are read from and written to the
// Calendar engine (engines/calendar: settings() / saveSettings(fields), one top-level field at a time, as Calendar's own screen saves them).
// Calendar's own rules, the outside services, extra time zones and rotating schedules stay in Calendar's own sheet for now (opened from here).
import { ZONES } from '../../core/region/region.js';
import { MODES, MODE_LABEL } from '../../engines/schedule/automations.js';

const on = (s) => !!s.calendar;
const st = (s) => s.calendar.eng.settings();
const open = (a) => (s) => s.ctx.openApp('calendar', a);
const get = (o, path) => path.split('.').reduce((x, k) => (x == null ? x : x[k]), o);
const setPath = (o, path, v) => { const k = path.split('.'), out = JSON.parse(JSON.stringify(o || {})); let c = out; for (let i = 0; i < k.length - 1; i++) c = c[k[i]] = c[k[i]] || {}; c[k[k.length - 1]] = v; return out; };
async function put(s, path, v) {
  const top = path.split('.')[0], was = JSON.parse(JSON.stringify(st(s)[top] ?? null));
  await s.calendar.eng.saveSettings({ [top]: setPath(st(s), path, v)[top] });
  return async () => { await s.calendar.eng.saveSettings({ [top]: was }); };
}
const sw = (id, label, path, rec, syn, extra = {}) => ({ id, kind: 'toggle', label, owner: 'calendar.' + path, show: on, syn, value: (s) => (get(st(s), path) == null ? rec : !!get(st(s), path)), rec, set: (s, v) => put(s, path, !!v), ...extra });
// Calendar's own rules (engines/calendar/automations.js, modes kept in its settings `auto`): made from the engine when the page is drawn
const ruleRows = (s) => (s.calendar && s.calendar.eng.automations ? s.calendar.eng.automations.rules : []).map((r) => ({ id: 'rule-' + r.id, kind: 'rule', label: r.title, owner: 'calendar.auto.' + r.id, show: on, syn: r.about || '',
  opts: (r.modes || MODES).map((m) => [m, MODE_LABEL[m] || m]), value: (s2) => (s2.calendar.modes || {})[r.id] || r.mode, rec: r.mode,
  set: async (s2, v) => { const A = s2.calendar.eng.automations, was = (s2.calendar.modes || {})[r.id] || r.mode; await A.setMode(r.id, v); s2.calendar.modes = await A.modes(); return async () => { await A.setMode(r.id, was); s2.calendar.modes = await A.modes(); }; } }));
// extra time zones beside your own (the old sheet's "Tokyo or Asia/Tokyo" field): pick one to add, a row each to take it off
const cityName = (tz) => { const z = ZONES.find(([id]) => id === tz); return z ? z[1].replace(/\s*\(.*$/, '') : tz.split('/').pop().replace(/_/g, ' '); };
const zoneRows = (s) => (on(s) ? st(s).cities || [] : []).map((c, i) => ({ id: 'zone-' + i, kind: 'button', label: `Remove ${c.label} (${c.tz})`, icon: 'x', syn: 'time zone city',
  open: async (s2) => { const was = st(s2).cities || []; await s2.calendar.eng.saveSettings({ cities: was.filter((_, k) => k !== i) }); s2.ctx.render?.(); } }));
const VIEWS = [['list', 'List'], ['day', 'Day'], ['week', 'Week'], ['month', 'Month']];

export const SETTINGS = {
  app: 'calendar',
  help: 'Alerts, how the calendar looks, and your calendars, holidays and sharing.',
  soon: 'Week numbers, show weekends, the default length of an event, which calendar new events go to, Delete Calendar data',
  notifications: [
    sw('alerts', 'Alert me before events', 'reminders.on', false, 'reminder before event'),
    sw('by-kind', 'A standard alert by kind', 'reminders.defaults', true, 'meeting 15 minutes flight 3 hours', { show: (s) => on(s) && !!get(st(s), 'reminders.on') }),
    sw('join', 'Join alert before a video call', 'reminders.join', true, 'video call meet zoom', { show: (s) => on(s) && !!get(st(s), 'reminders.on') }),
    sw('lock-title', 'Show the title on the lock screen', 'reminders.showTitle', false, 'private lock screen', { show: (s) => on(s) && !!get(st(s), 'reminders.on') }),
  ],
  sharing: [{ id: 'share', kind: 'nav', label: 'Share and subscribe', icon: 'share', open: open('cal.sheet|share'), syn: 'busy times link subscribe' }],
  groups: [
    { id: 'look', title: 'How it looks', rows: [
      { id: 'phone-view', kind: 'seg', label: 'Phone opens on', owner: 'calendar.view.phone', show: on, syn: 'start view', opts: VIEWS, value: (s) => get(st(s), 'view.phone') || 'list', rec: 'list', set: (s, v) => put(s, 'view.phone', v) },
      { id: 'laptop-view', kind: 'seg', label: 'Laptop opens on', owner: 'calendar.view.laptop', show: on, syn: 'start view', opts: VIEWS, value: (s) => get(st(s), 'view.laptop') || 'week', rec: 'week', set: (s, v) => put(s, 'view.laptop', v) },
      sw('dim', 'Dim what has passed', 'filters.show.dim', true, 'past grey'),
      sw('holiday-pause', 'Routines pause on public holidays', 'pauseOnHolidays', false, 'holiday routine'),
      { id: 'week', kind: 'link', label: 'First day of the week', to: 'region', row: 'week', where: 'Language and region', value: (s) => ({ sun: 'Sunday', mon: 'Monday', sat: 'Saturday' })[s.region.weekStart] || '' },
    ] },
    { id: 'zones', title: 'Time zones', help: 'Extra clocks beside your own, in the week and day views.', rows: [
      { id: 'zones-list', kind: 'rules', from: zoneRows },
      { id: 'zone-add', kind: 'pick', label: 'Add a time zone', owner: 'calendar.cities', show: on, syn: 'extra time zone city clock', noReset: true,
        opts: (s) => ZONES.filter(([id]) => !(st(s).cities || []).some((c) => c.tz === id)).map(([id, l]) => [id, l]), value: () => '', rec: '',
        set: async (s, v) => { if (!v) return null; const was = st(s).cities || []; await s.calendar.eng.saveSettings({ cities: was.concat([{ label: cityName(v), tz: v }]) }); return async () => { await s.calendar.eng.saveSettings({ cities: was }); }; } },
    ] },
    { id: 'more', title: 'Calendars and services', rows: [
      { id: 'calendars', kind: 'nav', label: 'Calendars and holidays', icon: 'globe', open: open('cal.sheet|calendars'), syn: 'public holidays country' },
      { id: 'accounts', kind: 'nav', label: 'Other calendars', icon: 'refresh-cw', open: open('cal.sheet|accounts'), syn: 'google outlook ics sync' },
      { id: 'booking', kind: 'nav', label: 'Bookable times', icon: 'calendar-clock', open: open('cal.sheet|booking'), syn: 'booking link' },
      { id: 'own', kind: 'nav', label: 'Rotating schedules and outside services', icon: 'settings', open: open('cal.sheet|settings'), syn: 'rotating schedule a b weeks services' },          // a rotation needs a typed name: it stays in Calendar's own sheet
    ] },
  ],
  automations: [{ id: 'own-rules', kind: 'rules', from: ruleRows }],
  data: [
    { id: 'backup', kind: 'nav', label: 'Backup and files', icon: 'archive', open: open('cal.sheet|backup'), syn: 'ics json import export' },
    { id: 'bin', kind: 'nav', label: 'Recently deleted', icon: 'trash-2', open: open('cal.sheet|bin'), syn: 'restore' },
  ],
  setup: [
    { q: 'Alert you before events?', row: 'alerts', answers: [[true, 'Yes'], [false, 'No']] },
    { q: 'On the phone, open on…', row: 'phone-view', answers: [['list', 'A list'], ['day', 'The day'], ['week', 'The week']] },
  ],
  load: async (s) => { if (!s.hub || !s.hub.engine) return; try { const eng = await s.hub.engine('calendar'); if (eng.ready) await eng.ready().catch(() => {}); s.calendar = { eng, modes: eng.automations ? await eng.automations.modes() : {} }; } catch { s.calendar = null; } },
};
