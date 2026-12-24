// Schedule's settings page (Settings v2, SPEC §5 Schedule): the rows that are Schedule's own. The template (features/settings/template.js) adds the groups
// every app shares: Notifications, Sharing, Make it yours (App icon, Today widget), Automations (Schedule's rules are the shared engine's, packs/schedule.js),
// Data, About. Values are read from and written to the Schedule engine (engines/schedule: settings() / saveSettings(fields)). What other apps put in your day
// (the Show rules AUT-018..023: tasks, workouts, the grocery trip, bills, chores, calendars) is switched here, one row each: Budget links to "Bills due".
import { SHOWS } from '../../engines/schedule/rules.js';

const on = (s) => !!s.schedule;
const st = (s) => s.schedule.set || {};
const open = (a) => (s) => s.ctx.openApp('schedule', a);
async function put(s, fields) {
  const was = Object.fromEntries(Object.keys(fields).map((k) => [k, JSON.parse(JSON.stringify(st(s)[k] ?? null))]));
  await s.schedule.eng.saveSettings(fields); s.schedule.set = await s.schedule.eng.settings();
  return async () => { await s.schedule.eng.saveSettings(was); s.schedule.set = await s.schedule.eng.settings(); };
}
const review = (k, label) => ({ id: 'review-' + k, kind: 'toggle', label, owner: 'schedule.review.' + k, show: on, syn: 'review summary ' + k, value: (s) => (st(s).review || {})[k] !== false, rec: true,
  set: (s, v) => put(s, { review: { ...(st(s).review || {}), [k]: !!v } }) });
const show = (x) => ({ id: 'show-' + x.source, kind: 'toggle', label: x.title, owner: 'schedule.sources.' + x.source, show: on, syn: x.about, value: (s) => (st(s).sources || {})[x.source] !== false, rec: true,
  set: (s, v) => put(s, { sources: { ...(st(s).sources || {}), [x.source]: !!v } }) });

export const SETTINGS = {
  app: 'schedule',
  help: 'Reviews, what your day shows from the other apps, and your categories, places and routine.',
  soon: 'When your day starts and ends, how long a new block lasts, a gap between blocks, the page Schedule opens on, Delete Schedule data',
  notifications: [
    review('morning', 'Morning review'), review('evening', 'Evening review'), review('weekly', 'Weekly review'),
    { id: 'reminders', kind: 'nav', label: 'Remind me before', icon: 'bell', open: open('s.rem.open'), syn: 'reminder minutes before kind' },
  ],
  groups: [
    { id: 'day', title: 'Your day', rows: [
      { id: 'week', kind: 'link', label: 'First day of the week', to: 'region', row: 'week', where: 'Language and region', value: (s) => ({ sun: 'Sunday', mon: 'Monday', sat: 'Saturday' })[s.region.weekStart] || '' },
      { id: 'study', kind: 'toggle', label: 'Study blocks count as open time', owner: 'schedule.studyOpen', show: on, syn: 'free time study', value: (s) => st(s).studyOpen !== false, rec: true, set: (s, v) => put(s, { studyOpen: !!v }) },
    ] },
    { id: 'shows', title: 'What your day shows', help: 'Items from the other apps, drawn in your day. Nothing is copied: switching one off only hides it here.', rows: SHOWS.map(show) },
    { id: 'connections', title: 'Connections', rows: [{ id: 'calendars', kind: 'nav', label: 'Google and Outlook', icon: 'calendar-days', open: open('s.cal.open'), syn: 'google outlook ics sync' }] },
  ],
  make: [
    { id: 'categories', kind: 'nav', label: 'Categories', icon: 'tag', open: open('s.cat.open'), syn: 'colours kinds' },
    { id: 'routine', kind: 'nav', label: 'Your routine', icon: 'repeat', open: open('s.rt.open'), syn: 'routines weekdays template' },
    { id: 'places', kind: 'nav', label: 'Your places and travel times', icon: 'map-pin', open: open('s.set.open'), syn: 'home work gym travel' },
  ],
  data: [
    { id: 'ics', kind: 'button', label: 'Export a calendar file', icon: 'download', open: open('s.data.ics'), syn: 'ics file' },
    { id: 'backup', kind: 'button', label: 'Save a backup', icon: 'download', open: open('s.data.json'), syn: 'json file' },
    { id: 'restore', kind: 'button', label: 'Restore a backup', icon: 'upload', open: open('s.data.import'), syn: 'load file' },
  ],
  setup: [
    { q: 'A short review each morning?', row: 'review-morning', answers: [[true, 'Yes'], [false, 'No']] },
    { q: 'And each evening?', row: 'review-evening', answers: [[true, 'Yes'], [false, 'No']] },
  ],
  load: async (s) => { if (!s.hub || !s.hub.engine) return; try { const eng = await s.hub.engine('schedule'); s.schedule = { eng, set: await eng.settings() }; } catch { s.schedule = null; } },
};
