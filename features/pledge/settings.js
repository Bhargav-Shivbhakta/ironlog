// Pledge's settings page (Settings v2, SPEC §5 Pledge): the rows that are Pledge's own. The template (features/settings/template.js) adds the groups every
// app shares: Notifications, Sharing, Make it yours (App icon, Today widget), Automations (Pledge's rules are the shared engine's, packs/own.js), Data, About.
// Values are read from and written to the Pledge engine (engines/pledge: settings() / setSettings(patch) -> {undo}). Each pledge keeps its own reminder
// time (Pledge › a pledge › Reminders and rest days); the outside services that need a key stay in Pledge's own sheet until they work.
import { DEFAULTS } from '../../engines/pledge/engine-extra.js';

const on = (s) => !!s.pledge;
const st = (s) => s.pledge.set || DEFAULTS;
const open = (a) => (s) => s.ctx.openApp('pledge', a);
async function put(s, patch) {
  const r = await s.pledge.eng.setSettings(patch); s.pledge.set = await s.pledge.eng.settings();
  return async () => { await r.undo(); s.pledge.set = await s.pledge.eng.settings(); };
}

export const SETTINGS = {
  app: 'pledge',
  help: 'Reminders, rest days, what your partner sees, and your pledges.',
  soon: 'One reminder time and days for every pledge, sounds, the page Pledge opens on, Export pledge history, Delete Pledge data',
  notifications: [
    { id: 'remind', kind: 'toggle', label: 'Pledge reminders', owner: 'pledge.remind', show: on, syn: 'remind nudge evening', value: (s) => st(s).remind !== false, rec: true, set: (s, v) => put(s, { remind: !!v }) },
  ],
  sharing: [
    { id: 'names', kind: 'toggle', label: 'Show pledge names to your partners', owner: 'pledge.shareTitles', show: (s) => on(s) && !!s.partner, syn: 'private titles partner sees', value: (s) => !!st(s).shareTitles, rec: false, set: (s, v) => put(s, { shareTitles: !!v }) },
  ],
  groups: [
    { id: 'rest', title: 'Rest days', help: 'A rest day is not a miss: the streak keeps going. Each pledge can also be paused for an illness or a holiday.', rows: [
      { id: 'rest-days', kind: 'seg', label: 'Rest days a month', owner: 'pledge.restPerMonth', show: on, syn: 'skip day off streak', opts: [0, 1, 2, 3, 4].map((n) => [n, String(n)]),
        value: (s) => (st(s).restPerMonth == null ? 2 : st(s).restPerMonth), rec: 2, set: (s, v) => put(s, { restPerMonth: +v }) },
      { id: 'week', kind: 'link', label: 'First day of the week', to: 'region', row: 'week', where: 'Language and region', value: (s) => ({ sun: 'Sunday', mon: 'Monday', sat: 'Saturday' })[s.region.weekStart] || '' },
    ] },
    // AI help, prize photos online and Health: switches that need a server key or the phone app; Pledge's own sheet shows only the ones that work here
    { id: 'connections', title: 'Connections', rows: [
      { id: 'services', kind: 'nav', label: 'Outside services', icon: 'link', open: open('p.sheet|app'), syn: 'ai photos health steps sleep' },
      { id: 'sources', kind: 'nav', label: 'Outside sources', icon: 'link', open: open('p.sheet|sources'), syn: 'github strava ticks' },
    ] },
  ],
  make: [
    { id: 'pledges', kind: 'nav', label: 'My pledges', icon: 'list-checks', open: open('p.sheet|all'), syn: 'promises goals rename' },
    { id: 'people', kind: 'nav', label: 'People', icon: 'users', open: open('p.sheet|squad'), syn: 'cheers partner squad helpers' },
    { id: 'progress', kind: 'nav', label: 'Level and programmes', icon: 'trophy', open: open('p.sheet|progress'), syn: 'level badges programmes' },
  ],
  data: [
    { id: 'backup', kind: 'nav', label: 'Save and restore', icon: 'download', open: open('p.sheet|backup'), syn: 'backup file table csv restore' },
    { id: 'bin', kind: 'nav', label: 'Recently deleted', icon: 'trash-2', open: open('p.sheet|bin'), syn: 'undo bin' },
  ],
  setup: [
    { q: 'A reminder in the evening if a pledge is not done?', row: 'remind', answers: [[true, 'Yes, remind me'], [false, 'No reminders']] },
    { q: 'How many rest days a month?', row: 'rest-days', answers: [[0, 'None'], [2, 'Two'], [4, 'Four']] },
  ],
  // no fresh(): Skin and Pledge have their own first run (pick a start / make your first pledge); their setup is in About › Run setup again
  load: async (s) => { if (!s.hub || !s.hub.engine) return; try { const eng = await s.hub.engine('pledge'); s.pledge = { eng, set: await eng.settings() }; } catch { s.pledge = null; } },
};
