'use strict';
// Kind -> bundle. One list, used by the guard here and printed into firestore.rules by `node lib/catalog.js` so they can't drift
// (docs/security/ENTITLEMENTS.md §2, §5.1). '' = free. The test checks that every kind in data/kinds.js is classified.
const BODY = ['workouts', 'cardio', 'checkins', 'water', 'waterPlan', 'diary', 'goals', 'recipes', 'meals', 'trainingPlan', 'body',
  'skinPlan', 'skinDone', 'skinProducts', 'skinCheckins', 'skinTracking', 'skinReviews', 'skinPhotos', 'skinVault', 'pledges', 'pledgeShares', 'pledgeProofs', 'pledgeProofShares', 'foods'];
// CEO bundles (2026-12-18): Free = Today, Clock, Calendar; Day = To-Do, Schedule, Clock focus extras; Home = Grocery + Cook, Budget, Chores, Notes and lists; Body = Training, Diet, Water, Skin, Pledge.
// Calendar (events, occasions) and Clock (alarms, basic focus sessions) are free; the focus extras are a Day feature checked in the app and on the server, not by kind.
const DAY = ['routines', 'blockDone', 'scheduleCategories', 'tasks', 'taskLists', 'taskTemplates'];
const HOME = ['transactions', 'budgetCategories', 'bills', 'recurring', 'debts', 'accounts', 'investments', 'incomeSources', 'taxReturns',
  'chores', 'choreLog', 'products', 'pantry', 'pantryMoves', 'shopWeeks', 'shopLines', 'notes', 'lists', 'listItems'];
const FREE = ['events', 'occasions', 'occasionCategories', 'alarms', 'focusSessions', 'focusPresence', 'settings', 'layouts', 'photos', 'automations', 'dailyScores', 'reminders', 'pushSubscriptions', 'changes', 'inbox', 'shares', 'private', 'personalPlan', 'healthInbox', 'clockLog', 'proposals', 'automationRuns'];

const BUNDLE_OF = {};
for (const [list, b] of [[BODY, 'b'], [DAY, 'd'], [HOME, 'h'], [FREE, '']]) for (const k of list) BUNDLE_OF[k] = b;
// `basic` kinds are free to write but some fields need a bundle (ENTITLEMENTS §2).
const PAID_FIELDS = { tasks: { fields: ['repeat', 'reminderRule'], bundle: 'd' } };

const bundleOf = (kind) => (kind in BUNDLE_OF ? BUNDLE_OF[kind] : null); // null = unknown kind (a bug: fail closed)

// Which bundle each AI task / paid server feature needs.
const APP_BUNDLE = { training: 'b', diet: 'b', water: 'b', skin: 'b', pledge: 'b', todo: 'd', schedule: 'd', calendar: 'd',
  grocery: 'h', budget: 'h', chores: 'h', notes: 'h' };   // AI tasks and paid server features (Free has no AI, so Calendar's AI stays on Day)
// What a repeating push reminder needs, by the door it belongs to: Today, Clock (alarms) and Calendar are free; every other door needs its app's bundle.
const DOOR_BUNDLE = { today: '', clock: '', calendar: '', todo: 'd', schedule: 'd', training: 'b', diet: 'b', water: 'b', skin: 'b', pledge: 'b', grocery: 'h', budget: 'h', chores: 'h', notes: 'h' };

// The rules copy (firestore.rules, between the `catalog:begin` and `catalog:end` lines; test/core.test.js checks it is identical).
// A `basic` kind (PAID_FIELDS) is free to write, so it is left out of the bundle lists; its paid fields are checked by value
// (a task always carries `repeat: null`, so "the field is present" would block everyone).
function rulesFragment() {
  const basic = Object.keys(PAID_FIELDS); const q = (l) => l.filter((k) => !basic.includes(k)).map((k) => `'${k}'`).join(', ');
  const used = basic.map((k) => `(k == '${k}' && (${PAID_FIELDS[k].fields.map((f) => `request.resource.data.get('${f}', null) != null`).join(' || ')}))`).join(' || ') || 'false';
  const pb = basic.map((k) => `k == '${k}' ? '${PAID_FIELDS[k].bundle}'`).join(' : ');
  return `function bundleOf(k) {\n  return k in [${q(BODY)}] ? 'b'\n       : k in [${q(DAY)}] ? 'd'\n       : k in [${q(HOME)}] ? 'h' : '';\n}\n`
    + `function paidFieldsUsed(k) { return ${used}; }\n`
    + `function paidFieldsBundle(k) { return ${pb ? pb + " : ''" : "''"}; }`;
}
module.exports = { bundleOf, PAID_FIELDS, APP_BUNDLE, DOOR_BUNDLE, rulesFragment, lists: { BODY, DAY, HOME, FREE } };
if (require.main === module) console.log(rulesFragment());
