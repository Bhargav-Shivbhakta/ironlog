// The other screens of the shell: Apps, Search, Settings and an app's landing. Light versions of the mockup's views; what an app
// shows inside (its own screens, its widget at L with its actions) is built with that app. 
import { icon as ic } from '../core/ui/icon.js';
import { escapeHTML as esc } from '../core/widgets/frame.js';
import { APPS } from './chrome.js';
import { KINDS } from './today/catalog.js';

export function appsView({ owned }) {
  const own = Object.keys(APPS).filter((k) => owned(k)), more = Object.keys(APPS).filter((k) => !owned(k));
  const DESC = { budget: 'Plan the month together', pledge: 'Promises with streaks and a prize', skin: 'Routine, timers and progress' };
  return `<div class="lt"><h1>Apps</h1></div><section class="card apps-card"><p class="list-head">Your apps</p><div class="appsgrid">${own.map((k) => `<button type="button" class="appbtn" data-app="${k}" data-act="open|${k}"><span class="app-tile">${ic(APPS[k][1])}</span><span class="appname">${APPS[k][0]}</span></button>`).join('')}</div></section>` +
    (more.length ? `<p class="list-head">More apps</p><ul class="list" role="list">${more.map((k) => `<li><div class="row row--app" data-app="${k}"><span class="app-tile app-tile--row">${ic(APPS[k][1])}</span><span class="row-text"><span class="row-title">${APPS[k][0]}</span><span class="row-sub">${DESC[k] || ''}</span></span><button type="button" class="btn btn--s btn--secondary btn--get" data-act="paywall|${k}" aria-label="Get ${APPS[k][0]}">Get</button></div></li>`).join('')}</ul>` : '') +
    `<p class="list-head">All apps bundle</p><section class="card"><p class="t-subhead">Every app for one price. The price is not set yet.</p><div class="wfoot" style="margin-top:var(--space-3)"><button type="button" class="btn btn--secondary" data-act="paywall|skin">See the bundle</button></div></section>`;
}

// Search: the mockup's view. Until the apps' engines exist the index holds the apps and the widgets; "Suggestions" show when the box is empty.
export function searchView({ q = '' }) {
  const items = [...Object.keys(APPS).map((k) => [k, APPS[k][0], 'App', APPS[k][1]]), ...Object.keys(KINDS).map((k) => [KINDS[k][1], KINDS[k][0], 'Widget', KINDS[k][2]])];
  const t = q.trim(), hits = t ? items.filter((x) => x[1].toLowerCase().includes(t.toLowerCase())) : [];
  const out = !t ? `<p class="list-head">Suggestions</p><ul class="list" role="list">${['milk', 'dentist', 'dal', 'packing'].map((x) => `<li><button type="button" class="row row--sugg" data-act="search.try|${x}">${ic('search', 'icon--s')}<span class="row-text"><span class="row-title">${x}</span></span></button></li>`).join('')}</ul>`
    : hits.length ? `<p class="list-head">${hits.length} result${hits.length === 1 ? '' : 's'}</p><ul class="list" role="list">${hits.slice(0, 8).map((x) => `<li><button type="button" class="row" data-app="${x[0]}" data-act="open|${x[0]}"><span class="row-lead">${ic(x[3], 'icon--s')}</span><span class="row-text"><span class="row-title">${esc(x[1])}</span><span class="row-sub">${x[2]}</span></span></button></li>`).join('')}</ul>`
      : `<p class="list-head">No results for "${esc(t)}"</p>`;
  return `<div class="lt"><h1>Search</h1></div><div class="input-wrap">${ic('search', 'icon--s lead')}<input class="input" id="search-q" aria-label="Search everything" placeholder="Tasks, meals, notes, events, apps" value="${esc(q)}" autocomplete="off"></div><div class="search-out" id="search-out" aria-live="polite">${out}</div>`;
}

export function settingsView({ name, partnerName }) {
  const row = (icon, title, sub, app, act = 'settings.todo') => `<li><button type="button" class="row" data-app="${app}" data-act="${act}"><span class="row-lead">${ic(icon, 'icon--s')}</span><span class="row-text"><span class="row-title">${title}</span><span class="row-sub">${sub}</span></span>${ic('chevron-right', 'icon--s chev')}</button></li>`;
  return `<div class="lt"><h1>Settings</h1></div><ul class="list" role="list"><li><button type="button" class="row row--me" data-act="settings.todo"><span class="avatar avatar--xl" aria-hidden="true">${esc(name[0] || '?')}</span><span class="row-text"><span class="row-title">${esc(name)}</span><span class="row-sub">Account, apps and purchases</span></span>${ic('chevron-right', 'icon--s chev')}</button></li></ul>` +
    `<p class="list-head">Household</p><ul class="list" role="list">${row('users', partnerName ? 'Sharing with ' + esc(partnerName) : 'Sharing', partnerName ? 'Everything shared' : 'Not shared yet', 'schedule')}</ul>` +
    `<p class="list-head">Today</p><ul class="list" role="list">${row('image', 'Banner', 'Pages or long scroll', 'diet', 'banner.menu')}${row('cloud-sun', 'Weather', 'Off', 'today')}${row('layout-grid', 'Edit Today', 'Widgets, order and sizes', 'grocery', 'you.edit')}</ul>` +
    `<p class="list-head">General</p><ul class="list" role="list">${row('bell', 'Notifications', 'Reminders from each app', 'todo')}${row('palette', 'Display and text', 'Larger text, transparency, contrast', 'chores')}${row('info', 'About and licences', 'Fonts, icons, open source', 'calendar')}</ul>`;
}

// An app's own page (the door's landing): its real widget at the biggest size, no stand-in text. The widget opens the app's sheets and pages itself.
export function landingView({ app, title, widget, inToday }) {
  return `<div class="lt"><h1>${esc(title)}</h1></div><div class="wgrid-wrap" data-app-page="${esc(app)}"><div class="wgrid">${widget}</div></div>` +
    (inToday ? `<p style="margin-top:var(--space-4)"><a class="btn btn--neutral" href="#today" data-act="nav|today">${ic('arrow-left', 'icon--s')}Back to Today</a></p>` : '');
}
