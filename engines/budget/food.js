// Food limit and daily food allowance (budget-ten #3, Must; the CEO's "$ a day" slider that Diet reads).
// Budget owns the number; Diet shows its planned cost against it. Food = the categories the person marks as food (default: groceries and eating out).
import { dim } from './dates.js';
import { catParts } from './core.js';
const n = (v) => Number(v) || 0;
export const isFoodName = (name) => /grocer|dining|eating|restaurant|food|takeaway|cafe/i.test(name || '');
export const defaultFoodCats = (cats) => cats.filter((c) => isFoodName(c.name)).map((c) => c.id);
// spent on food this month (your share only), from transactions already filtered to this month's expenses
export const foodSpent = (txns, foodIds, share = (t) => n(t.amount)) => txns.filter((t) => t.type === 'expense' && catParts(t).some((p) => foodIds.indexOf(p.categoryId) >= 0)).reduce((s, t) => { const tot = n(t.amount), f = catParts(t).reduce((a, p) => a + (foodIds.indexOf(p.categoryId) >= 0 ? n(p.amount) : 0), 0); return s + (tot ? share(t) * f / tot : 0); }, 0);
// limit: money for the month; planned: what Diet's plan and trips still to come will cost (default 0)
export function allowance({ limit, spent, planned = 0, today }) {
  const y = +today.slice(0, 4), m = +today.slice(5, 7), day = +today.slice(8), days = dim(y, m), daysLeft = days - day + 1;
  const left = n(limit) - n(spent) - n(planned), perDay = daysLeft > 0 ? left / daysLeft : 0;
  return { left, daysLeft, perDay: Math.round(perDay * 100) / 100, todayLeft: Math.round(perDay * 100) / 100, over: left < 0, dayLimit: Math.round(n(limit) / days * 100) / 100, state: left < 0 ? 'over' : perDay >= n(limit) / days * 0.9 ? 'ok' : 'tight' };
}
// the "$ a day" slider in Diet maps to a monthly limit for the current month
export const limitFromPerDay = (perDay, today) => Math.round(n(perDay) * dim(+today.slice(0, 4), +today.slice(5, 7)) * 100) / 100;
