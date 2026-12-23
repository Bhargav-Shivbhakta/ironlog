// The Settings page (route #settings?p=<page>[&pick=<row>|&help=<group>][&row=<row>]): the phone's pushed pages, the laptop's full page with the
// section list on the left, and an app's laptop Settings tab (tabHTML). Every change saves at once and offers Undo (toast, 7 s); a row you jump to
// flashes once. ctx is the shell's (features/app.js).
import { loadModels, allPages, byId, pageName, indexPages } from './registry.js';
import { expand } from './template.js';
import { loadState } from './state.js';
import { labelOf, optsOf, toReset, visible } from './rows.js';
import { headHTML, groupsHTML, pickerHTML, helpHTML, searchHTML, resultsHTML, sectionsHTML, href } from './render.js';
import { buildIndex, search, grouped } from './search.js';
import { APP_ORDER } from './whole.js';
import { icon as ic } from '../../core/ui/icon.js';
import { escapeHTML as esc } from '../../core/widgets/frame.js';

let last = null;          // the pages and state of the last draw (actions and Search read them)
let query = '';           // the words in Search in Settings, kept through a redraw of the same page
const LAP = 701, BOTH = 1000;
const firstSection = 'notifications';

async function prepare(ctx, params) {
  const models = await loadModels(), pages = allPages(models), id = params.p || 'root', raw = byId(pages, id) || byId(pages, 'root');
  const s = await loadState({ ...ctx, models }, raw.need || []);
  for (const a of [raw.app, 'today']) { const m = models[a]; if (m && m.load) await m.load(s).catch?.(() => {}); }
  return { models, pages, s, page: expand(raw, s) };
}
// the page as HTML (the shell puts it in its content area)
export async function view(params = {}, ctx, w = innerWidth) {
  ctx.style?.('features/settings/settings.css');
  const lap = w >= LAP, p = { ...params }; if (lap && !p.p && w >= BOTH) p.p = firstSection;
  if (last && JSON.stringify(last.params) !== JSON.stringify(p)) query = '';        // another page: Search starts empty
  const d = await prepare(ctx, p); last = { ...d, ctx, params: p };
  const { pages, s, page } = d, row = p.pick && visible(page, s).flatMap((g) => g.rows).find((r) => r.id === p.pick), grp = p.help && page.groups.find((g) => g.id === p.help);
  const sub = row || grp, parent = sub ? { id: page.id, name: pageName(page) } : page.back ? { id: page.back, name: pageName(byId(pages, page.back)) } : null;
  const subTitle = row ? labelOf(row, s) : grp ? grp.title || page.title : '';
  const body = row ? pickerHTML(page, row, s) : grp ? helpHTML(page, grp) : groupsHTML(page, s);
  const head = sub ? headHTML({ id: 'sub', title: subTitle }, parent, { phone: true }) : headHTML(page, page.id === 'root' ? null : parent, { phone: !lap || w < BOTH });
  if (!lap) return `<div class="sv" data-app="${page.app || 'today'}" data-sv-page="${page.id}">${head}${page.id === 'root' && !sub ? searchHTML(query) : ''}<div class="sv-body">${body}</div></div>`;
  const home = byId(pages, 'root'), side = `<aside class="sv-side" aria-label="Settings sections"><div class="lt"><h1>Settings</h1></div>${searchHTML(query)}<nav class="sv-nav" aria-label="Sections">${sectionsHTML(home, s, page.id)}</nav></aside>`;
  if (w < BOTH && page.id === 'root') return `<div class="sv sv--lap sv--one" data-sv-page="root">${side}</div>`;       // tablet upright: the list or the section
  const back = w < BOTH && !sub ? `<a class="btn btn--plain sv-back" href="${href('root')}">${ic('chevron-left', 'icon--s')}Settings</a>` : '';
  return `<div class="sv sv--lap${w < BOTH ? ' sv--one' : ''}" data-sv-page="${page.id}">${w < BOTH ? '' : side}<div class="sv-main" data-app="${page.app || 'today'}">${back}${sub ? `<a class="btn btn--plain sv-back" href="${href(page.id)}">${ic('chevron-left', 'icon--s')}${esc(parent.name)}</a>` : ''}${sub ? `<div class="lt"><h1>${esc(subTitle)}</h1></div>` : headHTML(page, null, { phone: false })}<div class="sv-body">${body}</div></div></div>`;
}
// an app's laptop Settings tab: the same page, drawn into the tab (it shares the rows, the state and the actions)
export async function tabHTML(app, ctx) {
  ctx.style?.('features/settings/settings.css');
  const d = await prepare(ctx, { p: 'app:' + app }); last = { ...d, ctx, params: { p: 'app:' + app } };
  return `<div class="sv sv--tab" data-app="${app}" data-sv-page="${d.page.id}"><p class="sv-all"><a class="btn btn--plain btn--s" href="${href('root')}">All settings</a></p><div class="sv-body">${groupsHTML(d.page, d.s)}</div></div>`;
}

const say = async (message, undo) => (await import('../today/settings-ui.js')).say(message, undo);
const findRow = (pageId, rowId) => { const page = byId(last.pages, pageId) && (pageId === last.page.id ? last.page : expand(byId(last.pages, pageId), last.s)); return page && page.groups.flatMap((g) => g.rows).find((r) => r.id === rowId); };
const words = (r, v) => { const L = r.said || labelOf(r, last.s); return r.kind === 'toggle' ? `${L} ${v ? 'on' : 'off'}` : `${L}: ${(optsOf(r, last.s).find(([k]) => String(k) === String(v)) || [, v])[1]}`; };
async function redraw(ctx, focus) {
  await ctx.render();
  if (focus) { const el = [...document.querySelectorAll('[data-sv]')].find((x) => x.dataset.sv === focus); el?.focus({ preventScroll: true }); }
}
// one change, with Undo
async function change(ctx, el, [, pageId, rowId, v]) {
  const r = findRow(pageId, rowId); if (!r || !r.set) return;
  const value = el.type === 'checkbox' ? el.checked : v, typed = typeof (optsOf(r, last.s)[0] || [])[0] === 'number' ? +value : value;
  let undo = null;
  try { undo = await r.set(last.s, typed); } catch (e) { say(e?.message || 'That did not work. Try again.'); return redraw(ctx); }
  say(words(r, typed), undo ? async () => { await undo(); await ctx.render(); } : null);
  if (last.params.pick) { history.back(); return; }          // a choice made on a picker goes back to its page
  await redraw(ctx, el.dataset.sv);
}
// Reset to recommended: every row of the pages that differs, in one go, with one Undo
async function reset(ctx, pages, message) {
  const all = toReset(pages.map((p) => expand(p, last.s)), last.s), undos = [];
  for (const { row, rec } of all) { try { const u = await row.set(last.s, rec); if (u) undos.push(u); } catch { /* the rest still resets */ } }
  say(all.length ? message : 'Everything is already as recommended', undos.length ? async () => { for (const u of undos.reverse()) await u(); await ctx.render(); } : null);
  await redraw(ctx);
}
const RUN = {
  resetApp: (ctx, page) => reset(ctx, [byId(last.pages, page.id), ...last.pages.filter((p) => p.back === page.id)], 'Back to recommended'),
  resetAll: (ctx) => reset(ctx, last.pages, 'All settings back to recommended'),
  async resetLook(ctx) {
    const P = last.s.prefs, names = ['theme', 'look', 'textSize', 'contrast', 'transparency', 'tint', 'glass', 'wallpaper', 'photo'], was = names.map((n) => P.get(n));
    P.set('theme', 'light'); P.set('look', 'precision'); P.set('textSize', 'normal'); P.set('contrast', 'normal'); P.set('transparency', 'normal'); for (const n of ['tint', 'glass', 'wallpaper', 'photo']) P.set(n, null); P.apply();
    say('Appearance back to recommended', async () => { names.forEach((n, i) => P.set(n, was[i])); P.apply(); await ctx.render(); }); await redraw(ctx);
  },
  async exportData(ctx) { const { createDataRights } = await import('../today/data-rights.js'), r = createDataRights({ ...ctx, identity: ctx.account || ctx.identity }); try { await r.requestExport(); } catch (e) { say(e.message); } },
  async deleteAccount(ctx) {
    const id = ctx.account || ctx.identity;
    try {
      if (last.s.deletePending) { await id.cancelDeletion(); say('Your account stays'); } else { const r = await id.requestDeletion(); say(r?.storeSubscription ? 'Cancel your store plan too' : 'Account set to delete'); }
    } catch (e) { say(/oldHubInUse/.test(String(e?.code || e?.message)) ? 'This sign-in still holds your old Hub. It cannot be deleted until the old Hub is retired.' : 'That did not work. Try again.'); }
    await redraw(ctx);
  },
};
async function run(ctx, [, pageId, rowId]) {
  const r = findRow(pageId, rowId); if (!r) return;
  const ask = typeof r.confirm === 'function' ? r.confirm(last.s) : r.confirm;
  if (ask) { const { confirmDialog } = await import('../../core/ui/dialog.js'); if (!(await confirmDialog({ title: labelOf(r, last.s) + '?', body: ask, confirm: labelOf(r, last.s).replace(/ to recommended$/, ''), danger: r.kind === 'danger' }))) return; }
  if (r.open) return r.open(last.s);
  if (RUN[r.run]) return RUN[r.run](ctx, byId(last.pages, pageId) || last.page, r);
}

// Search: built on first use from every page's rows (the same rows the pages draw)
let index = null;
function searchNow(root, q) {
  const box = root.querySelector('[data-sv-results]'), sv = root.querySelector('.sv'); if (!box || !last) return;
  if (!index) index = buildIndex(indexPages(last.pages.map((p) => expand(p, last.s)), last.s), last.s);
  const g = q.trim() ? grouped(search(index, q), APP_ORDER, innerWidth >= LAP ? 15 : 5) : null;
  sv.classList.toggle('is-searching', !!g); box.innerHTML = g ? resultsHTML(g, q.trim()) : '';
}
let wired = false, shownKey = '';
export function mount(root, ctx) {
  index = null;
  const p = last && last.params, key = p ? [p.p, p.pick, p.help].join('|') : '';
  if (key !== shownKey) { shownKey = key; const c = root.querySelector('.content'); if (c) { c.scrollTop = 0; c.dataset.last = 0; } }      // a new page starts at its top (the shell keeps the place of a redraw)
  if (p && p.row) {           // the row a link or a search result jumped to: in view, flashed once
    const el = root.querySelector(`.sv-main [data-row="${CSS.escape(p.row)}"], .sv-body [data-row="${CSS.escape(p.row)}"]`);
    if (el) { el.scrollIntoView({ block: 'center' }); el.classList.add('sv-flash'); el.querySelector('a,button,input')?.focus({ preventScroll: true }); }
  }
  if (query) { searchNow(root, query); const i = root.querySelector('#sv-q'); if (i && document.activeElement === document.body) { i.focus({ preventScroll: true }); i.setSelectionRange(query.length, query.length); } }
  if (wired) return; wired = true;
  root.addEventListener('click', (e) => {
    const el = e.target.closest('[data-sv]'); if (!el || !root.contains(el) || el.type === 'checkbox') return;
    const a = el.dataset.sv.split('|');
    if (a[0] === 'set') change(ctx, el, a); else if (a[0] === 'open' || a[0] === 'run') run(ctx, a);
  });
  root.addEventListener('change', (e) => { const el = e.target.closest('input[type=checkbox][data-sv]'); if (el) change(ctx, el, el.dataset.sv.split('|')); });
  root.addEventListener('input', (e) => { if (e.target.id === 'sv-q') { query = e.target.value; searchNow(root, query); } });
  root.addEventListener('keydown', (e) => {
    if (e.target.id !== 'sv-q') return;
    if (e.key === 'Enter') { const top = root.querySelector('[data-sv-top]'); if (top) { e.preventDefault(); location.hash = top.getAttribute('href'); } }
    else if (e.key === 'Escape' && e.target.value) { e.preventDefault(); e.stopPropagation(); e.target.value = query = ''; searchNow(root, ''); }
  });
}
