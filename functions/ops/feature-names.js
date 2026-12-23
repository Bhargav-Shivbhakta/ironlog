'use strict';
// The feature names the product counts may use (ops/feature-count.js): one per screen of the app, "open.<route>", from the route table
// core/router/routes.js (functions deploy without core/, so the list is kept here; functions/test/feature-count.test.js fails if they differ).
// A name is a screen, never anything a person typed. Add a route there, add it here.
const FEATURES = Object.freeze([
  'open.today', 'open.apps', 'open.search', 'open.insights', 'open.settings', 'open.calendar', 'open.notes', 'open.clock', 'open.water',
  'open.training', 'open.diet', 'open.todo', 'open.schedule', 'open.grocery', 'open.budget', 'open.skin', 'open.chores', 'open.pledge',
  'open.notfound', 'open.diet-library', 'open.diet-recipes', 'open.diet-foods', 'open.diet-slots', 'open.diet-history', 'open.diet-progress',
  'open.diet-goals', 'open.diet-cook', 'open.diet-programme', 'open.diet-backup', 'open.training-progress', 'open.training-history',
  'open.training-trash', 'open.training-backup', 'open.chores-hub', 'open.chores-daily', 'open.chores-allowance', 'open.chores-people',
  'open.chores-history', 'open.chores-link', 'open.chores-backup', 'open.chores-points', 'open.chores-season', 'open.chores-weather',
  'open.chores-helpers', 'open.chores-services', 'open.grocery-list', 'open.grocery-shop', 'open.grocery-meals', 'open.grocery-staples',
  'open.grocery-pantry', 'open.grocery-cook', 'open.grocery-family', 'open.grocery-automations', 'open.grocery-add', 'open.grocery-send',
  'open.grocery-finish', 'open.grocery-prices', 'open.grocery-history', 'open.grocery-insights', 'open.grocery-settings', 'open.grocery-gsettings', 'open.grocery-products',
  'open.grocery-stores', 'open.grocery-more', 'open.todo-search', 'open.todo-board', 'open.todo-insights', 'open.todo-settings', 'open.todo-filters',
  'open.todo-templates', 'open.todo-exchange', 'open.todo-share', 'open.todo-bin', 'open.todo-capture',
]);
module.exports = { FEATURES };
