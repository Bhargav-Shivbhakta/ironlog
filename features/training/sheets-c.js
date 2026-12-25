// Sheets, part 3: Insights (the History sheet is gone: History is a page, pages-history.js).
import { cardHTML } from './insights.js';
import { btn } from './html.js';

export function insights(m, D) {
  const cards = D.cards || [];
  return { t: 'Insights', sub: 'Plain advice from your last 8 weeks', b: cards.length ? `<div class="cards">${cards.map((c) => cardHTML(c, D.ins, D.open, D.volView)).join('')}</div>` : '<p class="wsub">Log a few sessions and advice shows up here.</p>', f: btn('sheet|year', 'Year in review', 'btn--neutral btn--block', 'calendar-days') };
}
