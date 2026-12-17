// Wording rules (RULES U-10, analytics-ten.md §3 "Wording rules" and §7 wording.js). Advice first, everyday words, numbers only behind "Why?".
import { RULES } from './config.js';

export const BANNED_CAUSE = ['causes', 'caused', 'because', 'proves', 'proven', 'leads to', 'makes you', 'due to', 'results in'];
export const JARGON = ['trend', 'volume', 'deficit', 'surplus', 'estimated max', 'e1rm', '1rm', 'tonnage', 'correlation', 'correlat', 'median', 'significant', 'kcal', 'bmr', 'tdee', 'macro', 'variance', 'regression'];
export const HINT_BADGE = 'Just a hint';
export const LINKED = 'may be linked';

export const words = (s) => String(s).trim().split(/\s+/).filter(Boolean).length;
export const num = (n) => Math.abs(n) >= 1000 ? Math.round(n).toLocaleString('en-US') : String(n);          // 9,400 not 9.4k
export const kg = (n) => num(n) + ' kg';
export const signedKg = (n) => (n > 0 ? '+' : n < 0 ? '\u2212' : '') + Math.abs(n) + ' kg';
export const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many);

// Returns the list of problems with a card's sentences (empty = fine). Used by the engine and the tests.
export function lint(card) {
  const W = RULES.words, bad = [], head = card.headline || '', sup = card.support || '';
  if (!head) bad.push('no headline');
  if (/%/.test(head + ' ' + sup)) bad.push('percent sign on the card');
  if (head.length > W.headlineMaxChars || words(head) > W.headlineMaxWords) bad.push('headline too long');
  if (sup.length > W.supportMaxChars || words(sup) > W.supportMaxWords) bad.push('support line too long');
  const a = card.action;
  if (a && (a.label.length > W.actionMaxChars || words(a.label) > W.actionMaxWords)) bad.push('action too long');
  const face = (head + ' ' + sup + ' ' + (a ? a.label : '')).toLowerCase();
  for (const j of JARGON) if (face.includes(j)) bad.push('jargon on the card: ' + j);
  const all = (face + ' ' + JSON.stringify(card.why || {})).toLowerCase();
  for (const c of BANNED_CAUSE) if (new RegExp('\\b' + c + '\\b').test(all)) bad.push('causal word: ' + c);
  if (card.cross && !JSON.stringify(card.why || {}).toLowerCase().includes(LINKED)) bad.push('cross card without "may be linked"');
  if (/[\u2191\u2193\u2197\u2198\u25b2\u25bc]/.test(face)) bad.push('arrow on the card');
  return bad;
}
// A name the person typed (a category, a chore) goes into a sentence cut short, so a long name never breaks the length rules
export const nm = (s, max = 14) => { const t = String(s || '').trim(); return t.length > max ? t.slice(0, max - 1).trimEnd() + '\u2026' : t; };
