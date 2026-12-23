// Ctrl , and the profile menu's Settings…: the open app's settings page, else the whole app's (SPEC §3: "settings for where I am")
export const SETTINGS_APPS = ['training', 'diet', 'water', 'skin', 'pledge', 'grocery', 'budget', 'chores', 'notes', 'todo', 'schedule', 'calendar', 'clock'];
export function settingsHere(router) { const cur = router.current(), app = cur && cur.name.split('-')[0]; return SETTINGS_APPS.includes(app) ? { p: 'app:' + app } : cur && cur.name === 'settings' ? cur.params : {}; }
