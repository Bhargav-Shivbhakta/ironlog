// Dev page of Grocery family and Automations (family-dev.html): the real widget, controller, engines and the shell's Automations engine on made-up data, with
// in-memory links, To-Do, Budget and reminders. ?mode=long | empty for the long-content pass, ?theme=dark. Test scaffolding, like dev.html.
import { createRegistry } from '../../core/widgets/registry.js';
import { mountGrid } from '../../core/widgets/grid.js';
import { setIconBase } from '../../core/ui/icon.js';
import { watchSize } from '../../core/ui/size.js';
import { memoryKv } from '../../data/sync/kv.js';
import { memoryLinks } from '../../engines/grocery/family-link.js';
import { createFamily } from '../../engines/grocery/family.js';
import { registerGrocery } from './register.js';
import { configureFamily } from './family-plugin.js';

setIconBase(new URL('../../design/kit/icons.svg', import.meta.url).href);
const html = document.documentElement; watchSize(html, window);
const q = new URLSearchParams(location.search), mode = q.get('mode'); if (q.get('theme') === 'dark') html.dataset.theme = 'dark';
const today = () => q.get('today') || new Date().toLocaleDateString('en-CA');
const registry = createRegistry(), host = document.getElementById('app-root');
const w = await registerGrocery({ registry, today, router: { go: (n) => { window.__route = n; } }, dev: { hour: () => 18, ...(q.get('fake') ? { call: (await import('./dev.js')).devCall } : {}) } });
const g = w.dev.engine, long = (s) => (mode === 'long' ? 'Extraordinarily-unreasonably-long ' + s + ' with a much longer description' : s);
const people = () => [{ id: 'alex', name: long('Alex') }, { id: 'sam', name: long('Sam') }, { id: 'mia', name: 'Mia', child: true }];
const links = memoryLinks(), tasks = [], spend = [], reminders = [];
const adapter = async (app) => ({
  grocery: (await import('../integration/adapters/grocery.js')).createGroceryAdapter({ engine: async () => g, today }),
  todo: { add: async (t) => { const id = 't' + tasks.length; tasks.push({ id, ...t }); return { id }; }, remove: async (id) => { const i = tasks.findIndex((x) => x.id === id); if (i >= 0) tasks.splice(i, 1); }, find: async () => null, tick: async () => {} },
  budget: { addExpense: async (e) => { const id = 'b' + spend.length; spend.push({ id, ...e }); return { id, scope: 'personal' }; }, removeExpense: async (id) => { const i = spend.findIndex((x) => x.id === id); if (i >= 0) spend.splice(i, 1); } },
  reminders: { schedule: async (r) => { reminders.push(r); return 'r' + reminders.length; }, cancel: async () => true },
}[app]);
configureFamily({ me: 'alex', hid: 'home', people, links, helperUrl: new URL('./family-helper.html', import.meta.url).href, pollMs: 1500,
  auto: { adapter, kv: memoryKv(), bus: w.dev.bus, apps: ['grocery', 'todo', 'budget', 'reminders'] },
  budgetSplit: async (info) => { const id = 'split' + spend.length; spend.push({ id, info }); return { undo: async () => { spend.splice(spend.findIndex((x) => x.id === id), 1); } }; } });

if (mode !== 'empty') {
  const f = createFamily({ grocery: g, me: () => 'alex', people }), week = await f.week();
  await f.ask({ name: long('Strawberry yoghurt'), by: 'mia' }); await f.ask({ name: long('Choco cereal'), by: 'link', byName: long('Leo'), qty: mode === 'long' ? 20 : 1 });
  // one finished trip before this week, so Last trip and Who shops have something to show
  const past = await g.addLine({ id: 'seed-ban', name: long('Bananas'), qty: 6, price: mode === 'long' ? 123456.78 : 0.3, week: week + 20 }), other = await g.addLine({ id: 'seed-milk', name: long('Milk'), qty: 1, price: 4.2, week: week + 20 });
  await g.tick(past.line.id); await g.tick(other.line.id); await g.store.create('shopWeeks', { week: week + 20, completed: true, completedAt: today(), record: { date: today(), actual: mode === 'long' ? 740747 : 6, planned: 6, lines: [] } }, { id: String(week + 20) });
  for (const n of ['Toilet paper', 'Laundry pods']) await g.addLine({ id: 'seed-' + n[0], name: long(n), store: long('Bulk Club'), price: 12.9, week });
  if (mode === 'long') for (let i = 0; i < 40; i++) await g.addLine({ id: 'seed-i' + i, name: long('Item ' + i), store: long('Bulk Club'), price: 99999, week });
}
window.__family = { w, links, tasks, spend, reminders, g };
window.__grocery = w; window.__training = { model: { state: true } };   // the tap runner waits for this name: the page is ready here
mountGrid(host, { layout: [{ id: 'grocery-1', type: 'grocery', size: q.get('size') || 'L' }], registry, observe: false });
if (mode) await w.widget.refresh();
