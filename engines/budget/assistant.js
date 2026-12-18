// Connector for an outside assistant (budget-ten #27): read-only scopes you grant, an end date, one tap to revoke. The assistant can ask; it can never
// add, change, delete or pay anything: there is no write tool. Behind the AI switch. The server (adapter `ai`, calls `assistant.*`) holds the hashed token and
// forwards each tool call here-shaped; `answer()` is the single place that decides what may leave: only the scopes of that grant.
import { monthFigures, coming } from './figures.js';
import { catLookup } from './month.js';
import { search } from './find.js';
import { goalStatus } from './goals.js';
import { addDays } from '../time/civil.js';
import { hashToken, newToken, expiryFor } from './advisor.js';
export { newToken, hashToken };
export const SCOPES = [{ id: 'summary', name: 'This month in short', tools: ['month_summary'] }, { id: 'categories', name: 'Categories and budgets', tools: ['list_categories'] }, { id: 'bills', name: 'Bills coming up', tools: ['upcoming_bills'] }, { id: 'goals', name: 'Goals', tools: ['list_goals'] }, { id: 'transactions', name: 'Transactions (amounts and notes)', tools: ['find_transactions'] }];
export const manifest = () => ({ name: 'budget', readOnly: true, tools: SCOPES.flatMap((s) => s.tools.map((t) => ({ name: t, scope: s.id, description: { month_summary: 'Spent, income and budget left this month.', list_categories: 'Each category with its budget and what was spent this month.', upcoming_bills: 'Bills due in the next 30 days.', list_goals: 'Goals with their status.', find_transactions: 'Search transactions by words, category or dates (at most 25).' }[t], input: t === 'find_transactions' ? { q: 'string', from: 'YYYY-MM-DD', to: 'YYYY-MM-DD', category: 'string' } : {} }))) });
export async function makeGrant({ token, now, days = 30, scopes, label, id }) { const ok = (scopes || []).filter((s) => SCOPES.some((x) => x.id === s)); return { id, label: String(label || 'Assistant').slice(0, 60), tokenHash: await hashToken(token), scopes: ok, createdAt: now, expiresAt: expiryFor(now, days), revoked: false }; }
export const live = (g, now) => !!g && !g.revoked && now < g.expiresAt;
const r2 = (v) => Math.round((Number(v) || 0) * 100) / 100;
// request = {tool, args}; grant from the settings; ctx = {book, today, me}. Returns {ok, data} or {ok:false, code:'scope'|'expired'|'unknown-tool'}
export function answer(grant, request, ctx, now) {
  if (!live(grant, now)) return { ok: false, code: 'expired' };
  const tool = request && request.tool, sc = SCOPES.find((s) => s.tools.includes(tool)); if (!sc) return { ok: false, code: 'unknown-tool' };
  if (!grant.scopes.includes(sc.id)) return { ok: false, code: 'scope' };
  const { book, today, me } = ctx, a = (request.args) || {}, cl = catLookup(book);
  if (tool === 'month_summary') { const f = monthFigures(book, today, me); return { ok: true, data: { month: today.slice(0, 7), spent: r2(f.spent), income: r2(f.income), budget: r2(f.limit), left: r2(f.left), daysLeft: f.daysLeft } }; }
  if (tool === 'list_categories') { const f = monthFigures(book, today, me); return { ok: true, data: f.cats.map((c) => ({ name: c.name, budget: c.budget, spent: c.spent })) }; }
  if (tool === 'upcoming_bills') return { ok: true, data: coming(book, today, cl.name).filter((c) => c.kind === 'bill').map((c) => ({ name: c.name, amount: c.amount, due: c.date, paid: c.paid })) };
  if (tool === 'list_goals') return { ok: true, data: ((book.settings && book.settings.goals) || []).map((g) => ({ name: g.name, target: r2(g.target), saved: r2(g.saved), status: goalStatus(g, today).label || '' })) };
  const cat = String(a.category || '').toLowerCase(), r = search(book, { q: a.q || '', from: a.from || '', to: a.to || '' }, { limit: 200 });
  const rows = r.rows.filter((t) => !cat || cl.name(t._scope, t.categoryId).toLowerCase().includes(cat)).slice(0, 25);
  return { ok: true, data: rows.map((t) => ({ date: t.date, amount: r2(t.amount), type: t.type, note: t.note || '', category: cl.name(t._scope, t.categoryId) })) };
}
// What the client pushes to the server (adapter `assistant.sync`) for a grant: only its scopes, nothing else. The server answers the assistant's calls from this copy
// (so Budget does not have to be open) and deletes it when the grant ends or is revoked.
export function syncPayload(grant, ctx, now) {
  if (!live(grant, now)) return null; const out = { asOf: ctx.today, scopes: {} };
  for (const s of SCOPES) { if (!grant.scopes.includes(s.id)) continue;
    if (s.id === 'transactions') { const from = addDays(ctx.today, -90), rows = search(ctx.book, { from }, { limit: 300 }).rows, cl = catLookup(ctx.book); out.scopes.transactions = rows.map((t) => ({ date: t.date, amount: r2(t.amount), type: t.type, note: t.note || '', category: cl.name(t._scope, t.categoryId) })); }
    else out.scopes[s.id] = answer(grant, { tool: s.tools[0] }, ctx, now).data; }
  return out;
}
