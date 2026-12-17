// The review queue (budget-ten #6): captured transactions (Shortcut, CSV, a trip, a bank later) wait with status 'review' until one tap confirms them.
// Only the ones the rules were not sure of NEED a look; sure ones can be confirmed in one go.
import { suggest, needsReview, learn } from './rules.js';
export const isReview = (t) => t.status === 'review';
export function queue(txns, { cats, rules, history }) {
  return txns.filter(isReview).sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.createdAt || 0) - (a.createdAt || 0)).map((t) => {
    const s = t.categoryId ? { categoryId: t.categoryId, source: 'set', confidence: 1 } : suggest(t.note, { history, rules, cats });
    return { txn: t, suggestion: s, sure: !needsReview(s) };
  });
}
// confirm one: category (the suggestion or the person's pick), optional who / scope. A changed category teaches a rule.
export function confirm(t, { categoryId, rules = [], suggested = null }) {
  const out = { ...t, categoryId: categoryId || t.categoryId || '' }; delete out.status;
  const taught = categoryId && categoryId !== (suggested && suggested.categoryId) ? learn(rules, t.note, categoryId) : rules;
  return { txn: out, rules: taught };
}
