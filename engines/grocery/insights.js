// Grocery insight cards (analytics-ten.md 3.7: "Dairy is where most of the money goes"). Plain advice first; numbers behind "Why?". Same shape as engines/insights/defs.
import { RULES as R0 } from '../insights/config.js';
import { plural } from '../insights/wording.js';
import { sectionOf } from './aisle.js';
import { itemCategory, itemName } from './lines.js';
import { round } from './units.js';
import { cheaperElsewhere } from './pricebook.js';

export const RULES = { spend: { minTrips: 2, share: 0.3, weeks: 4 }, budget: { minTrips: 2 }, waste: { days: 28 }, useFirst: { days: 3 } };
const KINDS = [{ key: 'spend', kinds: ['shopLines', 'products'] }];
const ex = (id, topic, question, inputs) => ({ id, app: 'grocery', topic, question, inputs, privacy: { partner: 'view' }, min: R0 });
const usd = (n) => '$' + (n % 1 ? n.toFixed(2) : n.toFixed(0));

export const G1 = { ...ex('G1', 'Spending', 'Where does the money go?', KINDS),
  measure(d) {
    const sp = d.spend; if (!sp || sp.trips < RULES.spend.minTrips) return { needs: 'Finish ' + plural(RULES.spend.minTrips - ((sp && sp.trips) || 0), 'more trip', 'more trips') };
    const rows = Object.entries(sp.byGroup).map(([name, amount]) => ({ name, amount: round(amount, 2) })).sort((a, b) => b.amount - a.amount), total = round(rows.reduce((s, r) => s + r.amount, 0), 2);
    if (!(total > 0)) return { needs: 'A trip with prices' }; return { n: sp.trips, rows, total, top: rows[0], share: rows[0].amount / total };
  },
  outcomes: [{ id: 'big', when: (f) => f.share >= RULES.spend.share, headline: (f) => f.top.name + ' takes most of the money.', support: 'Look at it first to save.', action: { id: 'grocery.priceBook', label: 'Open prices' } },
    { id: 'even', when: () => true, headline: 'Your spending is spread out.', support: 'No one group stands out.', action: { id: 'grocery.priceBook', label: 'Open prices' } }],
  why: (f) => ({ numbers: [{ label: f.top.name, value: usd(f.top.amount), app: 'grocery' }, { label: 'All groups', value: usd(f.total), app: 'grocery' }], tables: [{ title: 'Spent by group', cols: ['Group', 'Spent'], rows: f.rows.map((r) => [r.name, usd(r.amount)]) }], summary: 'Your last ' + plural(f.n, 'trip', 'trips') + ', by shelf group.', note: '' }),
  basis: (f) => 'From your last ' + plural(f.n, 'trip', 'trips') + '.' };
export const G2 = { ...ex('G2', 'Budget', 'Am I on budget?', [{ key: 'trips', kinds: ['shopWeeks', 'settings'] }]),
  measure(d) {
    const t = (d.trips || {}).list || []; if (t.length < R.budget.minTrips) return { needs: 'Finish ' + plural(R.budget.minTrips - t.length, 'more trip', 'more trips') };
    const under = t.filter((x) => x.actual <= d.trips.budget).length; return { n: t.length, under, over: t.length - under, budget: d.trips.budget, list: t };
  },
  outcomes: [{ id: 'good', when: (f) => f.under === f.n, headline: 'Every trip stayed under budget.', support: 'Keep the same list.', action: { id: 'grocery.openList', label: 'Open list' } },
    { id: 'mixed', when: (f) => f.under >= f.over, headline: (f) => 'Under budget on ' + f.under + ' of ' + f.n + ' trips.', support: 'Trim one thing to hold it.', action: { id: 'grocery.openList', label: 'Open list' } },
    { id: 'over', when: () => true, headline: 'Most trips ran over budget.', support: 'Take one item off next time.', action: { id: 'grocery.openList', label: 'Open list' } }],
  why: (f) => ({ numbers: [{ label: 'Trip budget', value: usd(f.budget), app: 'grocery' }], tables: [{ title: 'Recent trips', cols: ['Week', 'Spent'], rows: f.list.map((x) => ['Week ' + x.week, usd(x.actual)]) }], summary: f.under + ' of ' + f.n + ' trips were at or under ' + usd(f.budget) + '.', note: '' }),
  basis: (f) => 'From your last ' + plural(f.n, 'trip', 'trips') + '.' };
export const G3 = { ...ex('G3', 'Pantry', 'What should I use first?', [{ key: 'useFirst', kinds: ['pantry', 'products'] }]),
  measure(d) { const u = (d.useFirst || []).filter((x) => x.daysLeft <= RULES.useFirst.days); if (!u.length) return { needs: 'A use-by date on something' }; return { n: u.length, first: u[0], list: u }; },
  outcomes: [{ id: 'past', when: (f) => f.first.daysLeft < 0, headline: (f) => 'Check the ' + f.first.name.toLowerCase() + '.', support: 'Its date has passed. Check the pack.', action: { id: 'grocery.openPantry', label: 'Open pantry' } },
    { id: 'soon', when: () => true, headline: (f) => 'Use the ' + f.first.name.toLowerCase() + ' first.', support: (f) => (f.first.daysLeft === 0 ? 'Its date is today.' : 'Its date is in ' + plural(f.first.daysLeft, 'day', 'days') + '.'), action: { id: 'diet.planWith', label: 'Plan with it' } }],
  why: (f) => ({ numbers: [], tables: [{ title: 'Soonest first', cols: ['Item', 'Days'], rows: f.list.map((x) => [x.name, x.daysLeft]) }], summary: 'Dates are estimates. Check the pack.', note: '' }),
  basis: (f) => 'From ' + plural(f.n, 'item', 'items') + ' with a use-by date.', early: () => false };
export const G4 = { ...ex('G4', 'Prices', 'Is it cheaper elsewhere?', [{ key: 'cheaper', kinds: ['shopLines', 'products'] }]),
  measure(d) { const c = (d.cheaper || []).slice().sort((a, b) => b.save - a.save); if (!c.length) return { needs: 'Two buys of one item at two shops' }; return { n: c.length, top: c[0], list: c }; },
  outcomes: [{ id: 'cheaper', when: () => true, headline: (f) => f.top.name + ' costs less at ' + f.top.store + '.', support: (f) => 'About ' + usd(f.top.save) + ' less each time.', action: { id: 'grocery.openList', label: 'Open list' } }],
  why: (f) => ({ numbers: [{ label: 'Saving each', value: usd(f.top.save), app: 'grocery' }], tables: [{ title: 'Cheaper elsewhere', cols: ['Item', 'Shop', 'Saves'], rows: f.list.map((x) => [x.name, x.store, usd(x.save)]) }], summary: 'From your own receipts and ticks.', note: '' }),
  basis: (f) => 'From your own prices.' };
export const G5 = { ...ex('G5', 'Waste', 'What did I throw out?', [{ key: 'waste', kinds: ['pantryMoves', 'products'] }]),
  measure(d) { const w = d.waste; if (!w || !(w.total > 0)) return { needs: 'Nothing thrown out yet' }; return { total: w.total, items: w.items || [], n: (w.items || []).length }; },
  outcomes: [{ id: 'waste', when: () => true, headline: (f) => 'You threw out ' + usd(f.total) + ' of food.', support: 'Buy a little less of these.', action: { id: 'grocery.openPantry', label: 'Open pantry' } }],
  why: (f) => ({ numbers: [{ label: 'Thrown out, 4 weeks', value: usd(f.total), app: 'grocery' }], tables: [{ title: 'What went', cols: ['Item', 'Value'], rows: f.items.map((x) => [x.name, usd(x.value)]) }], summary: 'Counted when expired stock is thrown out.', note: '' }),
  basis: () => 'From the last 4 weeks.', early: () => false };
const R = RULES;
export const GROCERY = [G1, G2, G3, G4, G5];

// the data the cards read, from the engine
export async function insightData(g) {
  const products = await g.products(), weeks = await g.weeks(), s = await g.settings(), from = (await import('../time/civil.js')).addDays(g.today(), -7 * RULES.spend.weeks), all = await g.boughtSince((await import('../time/civil.js')).addDays(from, -7));
  const done = weeks.filter((w) => w.completed && w.record).sort((a, b) => a.week - b.week), recent = done.filter((w) => (w.completedAt || w.record.date) >= from), byGroup = {};
  for (const x of all.filter((l) => recent.some((w) => w.week === l.week) && (l.purchasedQty || 0) > 0)) { const grp = sectionOf(itemCategory(x, products)); byGroup[grp] = (byGroup[grp] || 0) + x.purchasedQty * (x.actualPrice ?? x.unitPrice ?? 0); }
  const book = await g.priceBook(), cheaper = [];
  for (const p of products) { const c = cheaperElsewhere(book, p.id, p.store); if (c) cheaper.push({ name: p.name, ...c }); }
  return { spend: { trips: recent.length, byGroup }, trips: { budget: s.weeklyBudget, list: done.slice(-4).map((w) => ({ week: w.week, actual: w.record.actual })) },
    useFirst: (await g.useFirst(RULES.useFirst.days)).map((x) => ({ name: x.product.name, daysLeft: x.daysLeft })), cheaper, waste: { total: await g.wasteTotal(RULES.waste.days), items: (await g.moves()).filter((m) => m.reason === 'waste').map((m) => ({ name: (products.find((p) => p.id === m.productId) || {}).name || 'Item', value: m.value || 0 })) }, book };
}
