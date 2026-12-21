// Menus (row, views, filter, more, bulk move, Up next later/more), taken from design/widgets/todo.html and upnext.html. HTML only; widget.js places them.
import { ic, esc } from './html.js';
import { VIEWN } from './model.js';
import { APPS, ICONS } from '../../engines/todo/upnext.js';
import { toMin, fromMin, timeShort } from '../../engines/todo/dates.js';

const mi = (act, label, icon, o = {}) => `<button type="button" role="menuitem${o.check != null ? 'radio' : ''}"${o.check != null ? ` aria-checked="${!!o.check}"` : ''} class="${o.danger ? 'danger' : ''}" data-act="${act}">${icon ? ic(icon) : ''}<span>${label}${o.small ? ` <small>${esc(o.small)}</small>` : ''}</span>${o.check != null ? ic('check', 'ck') : ''}</button>`;
const mh = (t) => `<p class="mh">${esc(t)}</p>`;
export function menuHTML(V, m) {
  const E = V.engine; let h = '';
  if (m.type === 'row') { const t = V.byId(m.arg); if (!t) return '';
    h = mh(t.n) + mi(`td.move|${t.id}|0`, 'Today', 'sun', { small: t.due === 0 ? 'now' : '' }) + mi(`td.move|${t.id}|1`, 'Tomorrow', 'sunrise') + mi(`td.date|${t.id}`, 'Pick a date…', 'calendar-days') + (t.done ? '' : mi(`td.snooze|${t.id}`, 'Snooze 1 hour', 'bell-off')) + '<hr>' + (t.done ? '' : mi(`td.rowmove|${t.id}|up`, 'Move up', 'list-ordered') + mi(`td.rowmove|${t.id}|down`, 'Move down', 'list-ordered')) + mi(`td.menu|rowlist|${t.id}`, 'Move to list…', 'list') + '<hr>'
      + (t.who === 'to' ? mi(`td.give|${t.id}`, `Take back from ${esc(t.whoName)}`, 'users') : t.who === 'from' || !V.partner ? '' : mi(`td.give|${t.id}`, `Give to ${esc(V.partnerName)}`, 'users')) + mi(`td.selectrow|${t.id}`, 'Select…', 'square-check-big') + mi(`td.cant|${t.id}`, 'Can’t do it…', 'circle-slash') + mi(`td.task|${t.id}`, 'Details…', 'pencil') + '<hr>' + mi(`td.del|${t.id}`, 'Delete', 'trash-2', { danger: 1 }); }
  else if (m.type === 'rowlist') { const t = V.byId(m.arg); if (!t) return ''; h = mh('Move to list') + mi(`td.toList|${t.id}|`, 'No list', null, { check: !t.listId }) + E.lists().map((l) => mi(`td.toList|${t.id}|${l.id}`, esc(l.name), null, { check: t.listId === l.id })).join(''); }
  else if (m.type === 'digest') h = mh('Move the overdue tasks') + mi('td.digest|spread', 'Spread over the week', 'calendar-days') + mi('td.digest|pick', 'Pick a day…', 'calendar-days') + '<hr>' + mi('td.digest|skip', 'Not now', 'x');
  else if (m.type === 'views') h = mh('Show') + ['pending', 'all', 'done'].map((v) => mi(`td.view|${m.arg}|${v}`, VIEWN[v], null, { check: (V.ui.view[m.arg] || V.settings.view) === v, small: v === 'pending' ? 'every open task' : v === 'all' ? 'open and done' : '' })).join('');
  else if (m.type === 'filter') { const f = V.ui.filter[m.arg] || {}, counts = Object.fromEntries(E.listCounts().map((l) => [l.id, l.open]));
    h = mh('Show tasks from') + mi(`td.filter|${m.arg}|`, 'Every list', null, { check: !f.list && !f.tag && !f.saved }) + E.lists().map((l) => mi(`td.filter|${m.arg}|list:${l.id}`, esc(l.name), null, { check: f.list === l.id, small: String(counts[l.id] || 0) })).join('')
      + (V.tags.length ? '<hr>' + mh('Tags') + V.tags.map((g) => mi(`td.filter|${m.arg}|tag:${g}`, '@' + esc(g), null, { check: f.tag === g })).join('') : '')
      + '<hr>' + mh('Smart lists') + E.smartLists().map((s) => mi(`td.filter|${m.arg}|saved:${s.id}`, esc(s.name), null, { check: f.saved === s.id, small: String(s.n) })).join('')
      + (E.settings().filters || []).map((s) => mi(`td.filter|${m.arg}|saved:${s.id}`, esc(s.name), null, { check: f.saved === s.id })).join('') + '<hr>' + mi('td.sheet|filters', 'Save or edit lists…', 'copy-plus'); }
  else if (m.type === 'tmore') h = mi(`td.select|${m.arg}`, 'Select tasks…', 'square-check-big') + mi('td.sheet|templates', 'Templates…', 'layers') + mi('td.sheet|search', 'Search tasks', 'search') + mi('td.sheet|capture', 'Paste or say a list…', 'list-plus') + mi('td.sheet|board', 'Board and urgency', 'layout-grid') + mi('td.sheet|insights', 'Insights', 'lightbulb') + mi('td.sheet|share', 'Share a list…', 'users') + mi('td.sheet|bin', 'Recently deleted', 'trash-2') + '<hr>' + mi('td.sheet|exchange', 'Import and export…', 'file-spreadsheet') + mi('td.sheet|settings', 'To-Do settings…', 'settings') + '<hr>' + mi('td.open|todo', 'Open To-Do', 'circle-check-big');
  else if (m.type === 'bulkmove') h = mh(`Move ${(V.ui.tsel || []).length} tasks to`) + mi('td.bulk.move|T|0', 'Today', 'sun') + mi('td.bulk.move|T|1', 'Tomorrow', 'sunrise') + mi('td.bulk.date|T', 'Pick a date…', 'calendar-days') + mi('td.bulk.move|T|null', 'Someday', 'inbox')
    + (E.lists().length ? '<hr>' + mh('To a list') + E.lists().map((l) => mi(`td.bulk.list|${m.arg}|${l.id}`, esc(l.name), 'list')).join('') : '');
  else if (m.type === 'ulater') { const x = V.up && [...V.up.today, ...V.up.tomorrow].find((i) => i.k === m.arg); if (!x) return ''; const now = V.nowMin, base = x.min == null ? now : Math.max(now, x.min), f = (n) => { const v = fromMin(n); return timeShort(v); };
    h = mh(x.title) + '<p class="mh" style="padding-top:0;color:var(--color-ink)">Later</p>' + (base < 1410 ? mi(`un.later|${x.k}|30`, 'In 30 minutes', 'clock', { small: f(base + 30) }) + mi(`un.later|${x.k}|60`, 'In 1 hour', 'clock', { small: f(base + 60) }) : '')
      + (base < 1140 ? mi(`un.later|${x.k}|eve`, 'This evening', 'moon', { small: timeShort('19:00') }) : '') + mi(`un.later|${x.k}|tom`, 'Tomorrow', 'sunrise') + '<hr>' + mi(`un.open|${x.k}`, 'Open in ' + (APPS[x.app] || x.app), ICONS[x.app] || 'circle') + mi(`un.why|${x.k}`, 'Why is this here?', 'info'); }
  else if (m.type === 'umore') h = mi('un.sheet|utom', 'Tomorrow’s first things', 'sunrise') + mi('un.sheet|usrc', 'Choose what shows…', 'settings') + '<hr>' + mi('td.open|schedule', 'Open Schedule', 'calendar-clock');
  return `<div class="tmenu-scrim" data-act="td.menu.close"></div><div class="menu tmenu" role="menu" data-app="${esc(m.app || '')}" style="left:${m.x}px;top:${m.y}px">${h}</div>`;
}
export { toMin };
