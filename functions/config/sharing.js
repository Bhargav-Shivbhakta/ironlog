'use strict';
// Sharing configuration: what each app's circle can share and what each role gets (docs/product/sharing-model.md sections 3, 4, 7).
// The kind lists must equal the ones in firestore.rules (test/sharing.test.js compares them with the rules file).
const SHAREABLE = ['workouts', 'cardio', 'checkins', 'water', 'diary', 'goals', 'recipes', 'meals', 'trainingPlan', 'body', 'waterPlan', 'skinPlan',
  'skinDone', 'skinProducts', 'skinCheckins', 'skinTracking', 'skinReviews', 'routines', 'blockDone', 'scheduleCategories', 'events',
  'focusSessions', 'alarms', 'tasks', 'taskLists', 'notes', 'lists', 'listItems', 'pledgeShares', 'transactions', 'budgetCategories', 'bills', 'recurring', 'debts',
  'accounts', 'investments', 'incomeSources', 'taxReturns', 'dailyScores'];
const CIRCLE_KINDS = ['tasks', 'taskLists', 'lists', 'listItems', 'notes', 'events', 'chores', 'choreLog', 'products', 'pantry', 'shopWeeks', 'shopLines', 'comments'];
const PLAN_KINDS = ['trainingPlan', 'routines', 'events'];          // what a coach may change (rules: planKind)

// Shape A: your data stays yours (grants). Shape B: a shared space the circle owns (members + records).
const APPS = {
  training: { shape: 'A', label: 'Training' }, diet: { shape: 'A', label: 'Diet' }, schedule: { shape: 'A', label: 'Schedule' }, pledge: { shape: 'A', label: 'Pledge' }, clock: { shape: 'A', label: 'Clock' },
  todo: { shape: 'B', label: 'To-Do' }, notes: { shape: 'B', label: 'Notes' }, calendar: { shape: 'B', label: 'Calendar' }, chores: { shape: 'B', label: 'Chores' }, grocery: { shape: 'B', label: 'Grocery' },
};   // skin and budget: no circles at launch (very private / household only)
// role -> { kind: 'view'|'edit' }  (Shape A only; weight, check-ins, photos, money are never in a template: the owner adds them by name)
const TEMPLATES = {
  training: { viewer: { workouts: 'view', cardio: 'view' }, coach: { workouts: 'view', cardio: 'view', trainingPlan: 'edit' }, editor: { workouts: 'edit', cardio: 'edit' } },
  // goals (targets, goal weight) is never in a template (review H2): the owner names it (OPT_IN) to let a coach see targets and propose through the inbox (rules: isCoachFor).
  diet: { viewer: { dailyScores: 'view' }, coach: { dailyScores: 'view' } },
  schedule: { viewer: { busySlots: 'view' }, coach: { busySlots: 'view', events: 'edit', routines: 'edit' } },
  pledge: { viewer: { pledgeShares: 'view' }, coach: { pledgeShares: 'view' } },
  clock: { viewer: { focusSessions: 'view' } },
};
const OPT_IN = ['checkins', 'body', 'water', 'waterPlan', 'goals', 'diary', 'transactions'];    // sensitive kinds a role can only get when the owner names them
const ROLES_B = ['editor', 'viewer', 'coach'];
const LIMITS = { members: 5, perApp: 5, total: 10, household: 2, people: 10, inviteHours: { household: 24, circle: 72 }, closeDays: 14, offerDays: 14 };
module.exports = { SHAREABLE, CIRCLE_KINDS, PLAN_KINDS, APPS, TEMPLATES, OPT_IN, ROLES_B, LIMITS };
