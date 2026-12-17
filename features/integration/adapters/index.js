import { createScheduleAdapter } from './schedule.js';
import { createTrainingAdapter } from './training.js';
import { createDietAdapter } from './diet.js';
import { createWaterAdapter } from './water.js';
import { createGroceryAdapter } from './grocery.js';
import { createBudgetAdapter } from './budget.js';
import { createChoresAdapter } from './chores.js';
import { createTodoAdapter } from './todo.js';
import { createCalendarAdapter } from './calendar.js';
const MAKE = { schedule: createScheduleAdapter, training: createTrainingAdapter, diet: createDietAdapter, water: createWaterAdapter, grocery: createGroceryAdapter, budget: createBudgetAdapter, chores: createChoresAdapter, todo: createTodoAdapter, calendar: createCalendarAdapter };
export const APPS = Object.keys(MAKE);
export function adaptersFor(app, h) { if (!MAKE[app]) throw new Error('No adapter for ' + app); return MAKE[app](h); }
