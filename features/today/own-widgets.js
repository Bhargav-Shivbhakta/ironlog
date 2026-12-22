// Two of Today's own widgets (widgets.md: Shortcuts and Recent ticks). Loaded only when one is drawn (features/integration/lazy.js).
import { icon as ic } from '../../core/ui/icon.js';
import { escapeHTML as esc } from '../../core/widgets/frame.js';
import { APPS } from '../chrome.js';
import * as P from './prefs-store.js';
import { normalize, unsorted } from '../apps-model.js';

export const OWN = ['quicklinks', 'ticks'];

// the person's own Apps order, hidden apps left out; taps are the shell's own 'open' action
export function shortcutsHTML(size, saved) {
  const known = Object.keys(APPS), c = normalize(saved, known);
  const apps = [...c.cats.flatMap((g) => g.apps), ...unsorted(c, known)].filter((a) => APPS[a] && !c.hidden.includes(a)).slice(0, size === 'S' || size === 'M' ? 4 : 8);
  return `<div class="wrow2">${apps.map((a) => `<a class="appbtn" href="#${a}" data-app="${a}" data-act="open|${a}" aria-label="Open ${esc(APPS[a][0])}"><span class="app-tile">${ic(APPS[a][1])}</span>${size === 'S' ? '' : `<span>${esc(APPS[a][0])}</span>`}</a>`).join('')}</div>`;
}

export function ticksHTML(size, runs) {
  const done = runs.filter((r) => !r.undone && r.status === 'done');
  if (!done.length) return `<p class="widget-sub">Nothing ticked for you yet.</p>`;
  if (size === 'S') return `<p class="widget-big">${done.length}</p><p class="widget-sub">${esc(done[0].text)}</p>`;
  return `<ul class="wc-list" role="list">${done.slice(0, size === 'M' ? 3 : 8).map((r) => `<li class="wc-row"><span class="wc-t">${esc(r.text)}</span></li>`).join('')}</ul>`;
}

export async function body(type, size, getHub) {
  if (type === 'quicklinks') return shortcutsHTML(size, P.getJSON('apps', null));
  const hub = await getHub();
  for (let i = 0; i < 100 && !hub.automations; i++) await new Promise((r) => setTimeout(r, 100));       // attached just after the first screen
  if (!hub.automations) throw new Error('Automations are still starting.');
  await hub.automations.state.load();
  return ticksHTML(size, await hub.automations.recent());
}
