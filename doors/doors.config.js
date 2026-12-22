// One entry per door (06 §6.4): its page folder, name, accent app, theme and landing route. Manifests (name, icon, scope) come later.
// `theme: 'dark'` is Training's (U-4); the kit has no dark theme to apply yet, so the door page loads light until it does.
export const DOORS = {
  today: { id: 'today', name: 'Today', app: 'today', theme: 'light', landing: 'today', path: '' },
  training: { id: 'training', name: 'Training', app: 'training', theme: 'dark', landing: 'training', path: 'training/' },
  diet: { id: 'diet', name: 'Diet', app: 'diet', theme: 'light', landing: 'diet', path: 'diet/' },
  todo: { id: 'todo', name: 'To-Do', app: 'todo', theme: 'light', landing: 'todo', path: 'todo/' },
  schedule: { id: 'schedule', name: 'Schedule', app: 'schedule', theme: 'light', landing: 'schedule', path: 'schedule/' },
  grocery: { id: 'grocery', name: 'Grocery', app: 'grocery', theme: 'light', landing: 'grocery', path: 'grocery/' },
  budget: { id: 'budget', name: 'Budget', app: 'budget', theme: 'light', landing: 'budget', path: 'budget/' },
  skin: { id: 'skin', name: 'Skin', app: 'skin', theme: 'light', landing: 'skin', path: 'skin/' },
  chores: { id: 'chores', name: 'Chores', app: 'chores', theme: 'light', landing: 'chores', path: 'chores/' },
  pledge: { id: 'pledge', name: 'Pledge', app: 'pledge', theme: 'light', landing: 'pledge', path: 'pledge/' },
  // Water and Clock are released on their own: each has its own door, so releasing them never releases Today or Calendar
  water: { id: 'water', name: 'Water', app: 'water', theme: 'light', landing: 'water', path: 'water/' },
  clock: { id: 'clock', name: 'Clock', app: 'clock', theme: 'light', landing: 'clock', path: 'clock/' },
};
// Where an app's own door page is, relative to this site's `app/` folder (calendar is a route of the Today door)
export const doorPath = (app) => (DOORS[app] && app !== 'today' ? DOORS[app].path : null);

// Purchases (entitlements arrive in B7): in development and in the built pages every released app is open (Budget and Pledge are built now). `?own=none` locks the apps in LOCKED_DEMO so the locked "Get" state can still be looked at.
export const LOCKED_DEMO = ['budget', 'pledge'];
export const devOwned = (app, win = typeof window !== 'undefined' ? window : null) => !(win && /[?&]own=none/.test(win.location.search) && LOCKED_DEMO.includes(app));
