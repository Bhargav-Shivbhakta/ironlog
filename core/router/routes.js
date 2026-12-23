// The one route table (architecture 6.5): name -> {door, title, needs}. Names, not URLs: `router.go('diet')`.
// `door` is the page that owns the route; a route of another door is "Open <app>" on a phone, in place inside the Today door.
// `needs` lists flags or plan features (empty for now; guards read it).
export const APP_NAMES = ['training', 'diet', 'todo', 'schedule', 'grocery', 'budget', 'skin', 'chores', 'pledge'];
export const ROUTES = {
  today: { door: 'today', title: 'Today', needs: [] },
  apps: { door: 'today', title: 'Apps', needs: [] },
  search: { door: 'today', title: 'Search', needs: [] },
  insights: { door: 'today', title: 'Insights', needs: [] },
  settings: { door: 'today', title: 'Settings', needs: [] },
  calendar: { door: 'today', title: 'Calendar', needs: [] },          // a laptop-only route of the Hub door (06 §6.4)
  notes: { door: 'today', title: 'Notes', needs: [] },                // a screen of the Today door (the sidebar and Apps open it)
  clock: { door: 'clock', title: 'Clock', needs: [] },
  water: { door: 'water', title: 'Water', needs: [] },
  training: { door: 'training', title: 'Training', needs: [] },
  diet: { door: 'diet', title: 'Diet', needs: [] },
  todo: { door: 'todo', title: 'To-Do', needs: [] },
  schedule: { door: 'schedule', title: 'Schedule', needs: [] },
  grocery: { door: 'grocery', title: 'Grocery', needs: [] },
  budget: { door: 'budget', title: 'Budget', needs: [] },
  skin: { door: 'skin', title: 'Skin', needs: [] },
  chores: { door: 'chores', title: 'Chores', needs: [] },
  pledge: { door: 'pledge', title: 'Pledge', needs: [] },
  notfound: { door: 'today', title: 'Page not found', needs: [] },    // an unknown #name, shown in whichever door it was opened in (router.js; features/not-found.js draws it)
};
// Diet's app pages (features/diet/pages.js PAGE_VIEWS): routed pages of the Diet door, same names as Diet's own `routeOf`.
const DIET_PAGES = { library: 'Recipes and more', recipes: 'Recipes', foods: 'Ingredients', slots: 'Meals of the day', history: 'History', progress: 'Progress', goals: 'Daily goals', cook: 'Cook together', programme: 'Programme menu', backup: 'Save or restore' };
for (const [n, title] of Object.entries(DIET_PAGES)) ROUTES['diet-' + n] = { door: 'diet', title, needs: [] };
// Training's app pages (features/training/pages.js PAGE_TITLES): routed pages of the Training door.
const TRAINING_PAGES = { progress: 'Progress', history: 'History', trash: 'Recently deleted', backup: 'Backup and restore' };
for (const [n, title] of Object.entries(TRAINING_PAGES)) ROUTES['training-' + n] = { door: 'training', title, needs: [] };
// Chores' app pages (features/chores/pages.js PAGE_TITLES): routed pages of the Chores door, same names as Chores' own `routeOf`.
const CHORES_PAGES = { hub: 'Chores tools', daily: 'Today’s plan', allowance: 'Allowance', people: 'People and you', history: 'History and performance', link: 'Link to Schedule', backup: 'Backup and restore', points: 'Points and rewards', season: 'Seasons and projects', weather: 'Weather', helpers: 'Helper links', services: 'Connections' };
for (const [n, title] of Object.entries(CHORES_PAGES)) ROUTES['chores-' + n] = { door: 'chores', title, needs: [] };
// Grocery's app pages (features/grocery/pages.js PAGE_TITLES and, on a laptop, features/grocery/laptop-hook.js LAP_PAGES): routed pages of the Grocery door.
const GROCERY_PAGES = { list: 'Shopping list', shop: 'Shopping', meals: 'Meals', staples: 'Staples', pantry: 'Pantry', cook: 'Cook together', family: 'Family', automations: 'Automations', add: 'Add to the list', send: 'Send to my store', finish: 'Finish trip', prices: 'Price book', history: 'Trips and budget', insights: 'Insights', settings: 'Scan, receipts and helpers', gsettings: 'Grocery settings', products: 'Products', stores: 'Stores and aisles', more: 'More' };
for (const [n, title] of Object.entries(GROCERY_PAGES)) ROUTES['grocery-' + n] = { door: 'grocery', title, needs: [] };
// To-Do's app pages (features/todo/pages.js PAGE_ROUTES): routed pages of the To-Do door.
const TODO_PAGES = { search: 'Search To-Do', board: 'Board and urgency', insights: 'To-Do insights', settings: 'To-Do settings', filters: 'Lists and filters', templates: 'Templates', exchange: 'Import and export', share: 'Share a list', bin: 'Recently deleted', capture: 'Paste or say a list' };
for (const [n, title] of Object.entries(TODO_PAGES)) ROUTES['todo-' + n] = { door: 'todo', title, needs: [] };
