// Rows for Settings › Privacy and data (the Settings v2 row model, features/settings/rows.js), added by launch ops 2026-12-23:
//   counts   "Share anonymous usage counts": on unless turned off (core/usage/counts.js screen counts and core/usage/vitals.js page speed; Global Privacy Control / Do Not Track always win)
//   cookies  "Cookies": the essential-cookies notice (features/privacy/cookie-notice.js), shown only while its switch is on (LG-4, default off)
// Wiring (the Settings v2 owner; features/settings/whole.js is theirs): add PRIVACY_GROUP to the `privacy` page's groups, after 'main':
//   import { PRIVACY_GROUP } from '../privacy/rows.js';   …   groups: [ {id:'main',…}, PRIVACY_GROUP, {id:'who',…}, … ]
import { choice, setChoice, browserSaysNo } from '../../core/usage/counts.js';
import { NOTICE, on } from './cookie-notice.js';

export const PRIVACY_GROUP = {
  id: 'counts', title: '',
  rows: [
    { id: 'counts', kind: 'toggle', label: 'Share anonymous usage counts', owner: 'privacy.counts', syn: 'analytics statistics tracking telemetry usage speed performance web vitals', rec: true,
      value: () => choice() && !browserSaysNo(), set: async (s, v) => { setChoice(v); return () => setChoice(!v); } },
    { id: 'cookies', kind: 'info', label: NOTICE.title, value: () => 'Essential only', show: () => on(), syn: 'cookies recaptcha app check consent' },
  ],
};
