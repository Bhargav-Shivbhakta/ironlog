// Budget's automations (docs/architecture/17-automations-2.md). Each rule: an id, a plain title, its mode (Do it / Ask me / Off) and ONE Undo.
// The Automations engine does not exist yet, so this file holds the Budget rules in the shape that engine will load (AU-10: one rule = plan() + run() + undo()).
//   plan(event, ctx)  -> null (does not apply) or {note, ...what it would do}  (pure)
//   run(plan, ctx)    -> {undo(): Promise}                                       (writes through the Budget engine / injected services)
// Money rules (AUT-011, AUT-036) are Do it for the two owners and Ask me for new users (CEO, 2026-12-16, Q-3). They always show the amount and are one Undo away.
import { addDays } from './dates.js';
import { fmtMoney } from './core.js';
import { status as billStatus, dueDate, daysAway } from './bills.js';

export const MODES = ['do', 'ask', 'off'];
export const MODE_LABEL = { do: 'Do it', ask: 'Ask me', off: 'Off' };
// default per rule: {owner, user}; `ask` only rules cannot be Do (AI-backed or advice)
export const RULES = [
  { id: 'AUT-010', title: 'Bill due soon: add a "Pay …" task and reminder', parity: 'bills', default: { owner: 'do', user: 'do' }, modes: MODES, money: false },
  { id: 'AUT-011', title: 'Bill task ticked: mark the bill paid and log the expense', parity: 'billpay', default: { owner: 'do', user: 'ask' }, modes: MODES, money: true },
  { id: 'AUT-036', title: 'Grocery trip finished: log the spending', parity: 'tripexp', default: { owner: 'do', user: 'ask' }, modes: MODES, money: true },
  { id: 'AUT-017', title: 'Evening: remind me of overdue bills', parity: 'nudges', default: { owner: 'do', user: 'do' }, modes: MODES, money: false },
  { id: 'AUT-B01', title: 'Log repeating items and auto-pay bills on their date', parity: 'recurring + bill "auto"', default: { owner: 'do', user: 'do' }, modes: MODES, money: true },
  { id: 'AUT-B02', title: 'Find repeats in my spending (subscriptions)', parity: null, default: { owner: 'ask', user: 'ask' }, modes: ['ask', 'off'], money: false },
  { id: 'AUT-B03', title: 'Pace alert: warn me before I pass the limit', parity: null, default: { owner: 'do', user: 'do' }, modes: MODES, money: false },
  { id: 'AUT-B04', title: 'Teach the categoriser from my corrections', parity: null, default: { owner: 'do', user: 'do' }, modes: MODES, money: false },
];
export const SHOW_RULES = [{ id: 'AUT-021', title: 'Show bills in Today and Schedule', default: 'on' }];   // display only: On / Off
export const rule = (id) => RULES.find((r) => r.id === id);
// the mode in force: the person's choice, else the default for owners / new users; a rule never runs in a mode it does not offer
export function modeFor(id, settings = {}, { ownerHousehold = false } = {}) {
  const r = rule(id); if (!r) return 'off';
  if (settings.master === false) return 'off';
  const m = settings.modes && settings.modes[id], def = ownerHousehold ? r.default.owner : r.default.user;
  return r.modes.includes(m) ? m : def;
}
// ---- the rules: plan (pure) and the shared runner ----
const day = (ev) => ev.today;
// AUT-010: bill unpaid and due within N days (3): a task with the amount and category, reminder 09:00 that day
export function planBillTask({ bill, scope, today }, { days = 3 } = {}) {
  if (billStatus(bill, today) === 'paid' || daysAway(bill, today) > days) return null;
  const due = dueDate(bill, today);
  return { note: `Pay ${bill.name}`, task: { title: 'Pay ' + bill.name, amount: Number(bill.amount) || 0, categoryId: bill.categoryId, due, remindAt: due + 'T09:00', tag: 'from Budget', auto: { key: `bill:${scope}:${bill.id}:${due.slice(0, 7)}`, scope, billId: bill.id } } };
}
// AUT-011: the bill task was ticked: still unpaid, and the bill is yours or the household's (never the partner's personal one, AU-6)
export function planBillPaid({ bill, scope, owner, me, today }) {
  if (!bill || billStatus(bill, today) === 'paid') return null;
  if (scope === 'personal' && owner && owner !== me) return null;
  return { note: `${bill.name} paid, ${fmtMoney(bill.amount)} logged`, scope, billId: bill.id, amount: Number(bill.amount) || 0 };
}
// AUT-036: a trip finished: one grocery expense per week, shared or mine, split half unless set
export function planTripSpend({ week, total, scope = 'shared', category, existing = [] }) {
  if (!(total > 0) || !category) return null;
  if (existing.some((t) => t.tripWeek === week)) return null;                       // once per trip (G-5)
  return { note: `Groceries ${fmtMoney(total)} logged from the trip`, scope, txn: { amount: total, categoryId: category.id, note: 'Groceries (trip)', tripWeek: week, source: 'grocery' } };
}
// AUT-017: 20:00: overdue bills, always (read only)
export function planEvening(book, today, scopedBills) {
  const late = scopedBills.filter((b) => billStatus(b, today) === 'overdue');
  return late.length ? { note: late.length === 1 ? `${late[0].name} is overdue` : `${late.length} bills are overdue`, bills: late.map((b) => ({ scope: b._scope, id: b.id, name: b.name })) } : null;
}
// AUT-021 (Show): bills as agenda items for Today and Schedule; nothing is copied
export function agendaItems(billsScoped, from, to, today) {
  return billsScoped.map((b) => ({ date: dueDate(b, today), title: b.name, amount: Number(b.amount) || 0, paid: billStatus(b, today) === 'paid', app: 'budget', ref: { scope: b._scope, id: b.id } })).filter((x) => x.date >= from && x.date <= to).sort((a, b) => a.date.localeCompare(b.date));
}
// The runner. ctx: {settings, ownerHousehold, ledger (Set of "rule|ref|date" the person undid today, AU-5), notify(note, undo)}
// Returns {state:'off'|'skipped'|'done'|'proposed', note, undo?, accept?}
export async function dispatch(ruleId, plan, ctx, run) {
  const mode = ctx.mode || modeFor(ruleId, ctx.settings, ctx);          // ctx.mode: the shared automations engine's (LAUNCH A16), where it has the rule
  if (mode === 'off') return { state: 'off' };
  if (!plan) return { state: 'skipped' };
  const ref = plan.ref || plan.note, lk = `${ruleId}|${ref}|${ctx.today}`;
  if (ctx.ledger && ctx.ledger.has(lk)) return { state: 'skipped', note: 'You undid this today' };
  const go = async () => { const r = await run(plan); const undo = async () => { await r.undo(); ctx.ledger && ctx.ledger.add(lk); }; return { undo }; };
  if (mode === 'ask') return { state: 'proposed', note: plan.note, accept: async () => { const r = await go(); return { state: 'done', note: plan.note, undo: r.undo }; } };
  const r = await go(); return { state: 'done', note: plan.note, undo: r.undo };
}
export { day, addDays };
