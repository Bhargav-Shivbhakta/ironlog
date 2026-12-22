// The other screens of the shell: Apps and an app's landing (Search: features/search-view.js; Settings: features/today/settings.js). Light versions of the mockup's views; what an app
// shows inside (its own screens, its widget at L with its actions) is built with that app. 
import { icon as ic } from '../core/ui/icon.js';
import { escapeHTML as esc } from '../core/widgets/frame.js';

// An app's own page (the door's landing): its real widget at the biggest size, no stand-in text. The widget opens the app's sheets and pages itself.
export function landingView({ app, title, widget, inToday }) {
  return `<div class="lt"><h1>${esc(title)}</h1></div><div class="wgrid-wrap" data-app-page="${esc(app)}"><div class="wgrid">${widget}</div></div>` +
    (inToday ? `<p style="margin-top:var(--space-4)"><a class="btn btn--neutral" href="#today" data-act="nav|today">${ic('arrow-left', 'icon--s')}Back to Today</a></p>` : '');
}
