// The one entry point the shell uses: registers the Training widget (S/M/L, Wide, Tall) and its sheets in the widget registry.
// deps: {model, registry, who, look?, engine, today}. Returns {refresh, show, acts, dispose, route, addHost, pages, model, engine, deps}.
// In a browser it also sets window.__training = {widget, model, engine} (test hook), and ?long=1 swaps in the long-content plan.
import { installTraining } from './widget.js';
import { installPages } from './pages.js';
export async function registerTraining(deps) {
  if (typeof location !== 'undefined' && /[?&]long=1/.test(location.search) && deps.model.makeLong) await deps.model.makeLong();
  const widget = installTraining(deps);
  if (typeof window !== 'undefined') window.__training = { widget, model: deps.model, engine: deps.engine };
  const pages = installPages(deps, widget);     // Progress, History, Backup and Help (their views load on first open)
  return { ...widget, route: pages.route, pages, model: deps.model, engine: deps.engine, deps };      // model, engine, pages: for the laptop page (laptop.js mountLaptop)
}
