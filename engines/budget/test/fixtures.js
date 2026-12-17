// Made-up books for the golden tests (random but seeded; no real data).
import { rng } from './live.js';
import { addDays, keyOf, dim } from '../dates.js';

const pick = (r, a) => a[Math.floor(r() * a.length)];
export function randomBook(seed, today) {
  const r = rng(seed), id = (p, i) => `${p}${seed}-${i}`, y = +today.slice(0, 4), m = +today.slice(5, 7);
  const near = (spread) => addDays(today, Math.floor((r() - 0.4) * spread));
  const cats = (sc) => Array.from({ length: 4 + Math.floor(r() * 3) }, (_, i) => ({ id: id(sc + 'c', i), name: pick(r, ['Groceries', 'Dining out', 'Transport', 'Fun', 'Health', 'Rent', 'Home']) + i, budget: r() < 0.25 ? 0 : Math.round(r() * 600), color: '#112233' }));
  const book = { personal: { categories: cats('p') }, shared: { categories: cats('s') }, prefs: { acct: {} } };
  for (const sc of ['personal', 'shared']) {
    const cs = book[sc].categories;
    book[sc].transactions = Array.from({ length: 12 + Math.floor(r() * 25) }, (_, i) => {
      const exp = r() < 0.85, amt = Math.round(r() * 20000) / 100 + 1, sh = sc === 'shared' && exp, split = r() < 0.7 ? 'half' : 'exact';
      const t = { id: id(sc + 't', i), amount: amt, type: exp ? 'expense' : 'income', categoryId: pick(r, cs).id, who: sc === 'shared' ? pick(r, ['Bhargav', 'Anusha']) : null, date: addDays(today, -Math.floor(r() * 75)), note: pick(r, ['', 'Lunch', 'Weekly shop', 'Bus', 'Coffee']), createdAt: 1000 + Math.floor(r() * 5000) };
      if (sh) { t.splitMethod = split; t.owedAmount = split === 'exact' ? Math.round(amt * r() * 100) / 100 : Math.round(amt / 2 * 100) / 100; t.settled = r() < 0.4; }
      return t;
    });
    book[sc].bills = Array.from({ length: Math.floor(r() * 5) }, (_, i) => { const monthly = r() < 0.6, b = { id: id(sc + 'b', i), name: 'Bill' + i, amount: Math.round(r() * 20000) / 100, categoryId: pick(r, cs).id, dueDay: 1 + Math.floor(r() * 31), freq: monthly ? 'monthly' : pick(r, ['quarterly', 'semiannual', 'yearly']), nextDue: null, auto: r() < 0.3 };
      if (!monthly) { b.nextDue = near(120); b.dueDay = +b.nextDue.slice(8); } else if (r() < 0.35) b.lastLoggedMonth = today.slice(0, 7); else b.lastLoggedMonth = null; return b; });
    book[sc].debts = Array.from({ length: Math.floor(r() * 3) }, (_, i) => ({ id: id(sc + 'd', i), name: 'Debt' + i, balance: Math.round(r() * 900000) / 100, apr: Math.round(r() * 2500) / 100, min: r() < 0.2 ? 0 : Math.round(r() * 30000) / 100, dueDay: r() < 0.15 ? null : 1 + Math.floor(r() * 31), strategy: 'Avalanche' }));
    book[sc].accounts = Array.from({ length: Math.floor(r() * 4) }, (_, i) => ({ id: id(sc + 'a', i), name: 'Acct' + i, type: pick(r, ['Checking', 'Savings', 'HYSA', 'CD', 'Credit card', 'Loan', 'Investment']), balance: Math.round(r() * 1000000) / 100, apy: Math.round(r() * 500) / 100, compound: pick(r, [1, 4, 12, 365]), term: r() < 0.5 ? 0 : 6 * (1 + Math.floor(r() * 8)), maturity: r() < 0.6 ? near(100) : '' }));
    book[sc].investments = Array.from({ length: Math.floor(r() * 3) }, (_, i) => ({ id: id(sc + 'i', i), name: 'Fund' + i, basis: r() < 0.2 ? 0 : Math.round(r() * 500000) / 100, value: Math.round(r() * 600000) / 100 }));
    book[sc].income = Array.from({ length: Math.floor(r() * 3) }, (_, i) => ({ id: id(sc + 'n', i), name: 'Pay' + i, amount: Math.round(r() * 300000) / 100, frequency: pick(r, ['Monthly', 'Biweekly', 'Weekly', 'One-time']), nextDate: near(80) }));
    book[sc].recurring = Array.from({ length: Math.floor(r() * 4) }, (_, i) => ({ id: id(sc + 'r', i), amount: Math.round(r() * 8000) / 100 + 1, type: r() < 0.8 ? 'expense' : 'income', categoryId: pick(r, cs).id, who: sc === 'shared' ? pick(r, ['Bhargav', 'Anusha']) : null, note: 'Rep' + i,
      splitMethod: sc === 'shared' ? pick(r, ['half', 'exact']) : null, owedAmount: 5, freq: pick(r, ['weekly', 'biweekly', 'monthly', 'yearly']), startDate: addDays(today, -Math.floor(r() * 200)), endDate: r() < 0.2 ? addDays(today, 30) : '', nextIndex: Math.floor(r() * 3), paused: r() < 0.15 }));
  }
  book.personal.accounts.forEach((a) => { if (r() < 0.3) book.prefs.acct[a.id] = r() < 0.5; });
  return book;
}
// dates that stress the calendar: month ends, leap day, year end, short months
export const TODAYS = ['2026-01-31', '2026-02-28', '2024-02-29', '2026-03-01', '2026-04-30', '2026-06-15', '2026-07-31', '2026-10-31', '2026-12-17', '2026-12-31', '2027-01-01', '2028-02-29'];
export { rng, keyOf, dim };
