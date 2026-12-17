// Every number and switch in one place. Settings live in the `settings` record 'calendar' (never shared); switches for outside services are OFF until the server says its key exists.
export const RULES = { loadDays: 120, binDays: 30, feedDays: 120, rangeCap: 400, undoMax: 30, searchLimit: 30, tray: 30, feedRefreshMs: 12 * 3600000, responsesMs: 5 * 60000, alertDays: 7, ownBlocksPrivate: true };
export const SWITCHES = ['holidays', 'feeds', 'sync', 'ai', 'maps', 'weather', 'push', 'invites', 'booking', 'feedlink'];
export const SWITCH_TEXT = {
  holidays: ['Public holidays', 'A plain calendar of your country\u2019s public holidays.'], feeds: ['Subscribed calendars', 'Add a calendar link (school terms, fixtures). Read only.'],
  sync: ['Other calendars', 'Bring in Google, Outlook or iCloud events. Read only unless you switch on changes.'], ai: ['Pictures and plain words', 'Read an event from a screenshot or a pasted message. You check it before it is saved.'],
  maps: ['Travel time', 'Work out when to leave, and make a travel block in Schedule.'], weather: ['Weather on the day', 'Shown only when an event is outdoors.'],
  push: ['Alerts when the app is closed', 'Needs the app on your Home Screen.'], invites: ['Invitations by email', 'Invite people without the app. They answer from a link.'],
  booking: ['Bookable times', 'A page where others pick a time you offer.'], feedlink: ['Private subscribe link', 'Show your calendar in Apple, Google or Outlook calendar.'],
};
export const DEFAULTS = {
  calendars: [], filters: { who: 'both', show: { event: true, reminder: true, task: true, chore: true, routine: true, deadline: true, holiday: true, sub: true, busy: false, dim: true }, calendars: {} },
  toggles: Object.fromEntries(SWITCHES.map((k) => [k, false])), auto: {}, reminders: { on: false, defaults: true, showTitle: false, join: true }, pauseOnHolidays: false, country: null,
  accounts: {}, booking: { on: false }, feedlink: { calendars: [], detail: 'busy' }, window: { from: '08:00', to: '21:00' }, cities: [], rotations: [], personalDays: [], view: { phone: 'list', laptop: 'week' }, weather: { place: null }, consents: {},
};
const STAMPS = ['id', 'owner', 'createdBy', 'createdAt', 'updatedBy', 'updatedAt', 'deleted', 'v'];
const plain = (s) => Object.fromEntries(Object.entries(s || {}).filter(([k]) => !STAMPS.includes(k)));
export const merge = (s0) => { const s = plain(s0); return ({ ...DEFAULTS, ...(s || {}), filters: { ...DEFAULTS.filters, ...((s && s.filters) || {}), show: { ...DEFAULTS.filters.show, ...((s && s.filters && s.filters.show) || {}) } }, toggles: { ...DEFAULTS.toggles, ...((s && s.toggles) || {}) }, reminders: { ...DEFAULTS.reminders, ...((s && s.reminders) || {}) } }); };
