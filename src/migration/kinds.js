'use strict';
// The shareable kinds (one share doc per kind per person at 'view' after the migration, DATA-MODEL 4.1 step 5).
// Kept in step with firestore.rules by test/migration/dryrun.test.js, which parses the rules file.
const SHAREABLE = ['workouts', 'cardio', 'checkins', 'water', 'diary', 'goals', 'recipes', 'meals',
  'trainingPlan', 'body', 'waterPlan', 'skinPlan', 'skinDone', 'skinProducts', 'skinCheckins', 'skinTracking',
  'skinReviews', 'routines', 'blockDone', 'scheduleCategories', 'events', 'focusSessions', 'alarms', 'tasks',
  'taskLists', 'notes', 'lists', 'listItems', 'pledgeShares', 'transactions', 'budgetCategories', 'bills', 'recurring', 'debts',
  'accounts', 'investments', 'incomeSources', 'taxReturns', 'dailyScores'];
module.exports = { SHAREABLE };
