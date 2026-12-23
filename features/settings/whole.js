// The whole app's pages (SPEC §4): Settings home, Notifications, Language and region, Appearance, Wren and voice, Automations, Privacy and data.
// Rows only: values come from the state a page loaded (state.js); a nav row with `open` opens one of the sheets that already exist (their
// controls are unchanged, only the entry row moved: SPEC §10). Nothing here is greyed: a row that cannot work yet does not show (fix 4).
import * as R from '../../core/region/region.js';
import { PRIVACY_GROUP } from '../privacy/rows.js';      // launch ops: usage counts and the cookie notice

// Settings › Apps (CEO 2026-12-23: Today first)
export const APP_ORDER = ['today', 'training', 'diet', 'water', 'skin', 'pledge', 'grocery', 'budget', 'chores', 'notes', 'todo', 'schedule', 'calendar', 'clock'];
export const NAMES = { today: 'Today', training: 'Training', diet: 'Diet', water: 'Water', skin: 'Skin', pledge: 'Pledge', grocery: 'Grocery', budget: 'Budget', chores: 'Chores', notes: 'Notes', todo: 'To-Do', schedule: 'Schedule', calendar: 'Calendar', clock: 'Clock' };
const sheet = (name) => (s) => s.ctx.sheets((x) => x.setting(name));
const pref = (s, k, d = null) => s.prefs.get(k, d);
// a device choice kept by settings-prefs (theme, look, text…): set it, apply it, and give back the way to undo
const setPref = (k, v) => async (s) => { const was = s.prefs.get(k); s.prefs.set(k, v); s.prefs.apply(); return async () => { s.prefs.set(k, was); s.prefs.apply(); }; };
const region = (patch) => async (s) => { const r = await s.regionSave(patch); return () => s.regionUndo(r); };

const root = {
  id: 'root', title: 'Settings', app: 'today',
  groups: [
    { id: 'household', title: 'Household', rows: [
      { id: 'sharing', kind: 'nav', label: 'Sharing', icon: 'users', open: sheet('sharing'), value: (s) => (s.partner ? `${s.levelName} · ${s.partner}` : ''), syn: 'household invite partner share' },
      { id: 'switch', kind: 'toggle', label: 'Switch person', icon: 'user-check', owner: 'household.switchPerson', show: (s) => !!s.partner, value: (s) => !!s.switchOn, rec: false,
        set: async (s, on) => { await s.ctx.people?.setOn(on); return async () => s.ctx.people?.setOn(!on); } },
    ] },
    { id: 'general', title: 'General', rows: [
      { id: 'notifications', kind: 'nav', label: 'Notifications', icon: 'bell', to: 'notifications', value: (s) => (s.notify ? (s.notify.settings.on ? 'On' : 'Off') : '') },
      { id: 'region', kind: 'nav', label: 'Language and region', icon: 'globe', to: 'region', value: (s) => s.region.region },
      { id: 'appearance', kind: 'nav', label: 'Appearance', icon: 'palette', to: 'appearance', value: (s) => [s.lookName, s.themeName].filter(Boolean).join(' · ') },
      { id: 'voice', kind: 'nav', label: 'Wren and voice', icon: 'mic', to: 'voice', value: (s) => (pref(s, 'voice') === '1' ? 'On' : 'Off') },
      { id: 'apps', kind: 'nav', label: 'Apps and order', icon: 'layout-grid', open: (s) => s.ctx.act('apps.edit'), value: (s) => `${s.appCount} apps`, syn: 'reorder hide sidebar' },
      { id: 'automations', kind: 'nav', label: 'Automations', icon: 'zap', to: 'automations', value: (s) => (s.auto && s.auto.waiting ? `${s.auto.waiting} waiting` : ''), syn: 'rules automatic links' },
    ] },
    { id: 'privacy', title: '', rows: [{ id: 'privacy', kind: 'nav', label: 'Privacy and data', icon: 'lock', to: 'privacy', syn: 'export delete account private' }] },
    { id: 'apps', title: 'Apps', rows: APP_ORDER.map((a) => ({ id: 'app-' + a, kind: 'app', app: a, label: NAMES[a], to: 'app:' + a, show: (s) => a === 'today' || s.owned(a), value: (s) => (s.appValue ? s.appValue(a) : '') })) },
    { id: 'more', title: '', rows: [
      // kept from the old Settings home until Insights has its place in Today's "…" (SPEC §7 says it is there; it is not yet): nothing lost (A1)
      { id: 'insights', kind: 'nav', label: 'Insights', icon: 'chart-column', open: (s) => s.ctx.router.go('insights'), syn: 'scores stats how am i doing' },
      { id: 'install', kind: 'nav', label: 'Install app', icon: 'download', open: sheet('install'), syn: 'home screen dock' },
      { id: 'about', kind: 'nav', label: 'About and licences', icon: 'info', open: sheet('about'), syn: 'legal privacy policy terms version' },
    ] },
    { id: 'reset', title: '', rows: [{ id: 'reset-all', kind: 'button', label: 'Reset all settings to recommended', icon: 'rotate-ccw', run: 'resetAll', confirm: 'Every setting goes back to the recommended one. Your data, account and household stay.' }] },
  ],
};

const notifications = {
  id: 'notifications', title: 'Notifications', app: 'today', syn: 'alerts reminders push', foot: 'Safety alerts always come through.', need: ['notify'],
  groups: [
    { id: 'main', title: '', rows: [
      { id: 'allow', kind: 'toggle', label: 'Allow notifications on this phone', owner: 'notify.on', show: (s) => !!s.notify, value: (s) => s.notify.settings.on, rec: true, syn: 'push browser turn on',
        set: async (s, on) => { await s.notifySet({ on }); if (on) s.ctx.askPermission?.(); return () => s.notifySet({ on: !on }); } },
      { id: 'pause', kind: 'toggle', label: 'Pause everything today', owner: 'notify.pausedDay', show: (s) => !!s.notify && s.notify.settings.on, value: (s) => s.notify.paused, rec: false, noReset: true,
        set: async (s, on) => { await s.notifyPause(on); return () => s.notifyPause(!on); } },
    ] },
    { id: 'how', title: 'How they come', help: 'Tone is how nudges are worded. Most nudges a day caps the gentle reminders; things that are due and safety alerts always come. In quiet hours, reminders wait until the morning. With names hidden, the lock screen says only which app it is.', rows: [
      { id: 'tone', kind: 'pick', label: 'Tone', owner: 'notify.tone', show: (s) => !!s.notify, opts: [['gentle', 'Gentle'], ['direct', 'Direct']], value: (s) => s.notify.settings.tone, rec: 'gentle', set: async (s, v) => { const was = s.notify.settings.tone; await s.notifySet({ tone: v }); return () => s.notifySet({ tone: was }); } },
      { id: 'cap', kind: 'pick', label: 'Most nudges a day', owner: 'notify.cap', show: (s) => !!s.notify, opts: [[2, '2'], [4, '4'], [6, '6'], [8, '8']], value: (s) => s.notify.settings.cap, rec: 4, set: async (s, v) => { const was = s.notify.settings.cap; await s.notifySet({ cap: +v }); return () => s.notifySet({ cap: was }); } },
      // Quiet hours: on or off, then any start and end in half hours (the old sheet let you type any time: nothing lost)
      { id: 'quiet', kind: 'toggle', label: 'Quiet hours', owner: 'notify.quiet', show: (s) => !!s.notify, syn: 'do not disturb night sleep', value: (s) => s.notify.settings.quiet.on, rec: true,
        set: async (s, on) => { await s.notifySet({ quiet: { on } }); return () => s.notifySet({ quiet: { on: !on } }); } },
      ...['from', 'to'].map((k) => ({ id: 'quiet-' + k, kind: 'pick', label: k === 'from' ? 'From' : 'Until', said: k === 'from' ? 'Quiet hours from' : 'Quiet hours until', syn: 'quiet hours ' + (k === 'from' ? 'start begin' : 'end stop'), owner: 'notify.quiet.' + k, show: (s) => !!s.notify && s.notify.settings.quiet.on,
        opts: (s) => s.halfHours(s.notify.settings.quiet[k]), value: (s) => s.notify.settings.quiet[k], rec: k === 'from' ? '22:00' : '07:00',
        set: async (s, v) => { const was = s.notify.settings.quiet[k], other = s.notify.settings.quiet[k === 'from' ? 'to' : 'from']; if (v === other) throw new Error('Quiet hours need to start and end at different times.'); await s.notifySet({ quiet: { [k]: v } }); return () => s.notifySet({ quiet: { [k]: was } }); } })),
      { id: 'titles', kind: 'toggle', label: 'Show names on the lock screen', owner: 'notify.showTitles', show: (s) => !!s.notify, syn: 'title privacy reminder text', value: (s) => s.notify.settings.showTitles, rec: false, set: async (s, on) => { await s.notifySet({ showTitles: on }); return () => s.notifySet({ showTitles: !on }); } },
    ] },
    { id: 'apps', title: 'Apps', rows: APP_ORDER.filter((a) => a !== 'today').map((a) => ({ id: 'n-' + a, kind: 'app', app: a, label: NAMES[a], to: 'app:' + a, show: (s) => !!s.notify && s.owned(a) && s.notifyApp(a) != null, value: (s) => (s.notifyApp(a) ? 'On' : 'Off') })) },
  ],
};

// Language and region: a unit row shows once an app reads it (`live`); the others join as their apps move onto core/region (stages 2 and 3)
const unitRow = (k) => ({ id: 'u-' + k, kind: 'seg', label: R.UNITS[k].label, owner: 'region.units.' + k, show: (s) => s.region.perUnit && s.live.has('unit.' + k), opts: R.UNITS[k].opts.map((o) => [o, o]),
  value: (s) => s.region.units[k], rec: (s) => R.unitsOf(s.region.system)[k], syn: { body: 'kg lb weight kilos pounds stone', gym: 'kg lb plates bar', dist: 'miles kilometres', energy: 'calories', food: 'grams ounces', drink: 'water millilitres ounces', temp: 'celsius fahrenheit weather', wind: 'weather' }[k],
  set: async (s, v) => { const was = await s.regionSave({ perUnit: true, units: { ...s.region.units, [k]: v } }); return () => s.regionUndo(was); } });
const regionPage = {
  id: 'region', title: 'Language and region', app: 'today', soon: 'More languages', syn: 'units format',
  groups: [
    { id: 'preview', title: '', rows: [{ id: 'preview', kind: 'preview', label: 'Preview', value: (s) => s.preview }] },
    { id: 'region', title: '', rows: [{ id: 'region', kind: 'pick', label: 'Region', owner: 'region.region', syn: 'country holidays', opts: R.REGIONS.map((r) => [r[0], r[1]]), value: (s) => s.region.region, rec: (s) => s.deviceRegion, noReset: true, set: (s, v) => region({ region: v })(s) }] },
    { id: 'time', title: 'Time and dates', help: 'Times and dates in every app follow these. With the time zone set automatically, Wrenna follows the zone this device is in.', rows: [
      { id: 'tzauto', kind: 'toggle', label: 'Set time zone automatically', owner: 'region.tzAuto', value: (s) => s.region.tzAuto, rec: true, set: (s, on) => region(on ? { tzAuto: true } : { tzAuto: false, tz: s.region.tz || s.deviceZone })(s) },
      { id: 'tz', kind: 'pick', label: 'Time zone', owner: 'region.tz', show: (s) => !s.region.tzAuto, opts: (s) => s.zones, value: (s) => s.region.tz || s.deviceZone, rec: (s) => s.deviceZone, set: (s, v) => region({ tz: v })(s) },
      { id: 'hours', kind: 'seg', label: 'Time format', owner: 'region.hours', syn: '24-hour clock am pm', opts: [['12', '12-hour'], ['24', '24-hour']], value: (s) => s.hour24 ? '24' : '12', rec: (s) => s.localeHour, set: (s, v) => region({ hours: v === s.localeHour ? 'auto' : v })(s) },
      { id: 'date', kind: 'pick', label: 'Date format', owner: 'region.dateFormat', syn: 'dates', opts: R.DATE_FORMATS, value: (s) => s.region.dateFormat, rec: (s) => R.defaults(s.region.region).dateFormat, set: (s, v) => region({ dateFormat: v })(s) },
      { id: 'week', kind: 'seg', label: 'First day of the week', owner: 'region.weekStart', show: (s) => s.live.has('weekStart'), syn: 'start of week monday sunday', opts: R.WEEK_STARTS, value: (s) => s.region.weekStart, rec: 'mon', set: (s, v) => region({ weekStart: v })(s) },
    ] },
    { id: 'units', title: 'Units', help: 'Measurement sets every unit at once. Choose unit by unit to mix them, for example kilograms with miles.', rows: [
      { id: 'system', kind: 'seg', label: 'Measurement', owner: 'region.system', syn: 'units metric imperial kg lb', opts: R.SYSTEMS, value: (s) => s.region.system, rec: (s) => R.defaults(s.region.region).system, set: (s, v) => region({ system: v })(s) },
      { id: 'perunit', kind: 'toggle', label: 'Choose unit by unit', owner: 'region.perUnit', value: (s) => s.region.perUnit, rec: true, set: (s, on) => region({ perUnit: on })(s) },
      ...Object.keys(R.UNITS).map(unitRow),
    ] },
    { id: 'money', title: 'Money', help: 'One currency for the household. Changing it converts nothing.', rows: [
      { id: 'currency', kind: 'pick', label: 'Currency', owner: 'region.currency', show: (s) => s.live.has('currency'), syn: 'money dollar symbol', opts: R.CURRENCIES, value: (s) => s.region.currency, rec: (s) => R.defaults(s.region.region).currency, noReset: true,
        set: async (s, v) => { const undo = await region({ currency: v })(s), again = async () => { if (s.hub && s.hub.engines && s.hub.engines().includes('budget')) await (await s.hub.engine('budget')).loadCurrency(); };          // Budget open in this tab follows at once
          await again(); return async () => { await undo(); await again(); }; } },
      { id: 'number', kind: 'pick', label: 'Number format', owner: 'region.number', show: (s) => s.live.has('number'), opts: R.NUMBER_FORMATS, value: (s) => s.region.number, rec: (s) => R.defaults(s.region.region).number, set: (s, v) => region({ number: v })(s) },
    ] },
  ],
};

const appearance = {
  id: 'appearance', title: 'Appearance', app: 'today', syn: 'display theme',
  groups: [
    { id: 'look', title: 'Look', help: 'Style is the whole look of Wrenna. Theme picks light or dark; Auto follows this device. A tint colours the backgrounds.', rows: [
      { id: 'look', kind: 'seg', label: 'Style', owner: 'look.look', syn: 'look', opts: (s) => s.looks, value: (s) => s.lookKey, rec: 'precision', set: (s, v) => setPref('look', v)(s) },
      { id: 'theme', kind: 'seg', label: 'Theme', owner: 'look.theme', syn: 'dark mode night light black', opts: (s) => s.themes, value: (s) => s.themeKey, rec: 'light',
        set: async (s, v) => { const was = [s.prefs.get('tint'), s.prefs.get('theme')]; s.prefs.set('tint', null); s.prefs.set('theme', v); s.prefs.apply(); return async () => { s.prefs.set('tint', was[0]); s.prefs.set('theme', was[1]); s.prefs.apply(); }; } },
      { id: 'tint', kind: 'pick', label: 'Tint', owner: 'look.tint', syn: 'themes palette colour', opts: (s) => s.tints, value: (s) => s.prefs.get('tint', '') || '', rec: '',
        set: async (s, v) => { const was = [s.prefs.get('tint'), s.prefs.get('theme')]; s.prefs.set('tint', v || null); if (v) s.prefs.set('theme', s.tintMode(v)); s.prefs.apply(); return async () => { s.prefs.set('tint', was[0]); s.prefs.set('theme', was[1]); s.prefs.apply(); }; } },
      { id: 'glass', kind: 'nav', label: 'Glass colours', show: (s) => s.prefs.get('tint') === 'glass', open: sheet('display-glass'), syn: 'blur opacity' },
    ] },
    { id: 'text', title: 'Text', rows: [
      { id: 'larger', kind: 'toggle', label: 'Larger text', owner: 'look.textSize', syn: 'text size font bigger', value: (s) => s.prefs.get('textSize') === 'large', rec: false, set: (s, on) => setPref('textSize', on ? 'large' : 'normal')(s) },
      { id: 'contrast', kind: 'toggle', label: 'More contrast', owner: 'look.contrast', value: (s) => s.prefs.get('contrast') === 'more', rec: false, set: (s, on) => setPref('contrast', on ? 'more' : 'normal')(s) },
      { id: 'transparency', kind: 'toggle', label: 'Less transparency', owner: 'look.transparency', syn: 'glass blur', value: (s) => s.prefs.get('transparency') === 'reduce', rec: false, set: (s, on) => setPref('transparency', on ? 'reduce' : 'normal')(s) },
    ] },
    { id: 'colours', title: 'Colours', rows: [
      { id: 'people', kind: 'nav', label: 'People colours', open: sheet('colours'), syn: 'your colour avatar' },
      { id: 'wallpaper', kind: 'nav', label: 'Wallpaper', open: sheet('wallpaper'), value: (s) => s.paperName, syn: 'background photo' },
      { id: 'icons', kind: 'nav', label: 'App icons', open: sheet('icons') },
      { id: 'reset-look', kind: 'button', label: 'Reset Appearance to recommended', icon: 'rotate-ccw', run: 'resetLook' },
    ] },
  ],
};

const voice = {
  id: 'voice', title: 'Wren and voice', app: 'today', syn: 'jarvis wake word ai',
  groups: [{ id: 'voice', title: '', rows: [
    { id: 'voice', kind: 'nav', label: 'Voice', open: sheet('voice'), value: (s) => (pref(s, 'voice') === '1' ? 'On' : 'Off'), syn: 'hey wren listen things you can say command' },
    { id: 'ai', kind: 'nav', label: 'AI help', open: sheet('ai'), value: (s) => (s.aiOn ? 'On' : 'Off'), syn: 'ai key free-form claude' },
  ] }],
};

const automations = {
  id: 'automations', title: 'Automations', app: 'today', need: ['auto'], syn: 'rules',
  groups: [
    { id: 'main', title: '', rows: [
      { id: 'master', kind: 'toggle', label: 'Automatic links', owner: 'auto.master', show: (s) => !!s.auto, value: (s) => s.auto.master, rec: true, set: async (s, on) => { await s.auto.A.setMaster(on); return () => s.auto.A.setMaster(!on); } },
      { id: 'pause', kind: 'toggle', label: 'Pause for today', owner: 'auto.pause', show: (s) => !!s.auto, value: (s) => s.auto.paused, rec: false, noReset: true, set: async (s, on) => { await s.auto.A.pauseToday(on); return () => s.auto.A.pauseToday(!on); } },
    ] },
    { id: 'activity', title: '', rows: [{ id: 'activity', kind: 'nav', label: 'Needs you and recent activity', open: sheet('automations'), value: (s) => (s.auto && s.auto.waiting ? `${s.auto.waiting} waiting` : ''), syn: 'undo reminders coming up check now' }] },
    { id: 'apps', title: 'Rules, app by app', rows: APP_ORDER.filter((a) => a !== 'today').map((a) => ({ id: 'r-' + a, kind: 'app', app: a, label: NAMES[a], to: 'auto:' + a, show: (s) => !!s.auto && s.owned(a) && s.rulesOf(a).length > 0, value: (s) => { const n = s.rulesOf(a).length; return n + (n === 1 ? ' rule' : ' rules'); } })) },
  ],
};

const privacy = {
  id: 'privacy', title: 'Privacy and data', app: 'today',
  groups: [
    { id: 'main', title: '', rows: [{ id: 'hide', kind: 'toggle', label: 'Hide private details', owner: 'privacy.hide', syn: 'amounts weights hidden screen', value: (s) => s.prefs.get('hidePrivate') === '1', rec: false,
      set: async (s, on) => { await s.privacyToggle(on); return () => s.privacyToggle(!on); } }] },
    PRIVACY_GROUP,
    { id: 'who', title: 'Who sees what', rows: [{ id: 'sharing', kind: 'link', label: 'Sharing', to: 'root', row: 'sharing', where: 'Settings', value: (s) => (s.partner ? `${s.levelName} · ${s.partner}` : 'Not shared') }] },
    { id: 'data', title: 'Your data', rows: [
      { id: 'export', kind: 'button', label: 'Export all my data', run: 'exportData', syn: 'download backup file gdpr', value: (s) => s.exportNote || '' },
      { id: 'download', kind: 'nav', label: 'Download your file', show: (s) => !!s.exportUrl, href: '', hrefOf: (s) => s.exportUrl, value: () => 'Works for 7 days' },
      { id: 'apps', kind: 'nav', label: 'Each app’s data', to: 'privacy-apps', value: (s) => `${s.appCount} apps` },
    ] },
    { id: 'delete', title: '', rows: [{ id: 'delete', kind: 'danger', label: (s) => (s.deletePending ? 'Keep my account' : 'Delete account'), run: 'deleteAccount', confirm: (s) => (s.deletePending ? '' : 'Everything of yours is deleted after 14 days. You can stop it until then. A plan bought in the App Store or Google Play is not cancelled by deleting.'), value: (s) => s.deletePending || '' }] },
  ],
};
const privacyApps = { id: 'privacy-apps', title: 'Each app’s data', app: 'today', back: 'privacy',
  groups: [{ id: 'apps', title: '', rows: APP_ORDER.filter((a) => a !== 'today').map((a) => ({ id: 'd-' + a, kind: 'app', app: a, label: NAMES[a], to: 'app:' + a, show: (s) => s.owned(a) })) }] };

export const WHOLE = [root, notifications, regionPage, appearance, voice, automations, privacy, privacyApps];
for (const p of WHOLE) p.back = p.back || (p.id === 'root' ? null : 'root');
