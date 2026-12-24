// Made-up sample data for the dev build and the tests (no real person's data). Shapes as design/widgets/budget.html's sample.
import { addDays } from '../../engines/time/civil.js';
export const SAMPLE_PEOPLE = { me: 'alex', partner: 'sam', members: [{ uid: 'alex', displayName: 'Alex' }, { uid: 'sam', displayName: 'Sam' }, { uid: 'priya', displayName: 'Priya' }] };   // made up
export async function seedSample({ engine }, today) {
  const E = engine, cat = {}; const d = (n) => addDays(today, n);
  for (const [name, budget, color] of [['Groceries', 600, '#AD7B20'], ['Eating out', 200, '#2A78D6'], ['Transport', 160, '#A8517A'], ['Home', 700, '#2F7C5A'], ['Fun', 200, '#B8493F'], ['Health', 140, '#7A5817']]) {
    cat[name] = (await E.put('categories', 'personal', { name, budget, color })).id; await E.put('categories', 'shared', { name, budget: 0, color });
  }
  const sh = {}; for (const c of (await E.book()).shared.categories) sh[c.name] = c.id;
  const T = (scope, name, amount, date, o = {}) => E.mk(scope, 'transactions', { amount, type: 'expense', categoryId: (scope === 'shared' ? sh : cat)[name], who: scope === 'shared' ? o.who : null, note: o.note || name, date, createdAt: 1000 + (o.t || 0), splitMethod: scope === 'shared' ? 'shares' : null, owedAmount: scope === 'shared' ? Math.round((amount - amount / 3) * 100) / 100 : null, ...(scope === 'shared' ? { shares: { alex: Math.round(amount / 3 * 100) / 100, sam: Math.round(amount / 3 * 100) / 100, priya: Math.round((amount - 2 * Math.round(amount / 3 * 100) / 100) * 100) / 100 } } : {}), settled: scope === 'shared' ? false : undefined, ...(o.x || {}) });
  await T('personal', 'Groceries', 312, d(-9), { note: 'Market and shops' }); await T('personal', 'Eating out', 150, d(-8)); await T('personal', 'Transport', 96, d(-7)); await T('personal', 'Home', 240, d(-6)); await T('personal', 'Fun', 80, d(-6)); await T('personal', 'Health', 60, d(-5));
  await T('personal', 'Transport', 32, d(-1), { note: 'Bus pass', t: 3 }); await T('personal', 'Eating out', 4.5, d(0), { note: 'Coffee', t: 9 });
  await T('shared', 'Groceries', 64.4, d(0), { note: 'Weekly shop', who: 'sam', t: 8 }); await T('shared', 'Eating out', 58, d(-5), { note: 'Dinner out', who: 'alex', t: 2, three: true }); await T('shared', 'Transport', 40, d(-5), { note: 'Taxi home', who: 'alex', t: 1 });
  await E.mk('personal', 'transactions', { amount: 2100, type: 'income', categoryId: 'inc-paycheck', who: null, note: 'Salary', date: d(-16), createdAt: 500 });
  await E.put('accounts', 'personal', { name: 'Checking', type: 'Checking', balance: 1840 });
  await E.put('bills', 'personal', { name: 'Internet', amount: 40, categoryId: cat.Home, dueDay: +d(-1).slice(8), freq: 'monthly', nextDue: null, auto: false, lastLoggedMonth: d(0).slice(0, 7) });
  await E.put('bills', 'personal', { name: 'Electricity', amount: 64, categoryId: cat.Home, dueDay: +d(1).slice(8), freq: 'monthly', nextDue: null, auto: false, lastLoggedMonth: null });
  await E.put('bills', 'personal', { name: 'Car insurance', amount: 480, categoryId: cat.Transport || cat.Home, dueDay: null, freq: 'yearly', nextDue: d(130), auto: false, lastLoggedMonth: null });   // a yearly bill: Plan the budget sets money aside for it
  await E.put('recurring', 'personal', { amount: 25, type: 'expense', categoryId: cat.Health, who: null, note: 'Gym', freq: 'monthly', startDate: d(10), endDate: '', nextIndex: 0, paused: false, createdAt: 600 });
  // four more repeats, all starting later, so the Bills tab has more than fit at once
  for (const [k, [note, amount]] of [['Phone', 30], ['Music', 11], ['Insurance', 52], ['Cleaner', 40]].entries()) await E.put('recurring', 'personal', { amount, type: 'expense', categoryId: cat.Home, who: null, note, freq: 'monthly', startDate: d(12 + 2 * k), endDate: '', nextIndex: 0, paused: false, createdAt: 601 + k });
  await E.put('debts', 'personal', { name: 'Card', balance: 900, apr: 19, min: 35, dueDay: +d(11).slice(8) });
  await E.put('income', 'personal', { name: 'Payday', amount: 2100, frequency: 'Monthly', nextDate: d(14) });
  // earlier months, so History, Reviews and Net worth have something to show (made up)
  const names = Object.keys(cat), notes = { Groceries: 'Market and shops', 'Eating out': 'Dinner out', Transport: 'Bus pass', Home: 'Hardware store', Fun: 'Cinema', Health: 'Pharmacy' };
  for (let k = 1; k <= 3; k++) for (let j = 0; j < names.length; j++) await T('personal', names[j], 245 + ((k * 37 + j * 53) % 140), d(-30 * k - j * 3 - 2), { note: notes[names[j]], t: 1 });
  for (let k = 1; k <= 3; k++) await E.mk('personal', 'transactions', { amount: 2100, type: 'income', categoryId: 'inc-paycheck', who: null, note: 'Salary', date: d(-30 * k - 16), createdAt: 400 });
  await E.put('investments', 'personal', { name: 'Index fund', basis: 3000, value: 3400 });
  // one logged change with the same values (nothing moves), so Recent changes has an entry to show and undo
  { const t = (await E.book()).personal.transactions.find((x) => x.note === 'Coffee'); if (t && E.editTxn) await E.editTxn('personal', t.id, { amount: String(t.amount), scope: 'personal', type: t.type, categoryId: t.categoryId, note: t.note, date: t.date }); }
  const h = {}; [[5, 3900], [4, 4150], [3, 4300], [2, 4620], [1, 4890]].forEach(([k, net]) => { h[addDays(today, -30 * k).slice(0, 7)] = { date: addDays(today, -30 * k), accounts: net - 3000, invest: 3000, debt: 900, net }; });
  await E.settings({ splitUsual: { Groceries: { alex: 50, sam: 30, priya: 20 } }, goals: [{ id: 'g-trip', name: 'Holiday', target: 1200, saved: 700, due: addDays(today, 120), startDate: addDays(today, -120), contributions: [{ date: addDays(today, -60), amount: 700 }] }], netWorth: h, payHandles: { sam: { venmo: 'sam-demo' } } });
}
