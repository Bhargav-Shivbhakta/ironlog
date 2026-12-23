// The Grocery laptop page (design/grocery-10.html l2-l12): one desktop layout with tabs, drawn beside the Hub sidebar at 701 px and wider.
// It draws from the same model, engine and view functions as the phone sheets; its controls go through the controller (laptop-plugin.js).
import { lap } from './laptop-plugin.js';
import { ic } from './html.js';
import { empty } from './laptop-util.js';
import { prepList, renderList } from './laptop-list.js';
import { prepPantry, renderPantry, tableBody, visibleRows } from './laptop-pantry.js';
import { prepShop, renderShop, renderFinish } from './laptop-shop.js';
import { renderAdd, addTyped, prepMeals, renderMeals, prepStaples, renderStaples, renderFamily, renderSend, renderAutomations, renderFramed } from './laptop-more.js';

export const TABS = [['list', 'List'], ['shop', 'Shopping'], ['meals', 'Meals'], ['staples', 'Staples'], ['pantry', 'Pantry'], ['cook', 'Cook'], ['family', 'Family'], ['automations', 'Automations'], ['gsettings', ic('settings') + '<span class="sr-only">Settings</span>']];     // the gear: Grocery settings (Settings v2)
const TAB_OF = { add: 'list', send: 'list', finish: 'shop', stores: 'list' };
// drawn over the page they belong to, as approved: Add as a side sheet, Send and Finish as dialogs
const OVER = { add: ['list', 'side', 'Add to the list'], send: ['list', 'mid', 'Send to my store'], finish: ['shop', 'mid', 'Finish trip'] };
const FRAMED = ['cook', 'prices', 'history', 'insights', 'settings', 'products', 'stores'];

// page -> {render, prep: what this file reads before drawing (every time), load: the controller's own prep for the views shown (when the page is opened),
// redo: that prep is run again on every redraw too (it only reads data; the others would lose what was ticked or typed)}
const PAGES = {
  list: { prep: prepList, render: renderList }, shop: { prep: prepShop, render: renderShop }, finish: { render: renderFinish }, pantry: { prep: prepPantry, render: renderPantry },
  add: { load: ['add'], redo: true, render: renderAdd }, meals: { load: ['smart'], prep: prepMeals, render: renderMeals }, staples: { load: ['staples'], redo: true, prep: prepStaples, render: renderStaples },
  gsettings: { render: () => '<div data-sv-tab="grocery"></div>' },          // Settings › Grocery, drawn in the tab (features/settings/page.js mountTab)
  family: { load: ['family'], redo: true, render: renderFamily }, automations: { load: ['automations'], redo: true, render: renderAutomations }, send: { render: renderSend },
};
for (const n of FRAMED) PAGES[n] = { load: [n], redo: n === 'prices', render: (ctx) => renderFramed(ctx, n) };

const styles = () => { const rel = 'features/grocery/laptop.css', built = window.__assets && window.__assets[rel];
  const url = built ? new URL(built, new URL('../../', import.meta.url)).href : new URL('./laptop.css', import.meta.url).href;
  let l = document.querySelector(`link[href="${url}"]`);
  if (l && (l.sheet || l.dataset.ready)) return Promise.resolve();
  return new Promise((ok) => { if (!l) { l = document.createElement('link'); l.rel = 'stylesheet'; l.href = url; document.head.append(l); } const done = () => { l.dataset.ready = '1'; ok(); }; l.addEventListener('load', done, { once: true }); l.addEventListener('error', done, { once: true }); setTimeout(ok, 2000); }); };

export function createLaptop(widget, { model: m, cook = null, today, router = null }) {
  const st = { name: null, menu: false };
  let el = null, seq = 0, queued = false, watchers = [], opener = null;
  const load = m.load;
  m.load = async (...a) => { const r = await load(...a); later(); return r; };   // every action ends in a load: the page follows it
  const api = () => lap.api;
  const has = (n) => { try { return !!api().view(n); } catch { return true; } };      // a view that fails before its data is read still exists
  const ctx = () => ({ m, cook, st, today, has, api: api(), X: api().X });

  function later() { if (!el || queued) return; queued = true; setTimeout(() => { queued = false; draw().catch((e) => console.error(e)); }, 30); }
  const keyOf = (x) => x && el.contains(x) && (x.dataset.act ? `[data-act="${CSS.escape(x.dataset.act)}"]` : x.dataset.chg ? `[data-chg="${CSS.escape(x.dataset.chg)}"]` : x.id ? '#' + CSS.escape(x.id) : null);
  async function draw(opening = null) {
    if (!el || !st.name) return; const mine = ++seq, name = st.name, c = ctx(), page = PAGES[name];
    let html;
    try {
      if (opening) for (const n of [...(page.load || []), ...(opening.part ? [opening.part] : [])]) await api().prep(n, opening.arg);
      else if (page.redo) for (const n of page.load || []) await api().prep(n);
      if (page.prep) await page.prep(c);
      const over = OVER[name];
      if (over && PAGES[over[0]].prep) await PAGES[over[0]].prep(c);
      if (mine !== seq || !el) return; html = page.render(c);
      if (over) html = `<div class="lbase" inert>${PAGES[over[0]].render(c)}</div><div class="ldim" data-act="g.lapgo|${over[0]}"></div><div class="lmodal lmodal--${over[1]}" role="dialog" aria-modal="true" aria-label="${over[2]}" tabindex="-1"><button type="button" class="icon-btn lmodal-x" data-act="g.lapgo|${over[0]}" aria-label="Close">${ic('x')}</button>${html}</div>`;
    } catch (e) { console.error(e); html = empty('This page did not open. Go back and try again.'); }
    const body = el.querySelector('.lbody'), active = document.activeElement, key = keyOf(active), dirty = key && active.value !== undefined && active.value !== active.defaultValue ? active.value : null,
      caret = key && active.selectionStart != null ? active.selectionStart : null, y = body.scrollTop, same = body.dataset.page === name;
    body.innerHTML = html; body.dataset.page = name; body.scrollTop = same ? y : 0;
    if (key) { const n = el.querySelector(key); if (n) { if (dirty != null) n.value = dirty; n.focus({ preventScroll: true }); if (caret != null && n.setSelectionRange) try { n.setSelectionRange(caret, caret); } catch { /* this type has no caret */ } } }
    const tab = TAB_OF[name] || name;
    el.querySelectorAll('.ltabs button').forEach((b) => { const on = b.dataset.act === 'g.lapgo|' + tab; if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    el.dataset.page = name; place(); el.querySelector('.lbar').inert = false; drawMenu();
  }
  function drawMenu() {
    const host = el.querySelector('.lmenu');
    el.querySelector('.lbar').inert = st.menu || !!OVER[st.name]; el.querySelector('.lbody').inert = st.menu;
    el.querySelector('.lbar [data-act="g.lapmore"]').setAttribute('aria-expanded', String(st.menu));
    if (!st.menu) { host.innerHTML = ''; return; }
    if (host.firstElementChild) return;
    const rows = api().view('more').b.replace('class="list" role="list"', 'class="list" role="menu" aria-label="More"').replace(/<li>/g, '<li role="none">').replace(/class="row" data-act/g, 'class="row" role="menuitem" data-act').replace('data-act="g.settings"', 'data-act="g.lapgo|gsettings"');          // on the laptop, Grocery settings is the gear tab
    host.innerHTML = `<div class="lscrim" data-act="g.lapmenuclose"></div><div class="lpop" role="dialog" aria-label="More">${rows}</div>`;
    host.querySelector('.row').focus({ preventScroll: true });
  }

  // beside the Hub sidebar (or its rail); without one the page takes the screen and shows Back
  function place() {
    if (!el) return; const nav = document.querySelector('#app-root .hn-side'), r = nav && nav.getBoundingClientRect(), left = r && r.width ? Math.round(r.right) : 0;
    el.style.insetInlineStart = left + 'px'; el.classList.toggle('g-lap--alone', !left);
    const sheetOpen = !!document.documentElement.dataset.sheet; if (el.inert !== sheetOpen) el.inert = sheetOpen;
  }
  function mount() {
    opener = document.activeElement;
    el = document.createElement('section'); el.className = 'g-lap'; el.dataset.app = 'grocery'; el.setAttribute('role', 'region'); el.setAttribute('aria-label', 'Grocery');
    const icon = (act, i, label, extra) => `<button type="button" class="icon-btn" data-act="${act}" aria-label="${label}"${extra || ''}>${ic(i)}</button>`;
    el.innerHTML = `<header class="lbar">${icon('g.lapback', 'chevron-left', 'Back')}<h1 tabindex="-1">Grocery</h1><nav class="seg ltabs" aria-label="Grocery views">${TABS.map(([k, l]) => `<button type="button" data-act="g.lapgo|${k}">${l}</button>`).join('')}</nav>` +
      `<span class="lbar-r">${icon('g.lapgo|add', 'plus', 'Add to the list')}${icon('g.lapgo|send', 'share', 'Send to my store')}${icon('g.lapmore', 'ellipsis', 'More', ' aria-haspopup="menu" aria-expanded="false"')}</span></header><div class="lbody"></div><div class="lmenu"></div>`;
    el.addEventListener('change', (e) => { const r = api().onChange(e); if (e.target.dataset.chg) Promise.resolve(r).then(later); });   // a form field waits for its Save: redrawing would drop what was typed in the others
    el.addEventListener('input', (e) => { const t = e.target;
      if (t.id === 'lp-q') { st.pa.q = t.value; const c = ctx(), rows = el.querySelector('#lp-rows'), n = visibleRows(c).length; rows.innerHTML = tableBody(c); el.querySelector('#lp-n').textContent = n + ' item' + (n === 1 ? '' : 's'); return; }
      if (t.id === 'cap-text') { api().X.text = t.value; return; }
      if (t.id === 'ga-q') { m.ui.q = t.value; if (addTyped(t, t.value)) return; }
      api().onInput(e); });
    el.addEventListener('keydown', (e) => { if (e.key !== 'Escape') return; if (st.menu) { e.preventDefault(); actions.onmenuclose(); } else if (OVER[st.name] && !document.documentElement.dataset.sheet) { e.preventDefault(); show(OVER[st.name][0]); } });
    el.addEventListener('toggle', (e) => { if (e.target.classList && e.target.classList.contains('d-skip')) st.skipOpen = e.target.open; }, true);
    document.body.append(el); document.body.classList.add('g-lap-on');
    el.addEventListener('click', (e) => { if (e.target.closest('[data-act]')) later(); }, true);
    document.addEventListener('click', onDoc, true);
    const mo = new MutationObserver(place); const root = document.getElementById('app-root'); if (root) mo.observe(root, { childList: true }); mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-side', 'data-sheet', 'data-text-size'] });
    const ro = new ResizeObserver(place); ro.observe(document.documentElement); const nav = document.querySelector('#app-root .hn-side'); if (nav) ro.observe(nav);
    watchers = [mo, ro]; place();
  }
  const onDoc = (e) => { if (st.menu && el && e.target.closest('.lmenu .row')) { st.menu = false; drawMenu(); } };

  async function show(name, { routed = false, part = null, arg = undefined } = {}) {
    await styles(); await widget.ready(); follow(); if (!m.D) await m.load();
    const wantsMenu = name === 'more'; if (wantsMenu) name = st.name || 'list';
    const fresh = !el; if (fresh) mount();
    const changed = st.name !== name, again = !changed && routed; st.name = name; st.menu = wantsMenu; if (changed) { st.why = false; el.querySelector('.lmenu').innerHTML = ''; }
    if (!again) st.part = part;
    if (wantsMenu) await api().prep('more');
    await draw(again || wantsMenu && !changed ? null : { part, arg });
    if (part === 'cappaste') { const t = el.querySelector('#cap-text'); if (t) t.focus(); }
    const modal = el.querySelector('.lmodal');
    if (modal && changed && !part) modal.focus({ preventScroll: true }); else if (fresh && !wantsMenu) el.querySelector('h1').focus({ preventScroll: true });
    if (!routed && router && router.go) { const cur = router.current && router.current(); if (!cur || cur.name !== 'grocery-' + name) router.go('grocery-' + name); }
  }
  function close({ routed = false } = {}) {
    if (!el) return; seq++; watchers.forEach((w) => w.disconnect()); watchers = []; document.removeEventListener('click', onDoc, true);
    el.remove(); el = null; st.name = null; st.menu = false; document.body.classList.remove('g-lap-on');
    if (opener && opener.isConnected) try { opener.focus({ preventScroll: true }); } catch { /* gone */ }
    if (!routed && router && router.go) router.go('grocery');
  }

  // UI-only actions of the areas redraw their sheet: the page follows too
  let wrapped = null;
  const follow = () => { const a = api(); if (!a || wrapped === a) return; wrapped = a; const shut = a.close; a.close = () => { shut(); if (el && st.name === 'finish') show('list'); };   // the trip is finished: back to the list, as the phone sheet closes
    for (const k of ['redraw', 'refresh']) { const f = a[k]; a[k] = (...x) => { const r = f(...x); later(); return r; }; } };
  const actions = {
    ongo: (n) => { st.menu = false; return show(n); }, onback: () => close(),
    onmore: async () => { st.menu = !st.menu; if (st.menu) await api().prep('more'); drawMenu(); }, onmenuclose: () => { st.menu = false; drawMenu(); el.querySelector('[data-act="g.lapmore"]').focus(); },
    onitem: (id) => { if (st.name !== 'list') return api().show('item', id); st.sel = id; later(); }, onitemclose: () => { st.sel = 'none'; later(); },
    onwhy: () => { st.why = !st.why; later(); },
    onpick: (id) => { st.picked = id; later(); }, onpickclose: () => { st.picked = 'none'; later(); },
    onplace: (p) => { st.pa.place = p; later(); }, oncat: (c) => { st.pa.cat = c; later(); }, ononly: (k) => { st.pa.only[k] = !st.pa.only[k]; later(); },
    onsort: (v) => { st.pa.sort = v; later(); },
  };
  const self = { show, close, draw, st, ...actions };
  lap.page = self;
  return self;
}
