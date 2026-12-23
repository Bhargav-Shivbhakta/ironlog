// Chores' settings page (Settings v2, SPEC §5 Chores): the rows that are Chores' own. The template (features/settings/template.js) adds the groups
// every app shares. Reminders are rows here (engines/chores reminders.prefs / set); quiet hours have one home, Settings › Notifications, and the
// Chores engine reads them from there (engine-more.js d.quietHours). The things you make and the tools open Chores' own sheets and pages.
const on = (s) => !!s.chores;
const rp = (s) => s.chores.rem;
async function rem(s, patch) {
  const was = JSON.parse(JSON.stringify(rp(s)));
  const next = {}; for (const [k, v] of Object.entries(patch)) { const [a, b] = k.split('.'); next[a] = { ...(next[a] || rp(s)[a]), [b]: v }; }
  await s.chores.eng.reminders.set(next); s.chores.rem = await s.chores.eng.reminders.prefs();
  return async () => { await s.chores.eng.reminders.set({ before: was.before, after: was.after }); s.chores.rem = await s.chores.eng.reminders.prefs(); };
}
const remRow = (id, label, key, kind, extra = {}) => ({ id, label, kind, owner: 'chores.reminders.' + key, show: on, value: (s) => { const [a, b] = key.split('.'); return rp(s)[a][b]; }, set: (s, v) => rem(s, { [key]: v }), ...extra });
const hours = (s, cur) => s.halfHours(cur);
const open = (a) => (s) => s.ctx.openApp('chores', a);
const LEVEL = 'hub.setup.choresLevel';

export const SETTINGS = {
  app: 'chores',
  help: 'When Chores reminds you, how fairly the work is shared, and your rooms and chores.',
  soon: 'Delete Chores data',
  notifications: [
    remRow('before', 'Before it is due', 'before.on', 'toggle', { rec: true, syn: 'remind reminders' }),
    remRow('before-min', 'How long before', 'before.minutes', 'seg', { said: 'Remind', rec: 30, show: (s) => on(s) && rp(s).before.on, opts: [[15, '15 min'], [30, '30 min'], [60, '1 h'], [120, '2 h']] }),
    remRow('no-time', 'Chores with no time', 'before.noTimeAt', 'pick', { rec: '09:00', show: (s) => on(s) && rp(s).before.on, opts: (s) => hours(s, rp(s).before.noTimeAt) }),
    remRow('day-before', 'Also the evening before', 'before.dayBefore', 'toggle', { rec: false, show: (s) => on(s) && rp(s).before.on }),
    remRow('after', 'After it is due', 'after.on', 'toggle', { rec: true, syn: 'late overdue remind' }),
    remRow('after-min', 'How long after', 'after.minutes', 'seg', { said: 'Remind after', rec: 120, show: (s) => on(s) && rp(s).after.on, opts: [[60, '1 h'], [120, '2 h'], [180, '3 h']] }),
    remRow('after-max', 'Reminders after', 'after.max', 'seg', { rec: 2, show: (s) => on(s) && rp(s).after.on, opts: [[1, '1'], [2, '2'], [3, '3']] }),
    remRow('evening', 'Evening line', 'after.eveningAt', 'pick', { rec: '20:00', show: (s) => on(s) && rp(s).after.on, opts: (s) => hours(s, rp(s).after.eveningAt), syn: 'summary night' }),
    { id: 'today-list', kind: 'nav', label: 'Reminders today', show: on, open: open('c.rem.open'), syn: 'what is coming' },
  ],
  sharing: [{ id: 'helpers', kind: 'nav', label: 'Helper links', open: open('c.page|helpers'), syn: 'cleaner babysitter link' }],
  groups: [
    { id: 'home', title: 'Home', help: 'Your rooms, who lives there and how often things get done. Weather moves outdoor chores on rainy days.', rows: [
      { id: 'rooms-setup', kind: 'nav', label: 'Rooms and how thorough', icon: 'house', open: open('c.setup.open'), syn: 'about the home pet kids balcony plants light normal thorough tidy' },
      { id: 'people', kind: 'nav', label: 'People and you', icon: 'user', open: open('c.page|people') },
      { id: 'weather', kind: 'nav', label: 'Weather', icon: 'cloud-sun', open: open('c.page|weather'), syn: 'rain outdoor move' },
      { id: 'season', kind: 'nav', label: 'Seasons and projects', icon: 'leaf', open: open('c.page|season') },
    ] },
    { id: 'fair', title: 'People and fair share', help: 'Fair share shows who did how much; taking turns needs both of you to agree. Points and rewards are off until you turn them on.', rows: [
      { id: 'fair', kind: 'nav', label: 'Fair share', icon: 'users', open: open('c.fair.open'), syn: 'take turns rotation split' },
      { id: 'points', kind: 'nav', label: 'Points and rewards', icon: 'trophy', open: open('c.page|points'), syn: 'allowance leaderboard', value: (s) => (s.chores ? (s.chores.points.on ? 'On' : 'Off') : '') },
      { id: 'allowance', kind: 'nav', label: 'Allowance', icon: 'wallet', open: open('c.page|allowance'), syn: 'pocket money' },
    ] },
    { id: 'pause', title: '', rows: [{ id: 'hold', kind: 'nav', label: 'Pause chores', icon: 'clock', open: open('c.hold.open'), syn: 'holiday trip vacation break', value: (s) => (s.chores && s.chores.hold ? 'Paused' : 'Not paused') }] },
  ],
  make: [
    { id: 'chores', kind: 'nav', label: 'Chores', icon: 'list-checks', open: open('c.all.open'), syn: 'rename hide delete' },
  ],
  // Chores' own rules (its engine runs them): the Automations row opens its sheet with the rules, what waits for you and what was done
  automations: [{ id: 'own-rules', kind: 'nav', label: 'Chores’ own rules', open: open('c.am.open'), syn: 'rules schedule block tick' }],
  data: [
    { id: 'merge', kind: 'button', label: 'Merge old lists', show: (s) => !!(s.chores && s.chores.schedule), open: open('c.merge.open') },
    { id: 'backup', kind: 'nav', label: 'Backup and restore', icon: 'download', open: open('c.page|backup'), syn: 'save file' },
  ],
  setup: [
    { q: 'How tidy do you like it?', answers: [['normal', 'Normal'], ['light', 'Light'], ['thorough', 'Thorough']], rec: 'normal', apply: (s, v) => { try { sessionStorage.setItem(LEVEL, v); } catch { /* normal */ } } },
    { q: 'Which rooms do you have?', answers: [['typical', 'Use a typical home'], ['pick', 'Pick rooms']], rec: 'typical',
      apply: async (s, v) => {
        if (v === 'pick') return { then: 'c.setup.open' };
        let level = 'normal'; try { level = sessionStorage.getItem(LEVEL) || 'normal'; } catch { /* normal */ }
        await s.chores.eng.setup.apply({ rooms: ['kitchen', 'bathroom', 'bedroom', 'living', 'laundry'], flags: [], level });
      } },
    { q: 'When should we remind you?', answers: [[30, 'Half an hour before'], [15, '15 minutes before'], [60, 'An hour before'], [0, 'Don’t remind me']], rec: 30,
      apply: (s, v) => rem(s, v ? { 'before.on': true, 'before.minutes': v } : { 'before.on': false }) },
  ],
  fresh: async (hub) => { const e = await hub.engine('chores'); return !(await e.setup.done()) && !((await hub.store.query('chores', [])) || []).length; },
  load: async (s) => {
    if (!s.hub || !s.hub.engine) return;
    try { const eng = await s.hub.engine('chores'); const [rem0, hold, points] = await Promise.all([eng.reminders.prefs(), eng.hold.get().catch(() => null), eng.points.get().catch(() => ({ on: false }))]); s.chores = { eng, rem: rem0, hold, points, schedule: !!(s.owned && s.owned('schedule')) }; } catch { s.chores = null; }
  },
};
