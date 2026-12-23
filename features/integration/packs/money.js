// The rules that move bills, trips and stock between Budget, Grocery and To-Do. Each rule is plain: plan() says what it would do (shown in Ask mode too),
// apply() does it through the adapters, undo() reverses exactly that. Default modes follow 17-automations-2 (money asks first for a new user, Q-3).
const rule = (o) => ({ kind: 'do', default: 'do', ...o });

export function moneyRules(h) {
  const TASK_TAG = { budget: 'from Budget', grocery: 'from Grocery', pantry: 'from Pantry' };
  return [
    // AUT-010: a bill due soon becomes a "Pay" task (once per bill); it ticks itself when the bill is paid (AUT-010p)
    rule({ id: 'AUT-010', app: 'budget', title: 'Bill due soon: add a "Pay …" task', when: ['bill.due'], time: true, needs: ['budget', 'todo'],
      input: (e) => (e.data && e.data.billId ? { billId: e.data.billId } : { all: true }),
      async plan(i, ctx) {
        const b = await ctx.a('budget'), t = await ctx.a('todo'); const bills = i.billId ? [await b.bill(i.billId)].filter(Boolean) : await b.billsDue(3), todo = [];
        for (const x of bills) if (!x.paid && !(await t.find('budget', x.id))) todo.push(x);
        return todo.length ? { ref: todo.map((x) => x.id).join(','), text: 'Pay task: ' + todo.map((x) => x.name).join(', '), data: { bills: todo } } : null;
      },
      async apply({ bills }, ctx) { const t = await ctx.a('todo'), made = []; for (const x of bills) made.push((await t.add({ title: 'Pay ' + x.name, due: x.due, tag: TASK_TAG.budget, from: { app: 'budget', ref: x.id, amount: x.amount } })).id); return made; },
      async undo(ids, ctx) { const t = await ctx.a('todo'); for (const id of ids) await t.remove(id); } }),
    // a paid bill closes its "Pay" task
    rule({ id: 'AUT-010p', app: 'budget', title: 'Bill paid: close its task', when: ['bill.paid'], needs: ['budget', 'todo'], input: (e) => ({ billId: e.data.billId }),
      async plan({ billId }, ctx) { const t = await (await ctx.a('todo')).find('budget', billId); return t && !t.done ? { ref: billId, text: 'Task closed: ' + t.title, data: { id: t.id } } : null; },
      apply: async ({ id }, ctx) => { await (await ctx.a('todo')).tick(id, true); return id; }, undo: async (id, ctx) => { await (await ctx.a('todo')).tick(id, false); } }),
    // AUT-011: ticking the "Pay" task pays the bill and logs the expense (one Undo); money, so a new user is asked first
    rule({ id: 'AUT-011', app: 'budget', title: 'Bill task ticked: mark the bill paid and log the expense', when: ['task.done'], needs: ['budget', 'todo'], default: 'ask', input: (e) => ({ ref: e.data.ref }),
      async plan({ ref }, ctx) {
        const t = await ctx.a('todo'), eng = await h.engine('todo'), task = eng.byId(ref); if (!task || !task.from || task.from.app !== 'budget') return null;
        const bill = await (await ctx.a('budget')).bill(task.from.ref); if (!bill || bill.paid) return null; return { ref: bill.id, text: 'Pay ' + bill.name + ' ' + bill.amount, data: { billId: bill.id } };
      },
      async apply({ billId }, ctx) { const r = await (await ctx.a('budget')).pay(billId); if (!r.ok) throw new Error(r.message || 'Not paid'); return r.undo; },
      undo: async (undo) => { if (undo) await undo(); } }),
    // AUT-012 (the evening before) and its close: the trip's items left, by store, as one task
    rule({ id: 'AUT-012', app: 'grocery', title: 'Grocery trip: one task with the items left', when: ['shop.lineAdded'], time: true, needs: ['grocery', 'todo'], input: () => ({}),
      async plan(_, ctx) { const g = await ctx.a('grocery'), t = await ctx.a('todo'), trip = await g.trip(), n = trip.stores.reduce((s, x) => s + x.items.length, 0); if (!n || await t.find('grocery', trip.id)) return null; return { ref: trip.id, text: 'Trip task: ' + n + ' items', data: { trip } }; },
      async apply({ trip }, ctx) { const t = await ctx.a('todo'); return (await t.add({ title: 'Grocery trip', due: h.today(), tag: TASK_TAG.grocery, items: trip.stores.flatMap((s) => s.items.map((x) => x + ' · ' + s.name)), from: { app: 'grocery', ref: trip.id } })).id; },
      undo: async (id, ctx) => { await (await ctx.a('todo')).remove(id); } }),
    rule({ id: 'AUT-012d', app: 'grocery', title: 'Trip done: close its task', when: ['shop.weekCompleted'], needs: ['grocery', 'todo'], input: (e) => ({ week: e.data.week }),
      async plan({ week }, ctx) { const t = await (await ctx.a('todo')).find('grocery', 'trip:' + week); return t && !t.done ? { ref: 'trip:' + week, text: 'Trip task closed', data: { id: t.id } } : null; },
      apply: async ({ id }, ctx) => { await (await ctx.a('todo')).tick(id, true); return id; }, undo: async (id, ctx) => { await (await ctx.a('todo')).tick(id, false); } }),
    // AUT-031: running low goes on this week's list (asks); AUT-032: one "Restock" task (off unless chosen, so there is one place to look)
    rule({ id: 'AUT-031', app: 'grocery', title: 'Running low goes on this week\u2019s list', when: ['stock.low'], needs: ['grocery'], default: 'ask', input: () => ({}),
      async plan(_, ctx) { const g = await ctx.a('grocery'), low = await g.lowStock(); return low.length ? { ref: 'low:' + low.map((p) => p.id).sort().join(','), text: 'Running low: ' + low.map((p) => p.name).join(', '), data: { names: low.map((p) => p.name), ids: low.map((p) => p.id) } } : null; },
      async apply({ ids }, ctx) { const g = await ctx.a('grocery'), r = await g.addLow(); void ids; return r.undo; }, undo: async (u) => { if (u) await u(); } }),
    rule({ id: 'AUT-032', app: 'grocery', title: 'Running low makes one "Restock" task', when: ['stock.low'], needs: ['grocery', 'todo'], default: 'off', input: (e) => ({ productId: e.data.productId }),
      async plan({ productId }, ctx) { const names = await (await ctx.a('grocery')).pantryNames([productId]); return names.length ? { ref: 'restock:' + productId, text: 'Restock task: ' + names.join(', '), data: { names, productId } } : null; },
      async apply({ names, productId }, ctx) { return (await (await ctx.a('todo')).add({ title: 'Restock', items: names, due: h.today(), tag: TASK_TAG.pantry, from: { app: 'pantry', ref: 'restock:' + productId } })).id; },
      undo: async (id, ctx) => { await (await ctx.a('todo')).remove(id); } }),
    // AUT-036: a finished trip logs its spending (asks first for a new user)
    rule({ id: 'AUT-036', app: 'grocery', title: 'Trip finished: log the spending in Budget', when: ['shop.weekCompleted'], needs: ['grocery', 'budget'], default: 'ask', input: (e) => ({ week: e.data.week, actual: e.data.actual }),
      async plan({ week, actual }) { return actual > 0 ? { ref: 'trip-' + week, text: 'Groceries ' + actual.toFixed(2) + ' logged in Budget', data: { week, actual } } : null; },
      async apply({ week, actual }, ctx) { const r = await (await ctx.a('budget')).addExpense({ amount: actual, category: 'Groceries', date: h.today(), note: 'Grocery trip', sourceId: 'shop-' + week }); return r; },
      undo: async (r, ctx) => { await (await ctx.a('budget')).removeExpense(r.id, r.scope); } }),
    // the rules only Budget runs (features/budget/automations-wire.js): their mode lives here, so the shared engine is its one owner (A16)
    rule({ id: 'AUT-017', app: 'budget', title: 'Overdue bills, in the evening', holdOnly: true, needs: ['budget'] }),
    rule({ id: 'AUT-B01', app: 'budget', title: 'Log repeating items and auto-pay bills on their date', holdOnly: true, needs: ['budget'] }),
    rule({ id: 'AUT-B03', app: 'budget', title: 'Warn me before I pass the limit', holdOnly: true, needs: ['budget'] }),
  ];
}
