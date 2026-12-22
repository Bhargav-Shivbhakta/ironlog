// Loaded when Search is opened (the shell budget).
import { icon as ic } from '../core/ui/icon.js';
import { escapeHTML as esc } from '../core/widgets/frame.js';
import { APPS } from './chrome.js';
import { KINDS } from './today/catalog.js';
import { searchContent, known, resultRow } from './search.js';

// Search: the mockup's view. App and widget names at once; what is inside the apps (tasks, shopping, recipes, notes, events…) from features/search.js.
export function searchResults({ q, rows, owned = () => true }) {
  const t = q.trim();
  if (!t) return `<p class="list-head">Suggestions</p><ul class="list" role="list">${['milk', 'dentist', 'dal', 'packing'].map((x) => `<li><button type="button" class="row row--sugg" data-act="search.try|${x}">${ic('search', 'icon--s')}<span class="row-text"><span class="row-title">${x}</span></span></button></li>`).join('')}</ul>`;
  const names = [...Object.keys(APPS).filter(owned).map((k) => ({ app: k, title: APPS[k][0], sub: 'App', icon: APPS[k][1] })), ...Object.keys(KINDS).filter((k) => owned(KINDS[k][1])).map((k) => ({ app: KINDS[k][1], title: KINDS[k][0], sub: 'Widget', icon: KINDS[k][2] }))];
  const hits = [...names.filter((x) => x.title.toLowerCase().includes(t.toLowerCase())), ...(rows || [])];
  if (!hits.length) return `<p class="list-head">${rows ? `No results for "${esc(t)}"` : 'Searching…'}</p>`;
  return `<p class="list-head">${hits.length} result${hits.length === 1 ? '' : 's'}</p><ul class="list" role="list">${hits.slice(0, 30).map(resultRow).join('')}</ul>`;
}
// Typing redraws only the results, never the whole screen: a full redraw per key lost keys typed while it ran. The shell's own copy of the words
// (`q` below) only changes when the shell sets it, so what was typed since is kept here and wins until then.
let typed = '', given = '', mine = () => true;
function update() {
  const t = typed.trim(), rows = t ? known(t) : null, out = document.getElementById('search-out'); if (!out) return;
  out.innerHTML = searchResults({ q: typed, rows, owned: mine });
  if (t && !rows) find(t);
}
function find(t) {
  searchContent(t, (r) => { const out = document.getElementById('search-out'), i = document.getElementById('search-q'); if (out && i && i.value.trim() === t) out.innerHTML = searchResults({ q: t, rows: r, owned: mine }); });
}
if (typeof document !== 'undefined') {
  document.addEventListener('input', (e) => { if (e.target.id !== 'search-q') return; e.stopPropagation(); typed = e.target.value; update(); }, true);
  document.addEventListener('click', (e) => { const a = e.target.closest?.('[data-act^="search.try|"]'); if (a) typed = a.dataset.act.slice('search.try|'.length); }, true);
}
export function searchView({ q = '', owned = () => true }) {
  if (q !== given) { given = q; typed = q; }
  mine = owned;
  const t = typed.trim(), rows = t ? known(t) : null;
  if (t && !rows) find(t);
  return `<div class="lt"><h1>Search</h1></div><div class="input-wrap">${ic('search', 'icon--s lead')}<input class="input" id="search-q" aria-label="Search everything" placeholder="Tasks, meals, notes, events, apps" value="${esc(typed)}" autocomplete="off"></div><div class="search-out" id="search-out" aria-live="polite">${searchResults({ q: typed, rows, owned })}</div>`;
}
