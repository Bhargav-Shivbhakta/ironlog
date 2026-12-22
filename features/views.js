// The other screens of the shell: Apps and an app's landing (Search: features/search-view.js; Settings: features/today/settings.js). Light versions of the mockup's views; what an app
// shows inside (its own screens, its widget at L with its actions) is built with that app. 
import { icon as ic } from '../core/ui/icon.js';
import { escapeHTML as esc } from '../core/widgets/frame.js';
import { APPS } from './chrome.js';

export function appsView({ owned }) {
  const own = Object.keys(APPS).filter((k) => owned(k)), more = Object.keys(APPS).filter((k) => !owned(k));
  const DESC = { budget: 'Plan the month together', pledge: 'Promises with streaks and a prize', skin: 'Routine, timers and progress' };
  return `<div class="lt"><h1>Apps</h1></div><section class="card apps-card"><p class="list-head">Your apps</p><div class="appsgrid">${own.map((k) => `<button type="button" class="appbtn" data-app="${k}" data-act="open|${k}"><span class="app-tile">${ic(APPS[k][1])}</span><span class="appname">${APPS[k][0]}</span></button>`).join('')}</div></section>` +
    (more.length ? `<p class="list-head">More apps</p><ul class="list" role="list">${more.map((k) => `<li><div class="row row--app" data-app="${k}"><span class="app-tile app-tile--row">${ic(APPS[k][1])}</span><span class="row-text"><span class="row-title">${APPS[k][0]}</span><span class="row-sub">${DESC[k] || ''}</span></span><button type="button" class="btn btn--s btn--secondary btn--get" data-act="paywall|${k}" aria-label="Get ${APPS[k][0]}">Get</button></div></li>`).join('')}</ul>` : '') +
    `<p class="list-head">All apps bundle</p><section class="card"><p class="t-subhead">Every app for one price. Price coming soon.</p><div class="wfoot" style="margin-top:var(--space-3)"><button type="button" class="btn btn--secondary" data-act="paywall|skin">See the bundle</button></div></section>`;
}

// An app's own page (the door's landing): its real widget at the biggest size, no stand-in text. The widget opens the app's sheets and pages itself.
export function landingView({ app, title, widget, inToday }) {
  return `<div class="lt"><h1>${esc(title)}</h1></div><div class="wgrid-wrap" data-app-page="${esc(app)}"><div class="wgrid">${widget}</div></div>` +
    (inToday ? `<p style="margin-top:var(--space-4)"><a class="btn btn--neutral" href="#today" data-act="nav|today">${ic('arrow-left', 'icon--s')}Back to Today</a></p>` : '');
}
