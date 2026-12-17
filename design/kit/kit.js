// Wires the kit page: look and text size, navigation colour, sheets, dialog, toast, widget grid.
import { watchSize } from '../../core/ui/size.js';
import { gridColumns } from '../../core/ui/size.js';
import { icon } from '../../core/ui/icon.js';
import { openSheet } from '../../core/ui/sheet.js';
import { confirmDialog } from '../../core/ui/dialog.js';
import { toast } from '../../core/ui/toast.js';
import { frameHTML } from '../../core/widgets/frame.js';
import { mountGrid } from '../../core/widgets/grid.js';
import { SIZES } from '../../core/widgets/layout.js';
import { demoRegistry, DEMO_LAYOUT } from './kit-widgets.js';

const root = document.documentElement, $ = (s, r = document) => r.querySelector(s);
watchSize();

// app colours
const APPS = ['today', 'training', 'diet', 'todo', 'schedule', 'grocery', 'budget', 'skin', 'chores', 'pledge', 'calendar', 'clock'];
$('#apps-sw').innerHTML = APPS.map(a => `<span class="swatch" data-app="${a}"><i></i>${a[0].toUpperCase() + a.slice(1)}</span>`).join('');

// widget grid
const registry = demoRegistry();
let layout = DEMO_LAYOUT.map(x => ({ ...x })), edit = false, grid;
const mount = () => { grid && grid.destroy(); grid = mountGrid($('#wg-host'), { layout, registry, edit, owned: app => app !== 'pledge', observe: new URLSearchParams(location.search).has('lazy') }); };
mount();
new ResizeObserver(() => { $('#wg-info').textContent = `This grid has ${gridColumns($('#wg-host').clientWidth)} columns.`; }).observe($('#wg-host'));
$('#wg-states').innerHTML = '<div class="wgrid">' + [['loading', 'Loading'], ['empty', 'Empty'], ['error', 'Error'], ['locked', 'Not owned']].map(([st, t]) =>
  frameHTML({ id: 'st-' + st, type: 'diet', app: 'diet', title: t === 'Not owned' ? 'Pledge' : 'Diet', icon: 'utensils', size: 'M', state: st, empty: { text: 'No meals yet', action: 'Add a meal', act: 'noop' } })).join('') + '</div>';

// sheets
const sampleBody = `<p class="kit-note">A sheet holds details and short tasks. Fields, chips and buttons stay solid.</p>
  <div class="chips" role="group" aria-label="Meal"><button type="button" class="chip" aria-pressed="true">Breakfast</button><button type="button" class="chip" aria-pressed="false">Lunch</button><button type="button" class="chip" aria-pressed="false">Dinner</button></div>
  <ul class="list"><li><div class="row"><span class="row-lead">${icon('utensils')}</span><span class="row-text"><span class="row-title">Oats</span><span class="row-sub">150 g</span></span><span class="row-trail">210 kcal</span></div></li>
  <li><div class="row"><span class="row-lead">${icon('apple')}</span><span class="row-text"><span class="row-title">Banana</span><span class="row-sub">1 medium</span></span><span class="row-trail">105 kcal</span></div></li></ul>
  <ul class="list"><li><div class="row"><span class="row-text"><span class="row-title">More detail</span><span class="row-sub">Scrolls inside the sheet; the buttons below stay in view.</span></span></div></li></ul>`;
const foot = (primary = 'Save') => `<button type="button" class="btn btn--neutral" data-act="sheet.close">Cancel</button><button type="button" class="btn btn--primary" data-act="tog|save">${icon('check')}${primary}</button>`;
const sheets = {
  sample: () => openSheet({ title: 'Breakfast', body: sampleBody, footer: foot() }),
  form: () => { const s = openSheet({ title: 'New task', body: '<div class="field"><label class="field-label" for="nt">Task</label><div class="input-wrap"><input class="input" id="nt" placeholder="Call Sam on Friday" autocomplete="off"></div><span class="field-help">Type something, then try Close: you are asked before it is lost.</span></div>', footer: foot('Add task'), initialFocus: '#nt', dirty: () => !!$('#nt', s.el).value.trim() }); return s; },
};

const toastUndo = (message, undone = 'Undone') => toast({ message, action: { label: 'Undo', run: () => toast({ message: undone }) } });
const acts = {
  noop: () => {},
  sheet: v => sheets[v]?.(),
  'sheet.close': () => {},
  dialog: async () => { if (await confirmDialog({ title: 'Delete this recipe?', body: 'It is removed from your plans too. You can undo for 7 seconds.', confirm: 'Delete', danger: true })) toastUndo('Recipe deleted', 'Recipe restored'); },
  tog: v => (v === 'row-done' ? toastUndo('Marked done') : v === 'toast' ? toastUndo('Moved to Done') : toastUndo(v === 'save' ? 'Saved' : 'Added')),
  done: () => toast({ message: 'Saved' }),
  remove: () => toast({ message: 'Couldn’t save. Check your connection and try again.', kind: 'error', action: { label: 'Retry', run: () => {} } }),
  stp: v => { const o = $('#stp output'), n = Math.min(12, Math.max(1, +o.textContent + +v)); o.textContent = n; $('#stp [data-act="stp|-1"]').disabled = n === 1; $('#stp [data-act="stp|1"]').disabled = n === 12; },
  nav: (v, el) => { if (v === 'more') return; document.querySelectorAll('[data-act^="nav|"]').forEach(a => a.removeAttribute('aria-current')); document.querySelectorAll(`[data-act="nav|${v}"]`).forEach(a => a.setAttribute('aria-current', 'page')); $('#shell').dataset.app = v; },
  wedit: (v, el) => { edit = !edit; el.setAttribute('aria-pressed', edit); mount(); },
  'w.size': id => { const w = layout.find(x => x.id === id), k = Object.keys(SIZES); w.size = k[(k.indexOf(w.size) + 1) % k.length]; grid.setSize(id, w.size); toastUndo(`${w.type} is now ${w.size}`); },
  'w.move': id => { const i = layout.findIndex(x => x.id === id); layout.splice((i + 1) % layout.length, 0, layout.splice(i, 1)[0]); grid.setLayout(layout); toastUndo('Widget moved'); },
};
document.addEventListener('click', e => {
  const a = e.target.closest('[data-act]'); if (!a || a.matches('[data-act^="open|"],[data-act="retry"],[data-act^="get|"]')) { if (a && a.matches('[data-act^="open|"]')) e.preventDefault(); if (a && a.matches('[data-act^="get|"]')) toast({ message: 'Opens the app’s page' }); return; }
  const [k, v] = a.dataset.act.split('|');
  if (a.tagName === 'A') e.preventDefault();
  if (acts[k]) acts[k](v, a);
});
// groups that behave as one choice
document.addEventListener('click', e => {
  const r = e.target.closest('.seg [role=radio]'); if (r) { r.parentElement.querySelectorAll('[role=radio]').forEach(x => x.setAttribute('aria-checked', x === r)); if (r.closest('#c-look')) root.dataset.look = r.dataset.v; }
  const t = e.target.closest('.tabs [role=tab]'); if (t) t.parentElement.querySelectorAll('[role=tab]').forEach(x => x.setAttribute('aria-selected', x === t));
  const c = e.target.closest('.chip[aria-pressed]'); if (c && !c.dataset.act) c.setAttribute('aria-pressed', c.getAttribute('aria-pressed') !== 'true');
  const x = e.target.closest('.chip--input .icon-btn'); if (x) x.parentElement.remove();
});
$('#c-large').addEventListener('change', e => { e.target.checked ? root.setAttribute('data-text-size', 'large') : root.removeAttribute('data-text-size'); });
const q = new URLSearchParams(location.search); if (q.get('look')) root.dataset.look = q.get('look');
