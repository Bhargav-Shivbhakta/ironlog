// The one route table (architecture 6.5): name -> {door, title, needs}. Names, not URLs: `router.go('diet')`.
// `door` is the page that owns the route; a route of another door is "Open <app>" on a phone, in place inside the Today door.
// `needs` lists flags or plan features (empty for now; guards read it).
export const APP_NAMES = ['training', 'diet', 'todo', 'schedule', 'grocery', 'budget', 'skin', 'chores', 'pledge'];
export const ROUTES = {
  today: { door: 'today', title: 'Today', needs: [] },
  apps: { door: 'today', title: 'Apps', needs: [] },
  search: { door: 'today', title: 'Search', needs: [] },
  settings: { door: 'today', title: 'Settings', needs: [] },
  calendar: { door: 'today', title: 'Calendar', needs: [] },          // laptop-only routes of the Hub door (06 §6.4)
  clock: { door: 'today', title: 'Clock', needs: [] },
  training: { door: 'training', title: 'Training', needs: [] },
  diet: { door: 'diet', title: 'Diet', needs: [] },
  todo: { door: 'todo', title: 'To-Do', needs: [] },
  schedule: { door: 'schedule', title: 'Schedule', needs: [] },
  grocery: { door: 'grocery', title: 'Grocery', needs: [] },
  budget: { door: 'budget', title: 'Budget', needs: [] },
  skin: { door: 'skin', title: 'Skin', needs: [] },
  chores: { door: 'chores', title: 'Chores', needs: [] },
  pledge: { door: 'pledge', title: 'Pledge', needs: [] },
};
// Diet's app pages (features/diet/pages.js PAGE_VIEWS): routed pages of the Diet door, same names as Diet's own `routeOf`.
const DIET_PAGES = { library: 'Recipes and more', recipes: 'Recipes', foods: 'Ingredients', slots: 'Meals of the day', history: 'History', progress: 'Progress', goals: 'Daily goals', cook: 'Cook together', programme: 'Programme menu', backup: 'Save or restore' };
for (const [n, title] of Object.entries(DIET_PAGES)) ROUTES['diet-' + n] = { door: 'diet', title, needs: [] };
// Chores' app pages (features/chores/pages.js PAGE_TITLES): routed pages of the Chores door, same names as Chores' own `routeOf`.
const CHORES_PAGES = { hub: 'Chores tools', people: 'People and you', history: 'History and performance', link: 'Link to Schedule', backup: 'Backup and restore', points: 'Points and rewards', season: 'Seasons and projects', weather: 'Weather', helpers: 'Helper links', services: 'Connections' };
for (const [n, title] of Object.entries(CHORES_PAGES)) ROUTES['chores-' + n] = { door: 'chores', title, needs: [] };
