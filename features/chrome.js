// The shell around every screen of a door (the approved navigation, design/nav-mockup-v2.html): the laptop sidebar (logo slot, clock and weather,
// Today, Search, the folding app groups, the profile row; it folds to a 60 px icon rail) and the phone's one full-width tab bar (Today, Apps,
// Search, Profile). Only the markup is here (first paint); features/shell.js runs it, features/nav-*.js are the lazy parts. A door page only needs
// <div id="app-root"></div>.
import { icon as ic } from '../core/ui/icon.js';
import { escapeHTML as esc } from '../core/widgets/frame.js';
import { BRAND, pair } from '../core/brand.js';
import { hour24 } from '../core/ui/time-text.js';
import { locale, shortDate } from '../core/region/now.js';

let fmt = null, fmtH = null, fmtL = null;
// '9:41' + 'AM' and 'Tue 22 Dec' in the person's own locale and Time setting (core/ui/time-text.js, the one format every widget uses;
// it sits in the shell, so widgets get it without paying for it on first paint). Ticked by shell.js.
export const clockWords = (d = new Date()) => {
  const h = hour24(); if (h !== fmtH) { fmt = null; fmtH = h; }
  const l = locale(); if (l !== fmtL) { fmt = null; fmtL = l; }
  fmt = fmt || new Intl.DateTimeFormat(l || [], { hour: h ? '2-digit' : 'numeric', minute: '2-digit', hourCycle: h ? 'h23' : 'h12' });
  const p = fmt.formatToParts(d), ap = (p.find((x) => x.type === 'dayPeriod') || {}).value || '';
  return { time: p.filter((x) => x.type !== 'dayPeriod').map((x) => x.value).join('').trim(), ap, date: shortDate(d) };     // the date in the person's format (Language and region)
};
export const APPS = {
  todo: ['To-Do', 'circle-check-big'], schedule: ['Schedule', 'calendar-clock'], calendar: ['Calendar', 'calendar-days'], clock: ['Clock', 'alarm-clock'], notes: ['Notes', 'notebook-pen'],
  training: ['Training', 'dumbbell'], diet: ['Diet', 'apple'], water: ['Water', 'droplet'], skin: ['Skin', 'sparkles'], pledge: ['Pledge', 'flag'],
  grocery: ['Grocery', 'shopping-basket'], chores: ['Chores', 'spray-can'], budget: ['Budget', 'wallet'],
};
// the sidebar's and the Apps page's groups until the person sorts them (features/apps-model.js)
export const GROUPS = [['Plan', ['todo', 'schedule', 'calendar', 'clock', 'notes']], ['Health', ['training', 'diet', 'water', 'skin', 'pledge']], ['Home', ['grocery', 'chores', 'budget']]];
export const MAC = typeof navigator !== 'undefined' && /Mac|iP(hone|ad)/.test(navigator.platform || '');
export const keyName = (k) => (MAC ? '⌘' : 'Ctrl ') + k;
const SHELL = ['today', 'apps', 'search', 'settings', 'insights'];
export const initials = (n) => String(n || '?').trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || '?';


// one sidebar row: a link (or Search's button); the label is also its name for the icon rail, where only the icon shows
const row = (k, label, icon, act, cur, tag = 'a', more = '') => `<${tag} ${tag === 'a' ? `href="#${k}"` : 'type="button"'} class="hn-row" data-app="${k === 'search' ? 'today' : k}" data-act="${act}" aria-label="${esc(label)}"${cur ? ' aria-current="page"' : ''}${more}><span class="hn-i">${ic(icon)}</span><span class="hn-lbl">${esc(label)}</span>`;

// o: {route, app, title, edit, phoneEditBar, paged, panelOn, owned(app), main, panel, sky, groups:[{name, apps}], folded:[name], me:{name, sub}, toolsHTML}
export function shellHTML(o) {
  const cur = o.setup && APPS[o.setup] ? o.setup : SHELL.includes(o.route) ? o.route : o.route.split('-')[0], me = o.me || { name: o.name || '', sub: '' }, rail = document.documentElement.dataset.side === 'rail', c = clockWords();
  const apps = (o.groups || []).map((g, i) => `<div class="hn-grp${(o.folded || []).includes(g.name) ? ' is-fold' : ''}"><button type="button" class="hn-gh" data-act="hn.fold|${esc(g.name)}" aria-expanded="${!(o.folded || []).includes(g.name)}" aria-controls="hn-g${i}" aria-label="${esc(g.name)}"><span class="hn-lbl">${esc(g.name)}</span>${ic('chevron-right', 'hn-dis')}</button>` +
    `<div class="hn-gb" id="hn-g${i}"><nav class="hn-nav" aria-label="${esc(g.name)}">${g.apps.map((k) => (o.owned(k) ? row(k, APPS[k][0], APPS[k][1], 'open|' + k, cur === k) + '</a>' : row(k, APPS[k][0] + ', not in your apps', APPS[k][1], 'paywall|' + k, false) + '<span class="hn-get hn-lbl" aria-hidden="true">Get</span></a>')).join('')}</nav></div></div>`).join('');
  const side = `<aside class="hn-side" aria-label="Sidebar"><div class="hn-hl" aria-hidden="true"></div>` +
    `<div class="hn-brand"><span class="hn-logo" role="img" aria-label="${BRAND.name} logo">${pair(BRAND.mark, 'alt="" width="28" height="28"')}</span><b class="hn-lbl">${BRAND.name}</b><button type="button" class="hn-ib hn-fold-btn" data-shell="brand" aria-label="Collapse sidebar" aria-expanded="${!rail}" aria-keyshortcuts="Control+Backslash" title="Collapse sidebar (${keyName('\\')}). Double click to reload">${ic('panel-left')}</button></div>` +
    `<div class="hn-clk"><a class="hn-clock" href="#clock" data-app="clock" data-act="open|clock" aria-label="${c.time} ${c.ap}, ${c.date}. Open Clock"><b class="hn-t">${c.time}<small>${c.ap}</small></b><span class="hn-d">${c.date}</span></a><button type="button" class="side-wx" data-act="weather.open" aria-label="Weather"></button></div>` +
    `<div class="hn-scroll"><nav class="hn-nav" aria-label="Main">${row('today', 'Today', 'house', 'nav|today', cur === 'today')}</a>${row('search', 'Search', 'search', 'hn.spot', cur === 'search', 'button', ' aria-keyshortcuts="Control+K" aria-haspopup="dialog"')}<kbd class="hn-kbd hn-lbl">${keyName('K')}</kbd></button></nav>${apps}</div>` +
    `<button type="button" class="hn-ib hn-railx" data-shell="brand" aria-label="Expand sidebar" aria-expanded="false" title="Expand sidebar (${keyName('\\')})">${ic('panel-left')}</button>` +
    `<button type="button" class="hn-me" data-act="hn.me" aria-haspopup="menu" aria-expanded="false" aria-label="Account: ${esc(me.name)}"><span class="hn-av" aria-hidden="true">${esc(initials(me.name))}</span><span class="hn-lbl"><b>${esc(me.name)}</b>${me.sub ? `<small>${esc(me.sub)}</small>` : ''}</span></button></aside>`;
  const tab = (k, label, icon, onTab) => `<a href="#${k}" class="hn-tab" data-act="nav|${k}"${onTab ? ' aria-current="page"' : ''}>${ic(icon)}<span>${label}</span></a>`;
  let tabbar = `<nav class="hn-bar" data-tabbar data-app="${SHELL.includes(cur) ? 'today' : cur}" aria-label="Tabs">${tab('today', 'Today', 'house', cur === 'today')}${tab('apps', 'Apps', 'layout-grid', !SHELL.includes(cur) || cur === 'apps')}${tab('search', 'Search', 'search', cur === 'search')}` +
    `<button type="button" class="hn-tab" data-act="hn.me" aria-haspopup="dialog" aria-label="Profile: ${esc(me.name)}"${cur === 'settings' ? ' aria-current="page"' : ''}><span class="hn-av" aria-hidden="true">${esc(initials(me.name))}</span><span aria-hidden="true">Profile</span></button></nav>`;
  let tools = o.route === 'today' ? o.toolsHTML || '' : '';          // Today's own tools (features/chrome-tools.js, loaded with Today)
  if (o.phoneEditBar) { tabbar = `<div class="tabbar-wrap tp-editbar">${tools}</div>`; tools = ''; }
  const look = document.documentElement.dataset.look || 'precision', onSky = look === 'daylight' && o.route === 'today' && o.sky;
  const edit = o.edit ? ` edit${o.phoneEditBar ? ' tp-eb' : ' c-scrolled'}` : '';
  return `<div class="shell${edit}${onSky ? ' on-sky' : ''}${o.route === 'today' ? ' v-today' : ''}" data-app="${o.app}" id="shell"${o.panelOn ? '' : ' data-panel="hidden"'}>` +
    `${onSky ? o.sky : ''}<div class="shell-grid">${side}` +
    `<div class="shell-main">${look === 'daylight' ? '<div class="c-topbar" aria-hidden="true"></div>' : ''}<div class="topbar glass glass-bar${o.edit && !o.phoneEditBar ? ' is-scrolled' : ''}"><div class="statusbar" aria-hidden="true"></div><header class="appbar"><span></span><h2 class="appbar-small">${esc(o.title)}</h2><div class="trail">${tools}</div></header></div>` +
    `<main class="content${o.paged ? ' content--paged' : ''}" id="main" tabindex="-1">${o.main}</main></div>${o.panel || ''}</div>` +
    `${o.paged ? '<div class="tp-dots" data-tpd role="group" aria-label="Today pages"></div>' : ''}${tabbar}</div>`;
}
