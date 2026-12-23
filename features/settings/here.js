// Ctrl , and the profile menu's Settings…: the open app's settings page, else the whole app's (SPEC §3: "settings for where I am")
// Today too (lead 2026-12-23): on the Today door the laptop's Settings… and Ctrl , open Today's own page (Banner, Weather, Layout), as in every
// other app. The phone's Profile › Settings on Today keeps opening the Settings home ({ phone: true }; SPEC: Settings is 2 taps away on the phone).
export const SETTINGS_APPS = ['today', 'training', 'diet', 'water', 'skin', 'pledge', 'grocery', 'budget', 'chores', 'notes', 'todo', 'schedule', 'calendar', 'clock'];
export function settingsHere(router, { phone = false } = {}) { const cur = router.current(), app = cur && cur.name.split('-')[0]; return SETTINGS_APPS.includes(app) && !(phone && app === 'today') ? { p: 'app:' + app } : cur && cur.name === 'settings' ? cur.params : {}; }
