'use strict';
// The switches in config/flags the admin site may change: only ones some server code actually reads. Anything not listed here is refused.
//   on/off      what the switch does when ON
//   danger      red confirm in the site, and the server wants confirm:true
//   lock        'on'  = the site may turn it off but never on (money: pledge stakes need the CEO's written approval first)
const F = (id, group, label, help, extra = {}) => ({ id, group, label, help, path: id.split('.'), danger: false, lock: null, ...extra });
const A = (name, label, help, extra) => F(`adapters.${name}.enabled`, 'Outside services', label, help, extra);

const FLAGS = Object.freeze([
  F('killSwitch.ai', 'Kill switches', 'Stop all AI', 'When on, no request uses our AI key. The apps answer with their built-in rules.', { danger: true }),
  F('killSwitch.signups', 'Kill switches', 'Stop new sign-ups', 'When on, the server refuses new accounts at the age and consent step. Signing in still works.', { danger: true }),
  F('killSwitch.export', 'Kill switches', 'Stop data downloads', 'When on, people cannot ask for a copy of their data. Use only for an incident: the law gives them this right.', { danger: true }),
  F('killSwitch.skinShare', 'Kill switches', 'Stop clinician links', 'When on, skin summary links stop opening and no new ones can be made.', { danger: true }),
  F('killSwitch.featureCounts', 'Kill switches', 'Stop usage counts', 'When on, the server keeps no screen counts. People can also turn them off in Settings.'),
  F('killSwitch.webVitals', 'Kill switches', 'Stop speed counts', 'When on, the server keeps no page speed counts (LCP, INP, CLS, TTFB). People can also turn them off in Settings.'),
  F('signupsOpen', 'Features', 'Open sign-up', 'When on, anyone can make an account and start a household. Keep it off while the site says coming soon.', { danger: true }),
  F('bankLinking', 'Features', 'Bank linking', 'Lets people link a bank. Keep off until two-step sign-in exists in the app.', { danger: true }),
  F('skinAi', 'Features', 'Skin photo AI', 'Lets people use AI to read labels and compare skin photos.'),
  F('skinShare', 'Features', 'Clinician links', 'Lets people share a skin summary by link.'),
  F('oldHubRetired', 'Features', 'The old app is retired', 'When on, deleting an account also erases the old app data under the same login. This cannot be undone.', { danger: true }),
  A('plaid', 'Plaid (US and Canada banks)', 'Bank connections through Plaid.'),
  A('truelayer', 'TrueLayer (UK banks)', 'Bank connections through TrueLayer.'),
  A('junction', 'Junction (health devices)', 'Health data from watches and rings.'),
  A('terra', 'Terra (health devices)', 'The other health data provider. Junction wins if both are on.'),
  A('strava', 'Strava', 'Activity days for Pledge.'),
  A('openfoodfacts', 'Open Food Facts', 'Food search and barcodes.'),
  A('openbeautyfacts', 'Open Beauty Facts', 'Skin product barcodes.'),
  A('fatsecret', 'FatSecret', 'A second food database.'),
  A('mapbox', 'Mapbox', 'Travel time and places.'),
  A('openmeteo', 'Open-Meteo', 'Weather.'),
  A('kroger', 'Kroger', 'Send the shopping list to a Kroger cart.'),
  A('calendarGoogle', 'Google Calendar', 'Bring in Google calendars.'),
  A('calendarMicrosoft', 'Microsoft Calendar', 'Bring in Outlook calendars.'),
  A('calendarICloud', 'iCloud Calendar', 'Bring in iCloud calendars.'),
  A('calendarShare', 'Booking and calendar links', 'Public booking pages, polls and calendar feeds.'),
  A('helper', 'Chores helper links', 'Links that let someone tick chores without an account.'),
  A('storage', 'File uploads', 'Attachments and chore photos.'),
  A('voice', 'Voice to text', 'Turns speech into text on phones that cannot.'),
  A('webpush', 'Web notifications', 'Notifications in browsers.'),
  A('resend', 'Email', 'Email for data downloads and our own alerts. Off also stops alerts to you.', { danger: true }),
  A('stripe', 'Pledge money stakes', 'Money stakes need your written approval and a lawyer first. The site can only turn this off.', { danger: true, lock: 'on' }),
]);
const byId = new Map(FLAGS.map((f) => [f.id, f]));
const read = (doc, flag) => flag.path.reduce((o, k) => (o == null ? undefined : o[k]), doc) === true;
// a copy of the flags document with one switch set; everything else is kept
function write(doc, flag, value) {
  const out = JSON.parse(JSON.stringify(doc || {})); let o = out;
  for (const k of flag.path.slice(0, -1)) { if (!o[k] || typeof o[k] !== 'object') o[k] = {}; o = o[k]; }
  o[flag.path[flag.path.length - 1]] = value;
  return out;
}
module.exports = { FLAGS, byId, read, write };
