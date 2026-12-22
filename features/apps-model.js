// The Apps screen's own choices (HUB-040…043): which category each app sits in, the order, the category names and hidden apps.
// the approved navigation's groups (features/chrome.js GROUPS): the sidebar and the Apps page draw the same ones
import { GROUPS } from './chrome.js';
export const DEFAULT_APPS = { cats: GROUPS.map(([name, apps]) => ({ name, apps: [...apps] })), hidden: [] };
const copy = (c) => ({ cats: c.cats.map((x) => ({ name: x.name, apps: [...x.apps] })), hidden: [...c.hidden] });

// a saved choice made safe: known apps only, each in one place
export function normalize(saved, known) {
  if (!saved || !Array.isArray(saved.cats)) return copy(DEFAULT_APPS);
  const seen = new Set(), keep = (l) => (Array.isArray(l) ? l : []).filter((a) => known.includes(a) && !seen.has(a) && seen.add(a));
  return { cats: saved.cats.filter((c) => c && c.name).map((c) => ({ name: String(c.name).slice(0, 24), apps: keep(c.apps) })), hidden: (saved.hidden || []).filter((a) => known.includes(a)) };
}
export const unsorted = (cfg, known) => known.filter((a) => !cfg.cats.some((c) => c.apps.includes(a)));
export const catOf = (cfg, app) => cfg.cats.findIndex((c) => c.apps.includes(app));
export function place(cfg, app, index) {
  const next = copy(cfg); for (const c of next.cats) c.apps = c.apps.filter((a) => a !== app);
  if (next.cats[index]) next.cats[index].apps.push(app);
  return next;
}
export function shift(cfg, app, by) {
  const next = copy(cfg), c = next.cats[catOf(next, app)]; if (!c) return next;
  const i = c.apps.indexOf(app), j = Math.max(0, Math.min(c.apps.length - 1, i + by)); c.apps.splice(j, 0, c.apps.splice(i, 1)[0]); return next;
}
export function shiftCat(cfg, i, by) { const next = copy(cfg), j = i + by; if (next.cats[i] && next.cats[j]) next.cats.splice(j, 0, next.cats.splice(i, 1)[0]); return next; }
export function setHidden(cfg, app, on) { const next = copy(cfg); next.hidden = next.hidden.filter((a) => a !== app); if (on) next.hidden.push(app); return next; }
export function rename(cfg, i, name) { const next = copy(cfg), n = String(name).trim().slice(0, 24); if (next.cats[i] && n) next.cats[i].name = n; return next; }
export function addCat(cfg, name) { const next = copy(cfg), n = String(name).trim().slice(0, 24); if (n) next.cats.push({ name: n, apps: [] }); return next; }
export function removeCat(cfg, i) { const next = copy(cfg); next.cats.splice(i, 1); return next; }
