// One adapter per app, each loaded on first use (import()), so the shell does not carry every app's engine just to be able to ask for an adapter.
const MAKE = {
  schedule: async () => (await import('./schedule.js')).createScheduleAdapter, training: async () => (await import('./training.js')).createTrainingAdapter, diet: async () => (await import('./diet.js')).createDietAdapter,
  water: async () => (await import('./water.js')).createWaterAdapter, grocery: async () => (await import('./grocery.js')).createGroceryAdapter, budget: async () => (await import('./budget.js')).createBudgetAdapter,
  chores: async () => (await import('./chores.js')).createChoresAdapter, todo: async () => (await import('./todo.js')).createTodoAdapter, calendar: async () => (await import('./calendar.js')).createCalendarAdapter,
  skin: async () => (await import('./skin.js')).createSkinAdapter, pledge: async () => (await import('./pledge.js')).createPledgeAdapter, reminders: async () => (await import('./reminders.js')).createRemindersAdapter,
};
export const APPS = Object.keys(MAKE);
export async function adaptersFor(app, h) { if (!MAKE[app]) throw new Error('No adapter for ' + app); return (await MAKE[app]())(h); }
