// Skin's settings page (Settings v2, SPEC §5 Skin): the rows that are Skin's own. The template (features/settings/template.js) adds the groups every
// app shares: Notifications, Sharing, Make it yours (App icon, Today widget), Automations (Skin's rules are the shared engine's, packs/own.js), Data, About.
// Values are read from and written to the Skin engine (engines/skin: settings() / setSettings(patch), setCycle(on)). What you make (steps, products,
// wishlist), the outside services and the backup file open Skin's own sheets.
import { CONSENT_TEXT } from '../../engines/skin/cycle.js';
import { NOTICE } from '../../engines/skin/notice.js';

const on = (s) => !!s.skin;
const st = (s) => s.skin.set || {};
const open = (a) => (s) => s.ctx.openApp('skin', a);
async function put(s, patch) {
  const was = Object.fromEntries(Object.keys(patch).map((k) => [k, st(s)[k] ?? null]));
  await s.skin.eng.setSettings(patch); s.skin.set = await s.skin.eng.settings();
  return async () => { await s.skin.eng.setSettings(was); s.skin.set = await s.skin.eng.settings(); };
}
const sw = (id, label, key, rec, syn, extra = {}) => ({ id, kind: 'toggle', label, owner: 'skin.' + key, show: on, syn, value: (s) => (st(s)[key] == null ? rec : !!st(s)[key]), rec, set: (s, v) => put(s, { [key]: !!v }), ...extra });

export const SETTINGS = {
  app: 'skin',
  help: 'Reminders, privacy, your programme and the things you keep in Skin.',
  soon: 'Product expiry reminder, skin type and concerns, the page Skin opens on, Delete Skin data',
  notifications: [
    ...['am', 'pm'].map((k) => ({ id: 'rem-' + k, kind: 'pick', label: k === 'am' ? 'Morning routine' : 'Evening routine', owner: 'skin.reminders.' + k, show: on, syn: 'routine reminder time ' + (k === 'am' ? 'morning' : 'night evening'),
      opts: (s) => s.halfHours((st(s).reminders || {})[k]), value: (s) => (st(s).reminders || {})[k], rec: k === 'am' ? '07:00' : '21:30',
      set: (s, v) => put(s, { reminders: { ...(st(s).reminders || { am: '07:00', pm: '21:30' }), [k]: v } }) })),
    sw('photo', 'Monthly progress photo', 'photoRemind', true, 'picture reminder month'),
  ],
  sharing: [
    { id: 'partner-sees', kind: 'seg', label: 'Your partner sees', owner: 'skin.partnerLevel', show: (s) => on(s) && !!s.partner, syn: 'share streak routine private',
      opts: [['none', 'Nothing'], ['streak', 'Streak'], ['routine', 'Routine']], value: (s) => st(s).partnerLevel || 'none', rec: 'none', set: (s, v) => put(s, { partnerLevel: v }) },
  ],
  groups: [
    { id: 'privacy', title: 'Privacy', help: CONSENT_TEXT, rows: [
      { id: 'cycle', kind: 'toggle', label: 'Cycle link', owner: 'skin.cycle', show: on, syn: 'period breakouts pattern', value: (s) => !!st(s).cycle, rec: false,
        set: async (s, v) => { const was = !!st(s).cycle; await s.skin.eng.setCycle(!!v); s.skin.set = await s.skin.eng.settings(); return async () => { await s.skin.eng.setCycle(was); s.skin.set = await s.skin.eng.settings(); }; } },
      sw('device-photos', 'New photos stay on this phone', 'deviceOnlyPhotos', false, 'photos device local backup'),
    ] },
    { id: 'programme', title: 'Programme', rows: [
      { id: 'milestones', kind: 'nav', label: 'Start date and milestones', icon: 'calendar-days', open: open('k.sheet|milestones'), syn: 'programme weeks start' },
    ] },
    { id: 'products', title: 'Product search', help: 'Looks up a product you scan or type in Open Beauty Facts. Only the name or barcode is sent.', rows: [
      sw('db', 'Look up barcodes in Open Beauty Facts (only the barcode is sent)', 'productDb', true, 'open beauty facts barcode scan lookup product database'),
    ] },
    // the outside services (AI notes, comparisons): their switches stay in Skin's own sheet, which shows only what works here
    { id: 'connections', title: 'Connections', rows: [{ id: 'connections', kind: 'nav', label: 'Outside services', icon: 'link', open: open('k.sheet|settings'), syn: 'ai notes compare photos' }] },
  ],
  make: [
    { id: 'routine', kind: 'nav', label: 'Routine steps', icon: 'list-checks', open: open('k.sheet|routine'), syn: 'steps morning evening order' },
    { id: 'my-products', kind: 'nav', label: 'My products', icon: 'package', open: open('k.sheet|products'), syn: 'stock bottles shelf' },
    { id: 'wish', kind: 'nav', label: 'Wishlist', icon: 'star', open: open('k.sheet|wish'), syn: 'want to buy' },
    { id: 'buddy', kind: 'nav', label: 'Routine buddy', icon: 'users', open: open('k.sheet|buddy'), syn: 'friend together' },
    { id: 'community', kind: 'nav', label: 'Community', icon: 'share', show: (s) => on(s) && !!s.skin.eng.community, open: open('k.sheet|community'), syn: 'others share routines' },
    { id: 'shelf', kind: 'nav', label: 'Scan my shelf', icon: 'scan-barcode', open: open('k.scanopen|shelf'), syn: 'barcode camera products' },
    { id: 'clinician', kind: 'nav', label: 'Share with a clinician', icon: 'link', open: open('k.sheet|share'), syn: 'doctor dermatologist report' },
  ],
  data: [
    { id: 'export', kind: 'button', label: 'Export a backup', icon: 'download', open: open('k.export'), syn: 'save file' },
    { id: 'import', kind: 'nav', label: 'Import a backup', icon: 'upload', open: open('k.sheet|settings'), syn: 'restore load file' },
  ],
  about: [
    { id: 'disclaimer', kind: 'preview', label: 'Health disclaimer', value: () => NOTICE.notDoctor + ' ' + NOTICE.general },
  ],
  setup: [
    { q: 'A reminder to take a progress photo once a month?', row: 'photo', answers: [[true, 'Yes, remind me'], [false, 'No, thanks']] },
    { q: 'When do you do your morning routine?', row: 'rem-am', answers: [['06:30', 'Around 6:30'], ['07:00', 'Around 7'], ['08:00', 'Around 8']] },
    { q: 'Look up the products you scan?', row: 'db', answers: [[true, 'Yes, use the product database'], [false, 'No, I type them in']] },
  ],
  // no fresh(): Skin and Pledge have their own first run (pick a start / make your first pledge); their setup is in About › Run setup again
  load: async (s) => { if (!s.hub || !s.hub.engine) return; try { const eng = await s.hub.engine('skin'); s.skin = { eng, set: await eng.settings() }; } catch { s.skin = null; } },
};
