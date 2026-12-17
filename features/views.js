// The other screens of the shell: Apps, Search, Settings and an app's landing. Light versions of the mockup's views; what an app
// shows inside (its own screens, its widget at L with its actions) is built with that app. PLACEHOLDER content is marked as such.
import { icon as ic } from '../core/ui/icon.js';
import { escapeHTML as esc } from '../core/widgets/frame.js';
import { APPS } from './chrome.js';
import { KINDS } from './today/catalog.js';

export function appsView({ owned }) {
  const own = Object.keys(APPS).filter((k) => owned(k)), more = Object.keys(APPS).filter((k) => !owned(k));
  return `<div class="lt"><h1>Apps</h1></div><section class="card apps-card"><p class="list-head">Your apps</p><div class="appsgrid">${own.map((k) => `<button type="button" class="appbtn" data-app="${k}" data-act="open|${k}"><span class="app-tile">${ic(APPS[k][1])}</span><span class="appname">${APPS[k][0]}</span></button>`).join('')}</div></section>` +
    (more.length ? `<p class="list-head">More apps</p><ul class="list">${more.map((k) => `<li><div class="row" data-app="${k}"><span class="row-lead">${ic(APPS[k][1])}</span><span class="row-text"><span class="row-title">${APPS[k][0]}</span><span class="row-sub">Not in your apps yet</span></span><button type="button" class="btn btn--secondary btn--s" data-act="paywall|${k}" aria-label="Get ${APPS[k][0]}">${ic('lock', 'icon--s')}Get</button></div></li>`).join('')}</ul>` : '');
}

export function searchView({ q = '' }) {
  const items = [...Object.keys(APPS).map((k) => [k, APPS[k][0], 'App', APPS[k][1]]), ...Object.keys(KINDS).map((k) => [KINDS[k][1], KINDS[k][0], 'Widget', KINDS[k][2]])];
  const hits = q.trim() ? items.filter((x) => x[1].toLowerCase().includes(q.trim().toLowerCase())) : [];
  return `<div class="lt"><h1>Search</h1></div><div class="input-wrap">${ic('search', 'icon--s lead')}<input class="input" id="search-q" aria-label="Search" placeholder="Apps and widgets" value="${esc(q)}" autocomplete="off"></div>` +
    `<ul class="list" id="search-out" aria-live="polite">${hits.length ? hits.map((x) => `<li><button type="button" class="row" data-app="${x[0]}" data-act="open|${x[0]}"><span class="row-lead">${ic(x[3], 'icon--s')}</span><span class="row-text"><span class="row-title">${esc(x[1])}</span><span class="row-sub">${x[2]}</span></span>${ic('chevron-right', 'icon--s chev')}</button></li>`).join('') : `<li><p class="wsub" style="padding:var(--space-3)">${q.trim() ? 'Nothing found.' : 'Tasks, meals, notes and events join the search as their apps arrive.'}</p></li>`}</ul>`;
}

export function settingsView({ name, partnerName }) {
  const row = (icon, title, sub, act = 'settings.todo') => `<li><button type="button" class="row" data-act="${act}"><span class="row-lead">${ic(icon, 'icon--s')}</span><span class="row-text"><span class="row-title">${title}</span><span class="row-sub">${sub}</span></span>${ic('chevron-right', 'icon--s chev')}</button></li>`;
  return `<div class="lt"><h1>Settings</h1></div><ul class="list"><li><div class="row"><span class="avatar" aria-hidden="true">${esc(name[0] || '?')}</span><span class="row-text"><span class="row-title">${esc(name)}</span><span class="row-sub">Account, apps and purchases</span></span></div></li></ul>` +
    `<p class="list-head">Household</p><ul class="list">${row('users', 'Sharing', partnerName ? 'With ' + esc(partnerName) : 'Not shared yet')}</ul>` +
    `<p class="list-head">Today</p><ul class="list">${row('layout-grid', 'Edit Today', 'Add, move, resize and remove widgets', 'lay.edit')}${row('ellipsis', 'Banner options', 'Pages or long scroll', 'banner.menu')}</ul>` +
    `<p class="list-head">General</p><ul class="list">${row('bell', 'Notifications', 'Reminders and quiet hours')}${row('palette', 'Display and text', 'Look and larger text')}${row('info', 'About and licences', 'Version and open-source notices')}</ul>`;
}

// an app's landing (PLACEHOLDER until the app is built): its title, its widget at Large and a link back to Today
export function landingView({ app, title, widget, inToday }) {
  return `<div class="lt"><h1>${esc(title)}</h1><p>This app is built in a later stage. Its widget is shown below as a placeholder.</p></div><div class="wgrid-wrap"><div class="wgrid">${widget}</div></div>` +
    (inToday ? `<p style="margin-top:var(--space-4)"><a class="btn btn--neutral" href="#today" data-act="nav|today">${ic('arrow-left', 'icon--s')}Back to Today</a></p>` : '');
}
