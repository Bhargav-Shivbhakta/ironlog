'use strict';
// Every OLD Home Hub path, relative to users/{uid}/ (DATA-MODEL §1.2, read from the code). Used by the rules replay
// (test/rules/legacy.test.js) and checked against the old code by tools/release/legacy-paths.test.js. Profile names here are made up.
const LEGACY_TOP = ['apps', 'profiles', 'hub-profiles', 'schedule-profiles', 'skin-profiles', 'todo-profiles',
  'clock-profiles', 'budget-profiles', 'todo-shared', 'budget-shared'];
const P = 'Alex', p = 'alex';
const OLD_DOCS = [
  // Hub (index.html, assets/app.js, theme.js, phone-home.js, voice.js, ticklog.js, personal-loader.js, plan-loader.js)
  'apps/hub/data/theme', 'apps/hub/data/theme-accents', 'apps/hub/data/personal', 'apps/hub/data/plan', 'apps/hub/data/linkState',
  `hub-profiles/${P}/data/water`, `hub-profiles/${P}/data/tickLog`, `hub-profiles/${P}/data/overallLog`, `hub-profiles/${P}/data/appearance`,
  `hub-profiles/${P}/data/widgets${P}`, `hub-profiles/${P}/data/photos`, `hub-profiles/${P}/data/reminders`,
  // Diet, Grocery, Chores, Pledge, Checklist, Calendar
  'apps/nourish-diet-v2/data/state', 'apps/nourish-diet-v2/data/aiKey', 'apps/grocery-v4/data/modernState', 'apps/grocery-v4/data/inventory',
  'apps/chores/data/chores', 'apps/chores/data/history', 'apps/chores/data/people', 'apps/pledge-v3/data/state', 'apps/checklist/data/state',
  'apps/calendar/data/reminders', 'apps/calendar/data/reminderCategories',
  // Schedule, Skin, To-Do, Clock, Budget
  `schedule-profiles/${P}/data/dayTemplates`, `schedule-profiles/${P}/data/templateLog`, `schedule-profiles/${P}/data/events`,
  `schedule-profiles/${P}/data/categories`, `schedule-profiles/${P}/data/choreLog`, `schedule-profiles/${P}/data/autoConfig`,
  `skin-profiles/${P}/data/stepLog`, `skin-profiles/${P}/data/programStart`, `skin-profiles/${P}/data/usageLedger`,
  `todo-profiles/${P}/data/tasks`, `todo-profiles/${P}/data/stickyNotes`, `todo-profiles/${P}/data/lists`,
  `clock-profiles/${P}/data/alarms`, `clock-profiles/${P}/data/focusSessions`,
  `budget-profiles/${P}/data/transactions`, `budget-profiles/${P}/data/categories`,
  'budget-shared/transactions', 'budget-shared/categories', 'todo-shared/tasks',
  // Training (gym/index.html): real collections
  `profiles/${p}`, `profiles/${p}/workoutLogs/2027-01-04:regular:mon`, `profiles/${p}/cardioLogs/2027-01-04`, `profiles/${p}/dailyLogs/2027-01-04`,
  `profiles/${p}/meta/workoutOverrides`, `profiles/${p}/meta/warmups`, `profiles/${p}/meta/exerciseRemovals`, `profiles/${p}/meta/dietTargetsOverride`,
  `profiles/${p}/meta/startOverride`, `profiles/${p}/meta/customExercises`, `profiles/${p}/meta/exerciseUnits`, `profiles/${p}/meta/exerciseOrder`,
];
const OLD_COLLECTIONS = [`profiles/${p}/workoutLogs`, `profiles/${p}/cardioLogs`, `profiles/${p}/dailyLogs`, `profiles/${p}/meta`, `profiles/${p}/trash`,
  'apps/hub/data', 'todo-shared', 'budget-shared', 'profiles'];
// The old code files that touch Firestore (scanned by the static test).
const OLD_CODE = ['index.html', 'budget.html', 'gym/index.html', 'apps/app.js', 'assets/app.js', 'assets/phone-home.js', 'assets/voice.js', 'assets/ticklog.js',
  'assets/theme.js', 'assets/fscache.js', 'assets/plan-loader.js', 'assets/personal-loader.js', 'assets/todo-widget.js', 'assets/calendar-widget.js',
  'assets/budget-widget.js', 'assets/grocery-widget.js', 'assets/pledge-widget.js', 'assets/laptop-widgets.js', 'assets/widget-settings-extra.js',
  'assets/notes-core.js', 'assets/todo-core.js', 'assets/calendar-core.js', 'assets/diet-core.js', 'assets/skin-core.js', 'assets/waterpantry.js',
  'apps/todo.html', 'apps/diet.html', 'apps/schedule.html', 'apps/grocery.html', 'apps/chores.html', 'apps/skin.html', 'apps/calendar.html',
  'apps/clock.html', 'apps/budget.html', 'apps/pledge.html', 'apps/checklist.html', 'apps/clock-v2.js', 'apps/todo-v2.js', 'apps/diet-v2.js', 'gym/gym-v2.js'];
// Every query the old code runs (where / orderBy), by collection group and field. '__name__' = FieldPath.documentId().
// Each needs only Firestore's automatic single-field index; firestore.indexes.json must not take that index away (review H1).
// `file` + `count` = how many clauses of that kind the file holds (the static test compares them with the code).
const OLD_QUERIES = [
  { group: 'trash', field: 'deletedAt', order: 'DESCENDING', file: 'gym/index.html', count: 2, what: 'Training History: Recently deleted (load + trim)' },
  { group: 'workoutLogs', field: '__name__', range: true, file: 'assets/app.js', count: 6, what: 'Hub Training widget, insights: logs of a day / 70 days' },
  { group: 'workoutLogs', field: '__name__', range: true, file: 'assets/phone-home.js', count: 2, what: 'phone Training widget: 70 days' },
  { group: 'workoutLogs', field: '__name__', range: true, file: 'apps/pledge.html', count: 1, what: 'Pledge: workouts since the start' },
  { group: 'dailyLogs', field: '__name__', range: true, file: 'apps/pledge.html', count: 1, what: 'Pledge: daily logs since the start' },
  { group: 'cardioLogs', field: '__name__', range: true, file: 'apps/pledge.html', count: 1, what: 'Pledge: cardio since the start' },
  { group: 'dailyLogs', field: '__name__', range: true, file: 'assets/fscache.js', count: 1, what: 'read cache: documents since a date (any old collection)' },
];
module.exports = { LEGACY_TOP, OLD_DOCS, OLD_COLLECTIONS, OLD_CODE, OLD_QUERIES };
