// Every Settings page in one list: the whole app's (whole.js) and one per app, each made by the template from the app's own rows
// (features/<app>/settings.js; Today's are in features/today/settings-today.js). The page, the laptop tab, the "…" first row and Search all
// come here, so the three ways into an app's settings open the same page.
import { WHOLE, APP_ORDER, NAMES } from './whole.js';
import { appPage, rulesPage } from './template.js';

export const LOAD = {
  today: () => import('../today/settings-today.js'), training: () => import('../training/settings.js'), diet: () => import('../diet/settings.js'),
  water: () => import('../water/settings.js'), skin: () => import('../skin/settings.js'), pledge: () => import('../pledge/settings.js'),
  grocery: () => import('../grocery/settings.js'), budget: () => import('../budget/settings.js'), chores: () => import('../chores/settings.js'),
  notes: () => import('../notes/settings.js'), todo: () => import('../todo/settings.js'), schedule: () => import('../schedule/settings.js'),
  calendar: () => import('../calendar/settings.js'), clock: () => import('../clock/settings.js'),
};
let models = null;
export async function loadModels() {
  if (!models) models = Object.fromEntries(await Promise.all(APP_ORDER.map(async (a) => [a, (await LOAD[a]()).SETTINGS])));
  return models;
}
// the one route of an app's settings page: what the "…" first row, the laptop Settings tab, Ctrl , and Settings › Apps all open
export const appRoute = (app) => ({ name: 'settings', params: { p: 'app:' + app } });
export const pageOf = (app) => 'app:' + app;
// the "…" menu's first row of every app (wired app by app): [icon, label, href]; the laptop tab draws page.js tabHTML(app)
export const menuItem = (app) => ['settings', `${NAMES[app]} settings`, '#settings?p=' + encodeURIComponent('app:' + app)];

export function allPages(ms) {
  const out = [...WHOLE];
  for (const a of APP_ORDER) { const m = ms[a]; if (!m) continue; out.push(appPage(m)); if (a !== 'today') out.push(rulesPage(a, m)); for (const p of m.pages || []) out.push({ app: a, back: 'app:' + a, ...p }); }
  return out;
}
export const byId = (pages, id) => pages.find((p) => p.id === id) || null;
// the words of a page's place, for Search results and the Back button ("Budget" for Budget settings, "Settings" for the home)
export const pageName = (p) => (!p ? 'Settings' : p.id.startsWith('app:') ? NAMES[p.app] : p.title);
export function crumbs(pages, id) {
  const out = []; let p = byId(pages, id), n = 0;
  while (p && p.id !== 'root' && n++ < 8) { out.unshift(pageName(p)); p = byId(pages, p.back); }
  return out;
}
// [{page, path, app, label}] for search.buildIndex: app pages are found as "<App> settings"
export function indexPages(pages, s) {
  return pages.filter((p) => !p.app || p.app === 'today' && !p.id.startsWith('app:') || s.owned(p.app)).map((p) => ({
    page: p, path: crumbs(pages, p.id), app: p.id.startsWith('app:') || p.id.startsWith('auto:') || (p.app && p.app !== 'today') ? p.app : null,
    label: p.id === 'root' ? null : p.title,
  }));
}
