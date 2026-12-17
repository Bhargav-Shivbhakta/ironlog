// Auto-categorise (budget-ten #5, Must): suggest a category from your own rules, then what you chose before for the same shop, then plain keywords.
// Free and on the device; a correction becomes a rule. No AI here (an AI first-sight categoriser would sit behind switches.ai).
export const CONFIDENT = 0.8;                       // at or above this a suggestion needs no review
const STOP = new Set(['pos', 'purchase', 'debit', 'card', 'visa', 'mastercard', 'payment', 'pmt', 'sq', 'tst', 'paypal', 'apple', 'pay', 'the', 'inc', 'llc', 'ltd', 'co', 'www', 'com', 'ref', 'no', 'and']);
export function merchantOf(desc) {
  const toks = String(desc || '').toLowerCase().replace(/[^a-z\u00c0-\u024f ]+/g, ' ').split(/\s+/).filter((t) => t.length > 1 && !STOP.has(t));
  return toks.slice(0, 3).join(' ');
}
// Words that point at a category NAME (matched to the person's own category names, so any language of names can be added later).
export const KEYWORDS = [
  ['Groceries', ['grocery', 'grocer', 'supermarket', 'market', 'mart', 'whole foods', 'trader', 'aldi', 'lidl', 'tesco', 'costco', 'kroger']],
  ['Dining out', ['cafe', 'coffee', 'restaurant', 'pizza', 'burger', 'diner', 'bistro', 'kitchen', 'bakery', 'sushi', 'takeaway', 'doordash', 'deliveroo', 'bar ', 'pub']],
  ['Transport', ['uber', 'lyft', 'taxi', 'cab', 'metro', 'bus', 'train', 'fuel', 'gas station', 'shell', 'parking', 'toll', 'transit']],
  ['Subscriptions', ['netflix', 'spotify', 'subscription', 'prime', 'icloud', 'youtube', 'disney', 'hulu', 'patreon']],
  ['Utilities', ['electric', 'water bill', 'internet', 'broadband', 'telecom', 'mobile', 'utility', 'gas bill']],
  ['Health', ['pharmacy', 'clinic', 'dental', 'doctor', 'hospital', 'chemist', 'gym']],
  ['Fun', ['cinema', 'movie', 'theatre', 'concert', 'game', 'steam', 'ticket']],
  ['Shopping', ['amazon', 'store', 'shop', 'outlet', 'ikea', 'clothing']],
];
const norm = (s) => String(s || '').toLowerCase();
const byName = (cats, name) => cats.find((c) => norm(c.name).indexOf(norm(name).split(' ')[0]) === 0 || norm(c.name) === norm(name));
// history: past transactions [{note, categoryId}], rules: [{match, categoryId}], cats: [{id, name}]
export function suggest(desc, { history = [], rules = [], cats = [] } = {}) {
  const text = norm(desc), merchant = merchantOf(desc);
  if (!text.trim()) return { categoryId: null, source: 'none', confidence: 0, merchant };
  const rule = rules.find((r) => r.match && text.indexOf(norm(r.match)) >= 0 && cats.some((c) => c.id === r.categoryId));
  if (rule) return { categoryId: rule.categoryId, source: 'rule', confidence: 1, merchant, why: 'Your rule: "' + rule.match + '"' };
  if (merchant) {
    const seen = {}; let n = 0;
    history.forEach((t) => { if (t.categoryId && merchantOf(t.note) === merchant) { seen[t.categoryId] = (seen[t.categoryId] || 0) + 1; n++; } });
    const best = Object.keys(seen).sort((a, b) => seen[b] - seen[a])[0];
    if (best && cats.some((c) => c.id === best)) { const share = seen[best] / n, conf = Math.min(0.95, share * (n >= 2 ? 1 : 0.7)); return { categoryId: best, source: 'history', confidence: Math.round(conf * 100) / 100, merchant, why: 'You put ' + n + (n === 1 ? ' like this' : ' like this') + ' here before' }; }
  }
  for (const [name, words] of KEYWORDS) {
    if (words.some((w) => text.indexOf(w) >= 0)) { const c = byName(cats, name); if (c) return { categoryId: c.id, source: 'keyword', confidence: 0.6, merchant, why: 'Looks like ' + c.name }; }
  }
  return { categoryId: null, source: 'none', confidence: 0, merchant };
}
export const needsReview = (s) => !s || !s.categoryId || s.confidence < CONFIDENT;
// A correction teaches the app: one rule per shop (the merchant text), replaced if it already exists.
export function learn(rules, desc, categoryId) {
  const m = merchantOf(desc); if (!m || !categoryId) return rules;
  const rest = rules.filter((r) => norm(r.match) !== m);
  return [{ match: m, categoryId }, ...rest].slice(0, 500);
}
