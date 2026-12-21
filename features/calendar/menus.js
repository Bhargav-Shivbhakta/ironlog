// The "more" menu on the widget. HTML only; widget.js places it. Every item is also reachable from a sheet (no feature lives only in a menu).
import { ic, esc } from './html.js';
import { t } from '../../engines/calendar/strings.js';
const mi = (act, label, icon, o = {}) => `<button type="button" role="menuitem" class="${o.danger ? 'danger' : ''}" data-act="${act}">${icon ? ic(icon) : ''}<span>${esc(label)}${o.small ? ` <small>${esc(o.small)}</small>` : ''}</span></button>`;
export function menuHTML(V, m) {
  let h = '';
  if (m.type === 'more') {
    const waiting = V.E.waiting ? V.E.waiting().length : 0;
    h = mi('cal.sheet|show', t('Show: whose calendar and what it shows'), 'settings') + mi('cal.sheet|find', t('Find a time for both'), 'users') + mi('cal.sheet|plan', t('Plan tray'), 'list-checks') + mi('cal.grid', V.settings.view.grid ? t('Week as columns') : t('Week as an hour grid'), 'clock') + mi('cal.sheet|yearly', t('Birthdays and yearly days'), 'cake') + mi('cal.browse|deadlines', t('Deadlines'), 'flag') + mi('cal.sheet|suggest', t('Suggested times'), 'wand-sparkles') + mi('cal.sheet|search', t('Search'), 'search', { small: 'Ctrl K' })
      + '<hr>' + mi('cal.sheet|capture', t('From a picture or words'), 'camera') + mi('cal.sheet|invite|', t('Invitations'), 'send', waiting ? { small: String(waiting) } : {}) + mi('cal.sheet|calendars', t('Calendars and holidays'), 'globe') + mi('cal.sheet|accounts', t('Other calendars'), 'refresh-cw')
      + '<hr>' + mi('cal.sheet|share', t('Share and subscribe'), 'share') + mi('cal.sheet|booking', t('Bookable times'), 'calendar-clock') + mi('cal.sheet|backup', t('Backup and files'), 'archive') + mi('cal.sheet|insights', t('Insights'), 'sparkles') + mi('cal.sheet|bin', t('Recently deleted'), 'trash-2')
      + '<hr>' + mi('cal.sheet|keys', t('Keyboard keys'), 'info') + mi('cal.sheet|settings', t('Calendar settings'), 'settings') + mi('cal.open|calendar', t('Open Calendar'), 'calendar-days');
  }
  return `<div class="cal-menu-scrim" data-act="cal.menu.close"></div><div class="menu cmenu" role="menu" data-app="calendar" style="left:${m.x}px;top:${m.y}px">${h}</div>`;
}
