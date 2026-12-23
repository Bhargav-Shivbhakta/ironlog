// The one list of what each app PROVIDES to the others (name -> number of arguments) and what each consumer NEEDS from whom.
// Both sides are tested against it: a provider must have every method (adapters.contract.test.js), and every consumer wiring may only call names listed here
// (needs.contract.test.js records the calls a consumer really makes). Change a signature here first, then the adapter and the consumer.
export const PROVIDES = {
  schedule: { blocks: 1, blocksRange: 2, tick: 1, untick: 1, setBlock: 4, freeSlots: 2, moveBlock: 2, show: 1, unshow: 1, wakeSleep: 1, openLinked: 2, addBlock: 1, removeBlock: 1 },
  training: { isTrainingDay: 1, isHeavyDay: 1, workouts: 1, minutes: 1, todayPlanName: 1, day: 1 },
  diet: { state: 0, people: 0, logMine: 3, logPartner: 0, askPartner: 0, undoMine: 0, saveCookedWeight: 2, mealCreate: 1, mealPeople: 0, addRecipe: 3, removeRecipe: 3, totals: 1, energy: 1, targetsFor: 2, planNeeds: 2, plan: 1, planToList: 1, forBlock: 2, tick: 2 },
  water: { total: 1, goal: 1, add: 2, status: 1 },
  grocery: { dietInventory: 0, listed: 0, addLines: 1, removeLines: 1, fromPlan: 1, addPlan: 1, pantry: 0, pantryNames: 1, products: 0, tagAllergens: 2, taggedProducts: 0, plannedCost: 0, trip: 0, lowStock: 0, addLow: 0, finishTrip: 0, line: 1, add: 1, remove: 1, stockIn: 1 },
  budget: { upNext: 1, bill: 1, pay: 1, unpay: 1, overdue: 0, billsDue: 1, addExpense: 1, removeExpense: 2, foodAllowance: 1, monthLeft: 0, setFoodLimit: 1 },
  chores: { add: 1, remove: 1, list: 0, due: 1, forBlock: 2, tick: 2, linkToBlock: 2, isDone: 2, agenda: 2, sourceItems: 1, upNext: 1, lowSupplies: 0 },
  calendar: { occasion: 1, upcoming: 1, range: 2 },
  skin: { dueToday: 1, nextStep: 1, lowProducts: 0 },
  pledge: { list: 0, dueToday: 1, tick: 2, focus: 2 },
  reminders: { schedule: 1, cancel: 1 },
  todo: { focusMinutes: 2, list: 0, add: 1, remove: 1, find: 2, tick: 2, get: 1, edit: 2, timed: 1, forBlock: 2, unplaced: 0, fit: 0, openToday: 0 },
};
// consumer -> [provider.method]: every cross-app call a consumer makes (its README "Needs" section, as wired in needs.js)
export const NEEDS = {
  training: ['diet.totals', 'diet.targetsFor', 'water.add'],
  diet: ['water.add', 'grocery.dietInventory', 'grocery.listed', 'grocery.addLines', 'grocery.removeLines', 'grocery.taggedProducts', 'training.isTrainingDay', 'budget.foodAllowance', 'todo.add', 'todo.remove', 'schedule.tick', 'schedule.untick', 'schedule.blocks'],
  grocery: ['diet.state', 'diet.logMine', 'diet.logPartner', 'diet.askPartner', 'diet.undoMine', 'diet.saveCookedWeight', 'diet.mealCreate', 'diet.mealPeople', 'diet.addRecipe', 'diet.removeRecipe', 'diet.people', 'budget.addExpense', 'budget.removeExpense', 'budget.monthLeft', 'todo.add', 'todo.remove', 'schedule.show', 'schedule.unshow'],
  budget: ['todo.add'],
  calendar: ['todo.list', 'chores.list', 'schedule.blocks', 'schedule.blocksRange', 'budget.billsDue', 'todo.add'],
  chores: ['grocery.addLines', 'grocery.removeLines', 'grocery.listed', 'schedule.freeSlots', 'training.isHeavyDay'],
  todo: ['calendar.occasion', 'calendar.upcoming', 'chores.upNext', 'chores.tick', 'budget.upNext', 'budget.pay', 'budget.bill', 'budget.overdue', 'schedule.blocks', 'schedule.freeSlots', 'schedule.moveBlock', 'grocery.trip', 'grocery.pantryNames'],
  schedule: ['schedule.blocks', 'todo.add', 'chores.add', 'chores.remove', 'chores.sourceItems', 'todo.timed', 'todo.forBlock', 'todo.tick', 'todo.unplaced', 'todo.fit', 'todo.get', 'todo.edit', 'todo.remove', 'chores.forBlock', 'chores.tick', 'diet.forBlock', 'diet.tick', 'chores.agenda'],
  water: [],
  skin: ['schedule.addBlock', 'schedule.removeBlock', 'reminders.schedule', 'reminders.cancel', 'grocery.line', 'grocery.add', 'grocery.remove', 'training.day'],
  pledge: ['schedule.blocks', 'schedule.freeSlots', 'schedule.addBlock', 'schedule.removeBlock', 'water.goal', 'diet.targetsFor', 'training.day', 'todo.add', 'todo.remove'],
  clock: ['pledge.focus', 'todo.focusMinutes', 'schedule.blocks'],
  notes: ['todo.add', 'schedule.addBlock', 'schedule.removeBlock', 'grocery.stockIn'],
};
export function missing(app, adapter) { return Object.keys(PROVIDES[app]).filter((m) => typeof adapter[m] !== 'function'); }
export function extra(app, adapter) { return Object.keys(adapter).filter((m) => typeof adapter[m] === 'function' && !(m in PROVIDES[app]) && m[0] !== '_'); }
export const listed = (call) => { const [a, m] = call.split('.'); return !!(PROVIDES[a] && m in PROVIDES[a]); };
