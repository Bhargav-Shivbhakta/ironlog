// History, budget and overview numbers. Ported from apps/grocery.html (renderHistory, renderBudget, renderOverview, refreshHistoryRecord, filterHistory).
import { weekLabel, cycleOf, cycleLength } from './cycle.js';
import { plannedCost, actualCost, remaining, openQty, isBought, itemName, itemStore } from './lines.js';
import { num } from './units.js';

export const history = (weeks) => weeks.filter((w) => w.record).map((w) => ({ week: w.week, ...w.record })).sort((a, b) => b.week - a.week);
export function historyFilter(list, f) {
  f = String(f || '').trim().toLowerCase(); if (!f) return list;
  return list.filter((h) => weekLabel(h.week).toLowerCase().includes(f) || h.date.includes(f) || h.lines.some((x) => (x.name || '').toLowerCase().includes(f)));
}
export function historyMetrics(list) {
  const total = list.reduce((s, h) => s + (h.actual || 0), 0);
  return { trips: list.length, total, average: list.length ? total / list.length : 0 };
}
// the eight-week cycle the current week is in. linesOf(w) gives the lines of a week (generated when not saved yet).
export function budgetSummary({ today, startDate, weeklyBudget, currentWeek, linesOf, products }) {
  const L = cycleLength(), c = cycleOf(currentWeek), start = (c - 1) * L + 1, weeks = Array.from({ length: L }, (_, i) => start + i);
  const rows = weeks.map((w) => ({ week: w, planned: plannedCost(linesOf(w), products), actual: actualCost(linesOf(w)) }));
  const planned = rows.reduce((s, r) => s + r.planned, 0), actual = rows.reduce((s, r) => s + r.actual, 0);
  return { cycleBudget: weeklyBudget * L, planned, actual, remaining: weeklyBudget * L - actual, rows: rows.map((r) => ({ ...r, pct: Math.min(100, r.actual / (r.planned || 1) * 100) })) };
}
export const setBudget = (v) => num(v) || 150;
// the recent purchases log: bought lines, newest first, top 20
export function recentPurchases(lines, products) {
  return lines.filter((x) => (x.purchasedQty || 0) > 0 && x.boughtAt).map((x) => ({ key: x.week + ':' + x.id, week: x.week, name: itemName(x, products), qty: x.purchasedQty, unitPrice: x.actualPrice ?? x.unitPrice, date: x.boughtAt }))
    .sort((a, b) => b.date.localeCompare(a.date)).slice(0, 20);
}
export function overview({ lines, products, today, nextWeeks }) {
  const total = lines.length, bought = lines.filter(isBought).length, remain = lines.reduce((s, x) => s + remaining(x), 0), spent = actualCost(lines);
  return { total, bought, remain, spent, allDone: remain === 0, upcoming: nextWeeks.map((n) => ({ week: n.week, big: n.lines.filter((x) => (x.unitPrice || 0) >= 20).map((x) => itemName(x, products)).slice(0, 2) })) };
}
export { openQty, itemStore };
