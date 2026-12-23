// The "more" menu on the widget. HTML only; widget.js places it. Every item is also reachable from a sheet (no feature lives only in a menu).
import { ic, esc } from './html.js';
import { t } from '../../engines/calendar/strings.js';
const mi = (act, label, icon, o = {}) => `<button type="button" role="menuitem" class="${o.danger ? 'danger' : ''}" data-act="${act}">${icon ? ic(icon) : ''}<span>${esc(label)}${o.small ? ` <small>${esc(o.small)}</small>` : ''}</span></button>`;
export function menuHTML(V, m) {
  let h = '';
  if (m.type === 'more' && m.arg === 'page') {
    // the laptop page's menu, in the design's groups
    const waiting = V.E.waiting ? V.E.waiting().length : 0, grp = (title, items) => `${title ? `<p class="gh" role="presentation">${esc(title)}</p>` : ''}${items.map(([a, l, i, o]) => mi(a, l, i, o || {})).join('')}`;
    h = [grp('', [['cal.settings', t('Calendar settings'), 'settings']]), grp(t('Plan'), [['cal.sheet|yearly', t('Birthdays and yearly days'), 'gift'], ['cal.sheet|find', t('Find a time for both'), 'users'], ['cal.sheet|poll', t('Ask which time works'), 'users'], ['cal.sheet|plan', t('Plan tray'), 'inbox'], ['cal.sheet|suggest', t('Suggested times'), 'lightbulb'], ['cal.sheet|booking', t('Bookable times'), 'calendar-check'], ['cal.sheet|invite|', t('Invitations'), 'mail', waiting ? { small: String(waiting) } : {}]]),
      grp(t('Bring in'), [['cal.sheet|capture', t('From a picture or words'), 'wand-sparkles'], ['cal.sheet|accounts', t('Other calendars'), 'layers'], ['cal.sheet|calendars', t('Calendars and holidays'), 'flag'], ['cal.browse|deadlines', t('Deadlines'), 'receipt']]),
      grp(t('Share'), [['cal.sheet|share', t('Share and subscribe'), 'share'], ['cal.sheet|backup', t('Backup and files'), 'download'], ['cal.print', t('Print'), 'printer']]),
      grp('', [['cal.sheet|search', t('Search the calendar'), 'search'], ['cal.sheet|year', t('Year and quarters'), 'calendar-days'], ['cal.sheet|wall', t('Wall view'), 'calendar-days'], ['cal.grid', V.settings.view.grid ? t('Week as a list') : t('Week as an hour grid'), 'layout-grid'], ['cal.sheet|insights', t('Insights'), 'chart-column'], ['cal.sheet|bin', t('Recently deleted'), 'trash-2'], ['cal.sheet|keys', t('Keyboard keys'), 'info']])].join('<hr>');
  } else if (m.type === 'more') {
    const waiting = V.E.waiting ? V.E.waiting().length : 0;
    h = mi('cal.settings', t('Calendar settings'), 'settings') + '<hr>' + mi('cal.sheet|show', t('Show: whose calendar and what it shows'), 'eye') + mi('cal.sheet|year', t('Year and quarters'), 'calendar-days') + mi('cal.sheet|wall', t('Wall view'), 'calendar-days') + mi('cal.sheet|poll', t('Ask which time works'), 'users') + mi('cal.sheet|find', t('Find a time for both'), 'users') + mi('cal.sheet|plan', t('Plan tray'), 'list-checks') + mi('cal.grid', V.settings.view.grid ? t('Week as columns') : t('Week as an hour grid'), 'clock') + mi('cal.sheet|yearly', t('Birthdays and yearly days'), 'cake') + mi('cal.browse|deadlines', t('Deadlines'), 'flag') + mi('cal.sheet|suggest', t('Suggested times'), 'wand-sparkles') + mi('cal.sheet|search', t('Search'), 'search', { small: 'Ctrl K' })
      + '<hr>' + mi('cal.sheet|capture', t('From a picture or words'), 'camera') + mi('cal.sheet|invite|', t('Invitations'), 'send', waiting ? { small: String(waiting) } : {}) + mi('cal.sheet|calendars', t('Calendars and holidays'), 'globe') + mi('cal.sheet|accounts', t('Other calendars'), 'refresh-cw')
      + '<hr>' + mi('cal.sheet|share', t('Share and subscribe'), 'share') + mi('cal.sheet|booking', t('Bookable times'), 'calendar-clock') + mi('cal.sheet|backup', t('Backup and files'), 'archive') + mi('cal.sheet|insights', t('Insights'), 'sparkles') + mi('cal.sheet|bin', t('Recently deleted'), 'trash-2')
      + '<hr>' + mi('cal.sheet|keys', t('Keyboard keys'), 'info') + mi('cal.open|calendar', t('Open Calendar'), 'calendar-days');
  }
  return `<div class="cal-menu-scrim" data-act="cal.menu.close"></div><div class="menu cmenu${m.arg === 'page' ? ' cl-menu' : ''}" role="menu" data-app="calendar" style="left:${m.x}px;top:${m.y}px">${h}</div>`;
}
