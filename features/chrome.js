// The shell around every screen of a door: side rail / sidebar, top bar, bottom bar (phone), page dots. Markup and classes are the
// approved Today mockup's (shellHTML), on the real viewport. A door page only needs <div id="app-root"></div>.
import { icon as ic } from '../core/ui/icon.js';
import { escapeHTML as esc } from '../core/widgets/frame.js';

export const clockWords = (d = new Date()) => ({ time: d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', second: '2-digit' }), date: d.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' }) });       // ticked by shell.js

export const APPS = {
  training: ['Training', 'dumbbell'], diet: ['Diet', 'apple'], todo: ['To-Do', 'circle-check-big'], schedule: ['Schedule', 'calendar-clock'], grocery: ['Grocery', 'shopping-basket'],
  budget: ['Budget', 'wallet'], skin: ['Skin', 'sparkles'], chores: ['Chores', 'spray-can'], pledge: ['Pledge', 'flag'], calendar: ['Calendar', 'calendar-days'], clock: ['Clock', 'alarm-clock'],
};
export const NAV = [['house', 'Today', 'today'], ['layout-grid', 'Apps', 'apps'], ['search', 'Search', 'search'], ['settings', 'Settings', 'settings']];

const navLink = (n, cur) => `<a href="#${n[2]}" data-act="nav|${n[2]}"${cur === n[2] ? ' aria-current="page"' : ''}><span class="nav-pill">${ic(n[0])}</span><span class="nav-label">${n[1]}</span></a>`;

export function toolbarHTML({ edit, paged, big, panelOn, canUndo, canRedo, name }) {
  if (edit) return `<div class="toolbar glass glass-float"><button type="button" class="icon-btn" data-act="lay.undo" aria-label="Undo layout change"${canUndo ? '' : ' disabled'}>${ic('undo-2')}</button><button type="button" class="icon-btn" data-act="lay.redo" aria-label="Redo layout change"${canRedo ? '' : ' disabled'}>${ic('redo-2')}</button><button type="button" class="icon-btn" data-act="lay.add" aria-label="Add a widget">${ic('plus')}</button>${paged ? `<button type="button" class="icon-btn" data-act="lay.addpage" aria-label="Add a page">${ic('copy-plus')}</button><button type="button" class="icon-btn" data-act="lay.presets" aria-label="Layouts">${ic('layout-grid')}</button>` : ''}</div><button type="button" class="btn btn--primary btn--s" data-act="lay.done">Done</button>`;
  return `<div class="toolbar glass glass-float"><button type="button" class="av-btn" aria-label="Showing ${esc(name)}. Switch person" aria-haspopup="menu" data-act="person.menu"><span class="avatar" aria-hidden="true">${esc(name[0] || '?')}</span></button><button type="button" class="icon-btn" data-act="lay.edit" aria-label="Edit Today">${ic('pencil')}</button><button type="button" class="icon-btn" data-act="banner.menu" aria-label="Banner options">${ic('ellipsis')}</button>${big ? `<button type="button" class="icon-btn panel-toggle2" data-act="panel.toggle" aria-pressed="${panelOn}" aria-label="${panelOn ? 'Hide' : 'Show'} side panel">${ic('panel-right')}</button>` : ''}</div>`;
}

// the sidebar's foot on the laptop: weather, the live clock (opens Clock), full screen and close
function sideFoot() {
  const c = clockWords();
  return `<div class="side-foot side-only"><button type="button" class="side-wx" data-act="weather.open"></button><a class="side-clock" href="#clock" data-app="clock" data-act="open|clock">${ic('clock')}<span><b>${c.time}</b><small>${c.date}</small></span></a><div class="side-win"><button type="button" class="icon-btn" data-shell="full" aria-label="Full screen" title="Full screen">${ic('maximize-2')}</button><button type="button" class="icon-btn" data-shell="close" aria-label="Close window" title="Close window">${ic('x')}</button></div></div>`;
}

// o: {route, app, title, edit, phoneEditBar, paged, big, panelOn, owned(app), tools, main, panel, canUndo, canRedo, name}
export function shellHTML(o) {
  const nav = NAV.map((n) => navLink(n, o.route)).join('');
  const apps = Object.keys(APPS).map((k) => `<a href="#${k}" class="side-only" data-app="${k}" data-act="${o.owned(k) ? 'open' : 'paywall'}|${k}"${o.route === k ? ' aria-current="page"' : ''}><span class="nav-pill" style="color:var(--color-accent-ink)">${ic(APPS[k][1])}</span>${APPS[k][0]}${o.owned(k) ? '' : ' <span class="wsub" style="margin-inline-start:auto">Get</span>'}</a>`).join('');
  let tools = o.route === 'today' ? toolbarHTML(o) : '';
  let tabbar = `<div class="tabbar-wrap"><nav class="navbar glass glass-float" aria-label="Main" style="grid-template-columns:repeat(3,minmax(0,1fr))">${NAV.filter((n) => n[2] !== 'search').map((n) => navLink(n, o.route).replace('<a ', `<a aria-label="${n[1]}" `)).join('')}</nav><button type="button" class="tab-add" data-act="quick.open" aria-label="Add">${ic('plus')}</button><button type="button" class="tab-search glass glass-float" data-act="nav|search" aria-label="Search"${o.route === 'search' ? ' aria-current="page"' : ''}>${ic('search')}</button></div>`;
  if (o.phoneEditBar) { tabbar = `<div class="tabbar-wrap tp-editbar">${tools}</div>`; tools = ''; }
  const look = document.documentElement.dataset.look || 'precision', onSky = look === 'daylight' && o.route === 'today' && o.sky;
  const edit = o.edit ? ` edit${o.phoneEditBar ? ' tp-eb' : ' c-scrolled'}` : '';
  return `<div class="shell${edit}${onSky ? ' on-sky' : ''}${o.route === 'today' ? ' v-today' : ''}" data-app="${o.app}" id="shell"${o.panelOn ? '' : ' data-panel="hidden"'}>` +
    `${onSky ? o.sky : ''}<div class="shell-grid"><nav class="nav-side glass glass-float" aria-label="Home Hub"><button type="button" class="side-head" data-shell="brand" aria-label="Home Hub: collapse or expand the sidebar" aria-expanded="${document.documentElement.dataset.side !== 'rail'}" title="Collapse or expand the sidebar. Double click to reload"><span class="app-mark">${ic('house')}</span><b>Home Hub</b></button><span class="app-mark rail-only" aria-hidden="true">${ic('house')}</span>` +
    `<button type="button" class="btn btn--primary side-add" data-act="quick.open" aria-label="Add">${ic('plus')}<span class="side-only">Add</span></button>${nav}<p class="side-label">Your apps</p>${apps}${sideFoot()}</nav>` +
    `<div class="shell-main">${look === 'daylight' ? '<div class="c-topbar" aria-hidden="true"></div>' : ''}<div class="topbar glass glass-bar${o.edit && !o.phoneEditBar ? ' is-scrolled' : ''}"><div class="statusbar" aria-hidden="true"></div><header class="appbar"><span></span><h2 class="appbar-small">${esc(o.title)}</h2><div class="trail">${tools}</div></header></div>` +
    `<main class="content${o.paged ? ' content--paged' : ''}" id="main" tabindex="-1">${o.main}</main></div>${o.panel || ''}</div>` +
    `${o.paged ? '<div class="tp-dots" data-tpd role="group" aria-label="Today pages"></div>' : ''}${tabbar}</div>`;
}
