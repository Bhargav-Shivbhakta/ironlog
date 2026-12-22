// Groups with anyone (a trip, a flat): people by name, spending in any currency, who pays whom with the fewest payments. The list is the person's own;
// nobody in a group needs an account. Money is counted in whole minor units of the group's currency. group = {id, name, currency, people:[{id, name}],
// expenses:[{id, what, amount, currency, rate, payer, among:[personId], date}], payments:[{id, from, to, amount, date}]}. rate = group currency for 1 of `currency`.
import { toMinor, fromMinor, splitEqual } from './split.js';

export const inGroup = (e, cur) => (e.currency && e.currency !== cur ? toMinor(e.amount * e.rate, cur) : toMinor(e.amount, cur));
// minor units each person is up (+, is owed) or down (-, owes)
export function balances(g) {
  const b = Object.fromEntries(g.people.map((p) => [p.id, 0]));
  for (const e of g.expenses || []) { const total = inGroup(e, g.currency), among = e.among && e.among.length ? e.among : g.people.map((p) => p.id), parts = splitEqual(total, among.length); b[e.payer] += total; among.forEach((id, i) => { b[id] -= parts[i]; }); }
  for (const p of g.payments || []) { const v = toMinor(p.amount, g.currency); b[p.from] += v; b[p.to] -= v; }
  return b;
}
// simplified debts: the biggest debtor pays the biggest creditor until everyone is even (at most people - 1 payments)
export function transfers(g) {
  const b = Object.entries(balances(g)), owe = b.filter(([, v]) => v < 0).map(([id, v]) => [id, -v]), due = b.filter(([, v]) => v > 0).map((x) => [...x]), out = [];
  const by = (a, c) => c[1] - a[1] || a[0].localeCompare(c[0]);
  while (owe.length && due.length) { owe.sort(by); due.sort(by); const v = Math.min(owe[0][1], due[0][1]); out.push({ from: owe[0][0], to: due[0][0], amount: fromMinor(v, g.currency) }); owe[0][1] -= v; due[0][1] -= v; if (!owe[0][1]) owe.shift(); if (!due[0][1]) due.shift(); }
  return out;
}
export function makeGroup({ id, name, currency, people }) {
  const names = [...new Set(String(people || '').split(/[,\n]/).map((s) => s.trim()).filter(Boolean))].slice(0, 30);
  if (!String(name || '').trim()) return { error: 'Name the group' };
  if (names.length < 2) return { error: 'Add at least two names, separated by commas' };
  return { group: { id, name: name.trim().slice(0, 40), currency, people: names.map((n, i) => ({ id: 'p' + i, name: n.slice(0, 30) })), expenses: [], payments: [] } };
}
// -> {expense} | {error}
export function makeExpense(g, f, { id, date }) {
  const amount = Math.round(parseFloat(String(f.amount || '').replace(/[^0-9.]/g, '')) * 100) / 100, currency = f.currency || g.currency, rate = currency === g.currency ? 1 : parseFloat(f.rate);
  if (!(amount > 0)) return { error: 'Enter an amount' };
  if (!(rate > 0)) return { error: `Type what 1 ${currency} is in ${g.currency}` };
  const among = (f.among || []).filter((x) => g.people.some((p) => p.id === x)); if (!among.length) return { error: 'Pick who shares it' };
  return { expense: { id, what: String(f.what || '').trim().slice(0, 60) || 'Spending', amount, currency, rate, payer: g.people.some((p) => p.id === f.payer) ? f.payer : g.people[0].id, among, date } };
}
export function summary(g, fmt) {
  const nm = (id) => (g.people.find((p) => p.id === id) || {}).name, t = transfers(g);
  return `${g.name}: ` + (t.length ? t.map((x) => `${nm(x.from)} pays ${nm(x.to)} ${fmt(x.amount, g.currency)}`).join('; ') : 'all even');
}
