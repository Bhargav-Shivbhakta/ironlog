// Every number, list and default of the Notifications engine lives here (no other file carries these as literals).
import { BRAND } from '../../core/brand.js';
export const PRIORITY = Object.freeze(['safety', 'due', 'nudge', 'tip']);          // strongest first
export const rank = (p) => { const i = PRIORITY.indexOf(p); return i < 0 ? PRIORITY.length : i; };
export const SOFT = Object.freeze(['nudge', 'tip']);                              // the two that obey the daily cap
export const ACTIONS = Object.freeze(['done', 'snooze', 'later']);

// App names for the lock screen title. `private` apps never show their own words on a lock screen (weight, money, food, skin).
export const APPS = Object.freeze({
  training: { name: 'Training', private: true }, diet: { name: 'Diet', private: true }, budget: { name: 'Budget', private: true }, skin: { name: 'Skin', private: true },
  todo: { name: 'To-do' }, schedule: { name: 'Schedule' }, calendar: { name: 'Calendar' }, clock: { name: 'Clock' }, chores: { name: 'Chores' },
  grocery: { name: 'Grocery' }, water: { name: 'Water' }, pledge: { name: 'Pledge' }, notes: { name: 'Notes' }, insights: { name: 'Tips' },     // Settings v2: Notes added; "Checklists" is not an app (its notices are Notes lists; a device that learned one still lists it)
});
export const HOME = BRAND.name;

export const CFG = {
  cap: { default: 4, min: 0, max: 12, tipsPerDay: 1 },          // nudges + tips a person gets in a day (safety and due never count)
  bundle: { soft: 30, due: 10 },                                 // notices that would ring within this many minutes become one (safety never joins)
  snooze: { options: [10, 30, 60], default: 30, max: 3 },        // minutes; how many times one notice may be snoozed
  later: { fallbackMin: 180, margin: 5 },                        // "later" without a learned time; stay this many minutes before a deadline
  quiet: { on: true, from: '22:00', to: '07:00' },
  tone: { default: 'gentle', options: ['gentle', 'direct'] },
  learn: { keep: 30, minSamples: 4, bucketMin: 30, spreadMin: 60 },   // last 30 times the person acted; need 4 before we trust it
  defaults: { nudgeAt: 17 * 60 + 30, tipAt: 9 * 60 + 30 },       // minute of day, used until we have learned a better time
  keep: { sentDays: 3, inbox: 60, logDays: 40 },
  part: { morningTo: 12 * 60, afternoonTo: 17 * 60, eveningTo: 21 * 60 },
};
export const DEFAULT_SETTINGS = Object.freeze({ on: true, tone: CFG.tone.default, cap: CFG.cap.default, quiet: { ...CFG.quiet }, apps: {}, kinds: {}, showTitles: false, pausedDay: null });
export const withDefaults = (s = {}) => ({ ...DEFAULT_SETTINGS, ...s, quiet: { ...CFG.quiet, ...(s.quiet || {}) }, apps: { ...(s.apps || {}) }, kinds: { ...(s.kinds || {}) } });
export const toMin = (hm) => { const [h, m] = String(hm).split(':').map(Number); return h * 60 + (m || 0); };
export const fromMin = (m) => { const x = ((Math.round(m) % 1440) + 1440) % 1440; return String(Math.floor(x / 60)).padStart(2, '0') + ':' + String(x % 60).padStart(2, '0'); };
export const MIN = 60000;
