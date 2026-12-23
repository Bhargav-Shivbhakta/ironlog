// The laptop page (701 px and up): the approved sidebar stays; a header with the tab row and the view's actions, then the screen (desk-views.js).
// Views without a drawn screen (settings pages, forms) keep their sheet content in a card with a small side pane. Loaded with the sheets.
import { ic, fmt, btn } from './html.js';

const TABS = [['dayp', 'Day', ['dayp']], ['mealsp', 'Meals', ['mealsp', 'slots', 'yield']], ['recipes', 'Recipes', ['recipes', 'recipe', 'rview', 'foods', 'food', 'importer']], ['cook', 'Cook together', ['cook']], ['progress', 'Progress', ['progress', 'report', 'nutrients', 'goals']], ['settings', '<span class="sr-only">Settings</span>' + ic('settings', 'icon--s'), ['settings', 'services']]];       // the gear: Diet settings (Settings v2)
export const tabs = (view) => TABS.map(([v, label, views]) => `<button type="button" data-act="d.sheet|${v}"${views.includes(view) ? ' aria-current="page"' : ''}>${label}</button>`).join('');
export const topButtons = () => `<button type="button" class="icon-btn" data-act="d.menu" aria-haspopup="menu" aria-label="More Diet actions">${ic('ellipsis')}</button>` + btn('sheet|log', 'Log food', 'btn--primary', 'plus');

const card = (title, inner) => `<section class="d-card"><h4>${title}</h4>${inner}</section>`;
const link = (act, icon, title, sub) => `<li><button type="button" class="row" data-act="d.${act}"><span class="row-lead">${ic(icon, 'icon--s')}</span><span class="row-text"><span class="row-title">${title}</span>${sub ? `<span class="row-sub">${sub}</span>` : ''}</span>${ic('chevron-right', 'icon--s chev')}</button></li>`;
const links = (rows) => `<ul class="list" role="list">${rows.join('')}</ul>`;
export function aside(view, m) {
  if (view === 'foods' || view === 'food') return card('Food databases', links([link('sheet|services', 'search', 'Free databases', 'Open Food Facts and USDA')]));
  if (view === 'slots') return card('Plan', links([link('sheet|plan', 'cooking-pot', 'Plan my week'), link('sheet|pantry', 'package', 'Pantry')]));
  const v = m.v;
  return card(v.off === 0 ? 'Today' : 'This day', `<p class="d-big"><b>${fmt(Math.abs(v.left))}</b> kcal ${v.left < 0 ? 'over' : 'left'}</p>`) + card('Also here', links([link('sheet|nutrients', 'chart-column', 'All nutrients'), link('sheet|fasting', 'clock', 'Fasting timer'), link('sheet|meds', 'heart', 'Medicines and supplements')]));
}
