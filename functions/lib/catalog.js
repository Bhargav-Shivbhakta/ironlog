'use strict';
// Kind -> bundle. One list, used by the guard here and printed into firestore.rules by `node lib/catalog.js` so they can't drift
// (docs/security/ENTITLEMENTS.md §2, §5.1). '' = free. The test checks that every kind in data/kinds.js is classified.
const BODY = ['workouts', 'cardio', 'checkins', 'water', 'waterPlan', 'diary', 'goals', 'recipes', 'meals', 'trainingPlan', 'body',
  'skinPlan', 'skinDone', 'skinProducts', 'skinCheckins', 'skinTracking', 'skinReviews', 'skinPhotos', 'skinVault', 'pledges', 'pledgeShares', 'foods'];
const DAY = ['routines', 'blockDone', 'scheduleCategories', 'events', 'focusSessions', 'alarms', 'notes', 'occasions', 'occasionCategories',
  'tasks', 'taskLists', 'taskTemplates', 'lists', 'listItems'];
const HOME = ['transactions', 'budgetCategories', 'bills', 'recurring', 'debts', 'accounts', 'investments', 'incomeSources', 'taxReturns',
  'chores', 'choreLog', 'products', 'pantry', 'pantryMoves', 'shopWeeks', 'shopLines'];
const FREE = ['settings', 'layouts', 'photos', 'automations', 'dailyScores', 'reminders', 'pushSubscriptions', 'changes', 'inbox', 'shares', 'private', 'personalPlan', 'healthInbox', 'clockLog', 'proposals', 'automationRuns'];

const BUNDLE_OF = {};
for (const [list, b] of [[BODY, 'b'], [DAY, 'd'], [HOME, 'h'], [FREE, '']]) for (const k of list) BUNDLE_OF[k] = b;
// `basic` kinds are free to write but some fields need a bundle (ENTITLEMENTS §2).
const PAID_FIELDS = { tasks: { fields: ['repeat', 'reminderRule'], bundle: 'd' } };

const bundleOf = (kind) => (kind in BUNDLE_OF ? BUNDLE_OF[kind] : null); // null = unknown kind (a bug: fail closed)

// Which bundle each AI task / paid server feature needs.
const APP_BUNDLE = { training: 'b', diet: 'b', water: 'b', skin: 'b', pledge: 'b', todo: 'd', schedule: 'd', calendar: 'd',
  grocery: 'h', budget: 'h', chores: 'h', notes: 'h' };

function rulesFragment() {
  const q = (l) => l.map((k) => `'${k}'`).join(', ');
  return `function bundleOf(k) {\n  return k in [${q(BODY)}] ? 'b'\n       : k in [${q(DAY)}] ? 'd'\n       : k in [${q(HOME)}] ? 'h' : '';\n}`;
}
module.exports = { bundleOf, PAID_FIELDS, APP_BUNDLE, rulesFragment, lists: { BODY, DAY, HOME, FREE } };
if (require.main === module) console.log(rulesFragment());
