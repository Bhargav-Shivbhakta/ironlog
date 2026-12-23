// Grocery's settings page (Settings v2, SPEC §5 Grocery): the rows that are Grocery's own. The template (features/settings/template.js) adds the groups
// every app shares: Notifications, Sharing, Make it yours (App icon, Today widget), Automations (Grocery's rules are the shared engine's: packs/money.js
// and engines/grocery/family-auto.js), Data, About. Values are read from and written to the Grocery engine (engines/grocery: settings(), setBudget, setStart,
// saveSettings). The currency has one home, Language and region (Grocery shows its symbol). Scan, receipts, the assistant, offers and the helper link
// are outside services: their switches stay in Grocery's own sheet, which shows only what works here.
import { moneyText, dateText } from '../../core/region/region.js';
import { DEFAULT_SETTINGS } from '../../engines/grocery/engine.js';
import { addDays } from '../../engines/time/civil.js';

const on = (s) => !!s.grocery;
const st = (s) => s.grocery.set;
const open = (a) => (s) => s.ctx.openApp('grocery', a);
const reread = async (s) => { s.grocery.set = await s.grocery.eng.settings(); };
const BUDGETS = [50, 75, 100, 125, 150, 175, 200, 250, 300, 400];
const withCur = (list, cur) => (cur == null || list.some(([v]) => v === cur) ? list : [...list, [cur, String(cur)]]);

export const SETTINGS = {
  app: 'grocery',
  help: 'Your weekly budget and shopping cycle, and your lists, stores and staples.',
  soon: 'How the list is sorted, what happens to ticked items, keep the screen on while shopping, the page Grocery opens on, Delete Grocery data',
  summary: (s) => (s.grocery ? moneyText(st(s).weeklyBudget) + ' a week' : ''),
  notifications: [
    { id: 'near', kind: 'nav', label: 'Store reminders', icon: 'map-pin', open: open('g.near'), syn: 'location nearby shop nudge' },
  ],
  groups: [
    { id: 'shop', title: 'Your shop', help: 'The cycle is how many weeks your staples repeat over. The first week sets which day each shopping week starts.', rows: [
      { id: 'budget', kind: 'pick', label: 'Weekly budget', owner: 'grocery.weeklyBudget', show: on, syn: 'money limit spend week',
        opts: (s) => withCur(BUDGETS.map((v) => [v, '']), +st(s).weeklyBudget).sort((a, b) => a[0] - b[0]).map(([v]) => [v, moneyText(v)]),
        value: (s) => +st(s).weeklyBudget, rec: DEFAULT_SETTINGS.weeklyBudget,
        set: async (s, v) => { const was = +st(s).weeklyBudget; await s.grocery.eng.setBudget(+v); await reread(s); return async () => { await s.grocery.eng.setBudget(was); await reread(s); }; } },
      { id: 'cycle', kind: 'pick', label: 'Cycle length', owner: 'grocery.cycleLength', show: on, syn: 'weeks repeat staples rotation',
        opts: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((n) => [n, n + (n === 1 ? ' week' : ' weeks')]), value: (s) => +st(s).cycleLength || 8, rec: DEFAULT_SETTINGS.cycleLength,
        set: async (s, v) => { const was = +st(s).cycleLength || 8; await s.grocery.eng.saveSettings({ cycleLength: +v }); await reread(s); return async () => { await s.grocery.eng.saveSettings({ cycleLength: was }); await reread(s); }; } },
      // any day can start the first week (the old date field): the six weeks around the current start, and the current one
      { id: 'start', kind: 'pick', label: 'First week starts', owner: 'grocery.startDate', show: on, syn: 'start day saturday week one', noReset: true,
        opts: (s) => { const cur = st(s).startDate, out = []; for (let i = -21; i <= 21; i++) { const d = addDays(cur, i); out.push([d, dateText(d, { weekday: 'short', month: 'short', day: 'numeric' })]); } return out; },
        value: (s) => st(s).startDate, rec: null,
        set: async (s, v) => { const was = st(s).startDate; const r = await s.grocery.eng.setStart(v); if (r && r.error) throw new Error(r.error); await reread(s); return async () => { await s.grocery.eng.setStart(was); await reread(s); }; } },
      { id: 'currency', kind: 'link', label: 'Currency', to: 'region', row: 'currency', pick: 'currency', where: 'Language and region', value: (s) => s.region.currency },
    ] },
    { id: 'connections', title: 'Connections', rows: [
      { id: 'services', kind: 'nav', label: 'Scan, receipts and helpers', icon: 'scan-barcode', open: open('g.sheet|settings'), syn: 'barcode receipt photo assistant offers kroger helper link' },
    ] },
  ],
  make: [
    { id: 'stores', kind: 'nav', label: 'Stores and aisles', icon: 'map-pin', open: open('g.stores'), syn: 'shop aisle order' },
    { id: 'staples', kind: 'nav', label: 'Staples and cycles', icon: 'repeat', open: open('g.staples'), syn: 'every week regular items' },
    { id: 'prices', kind: 'nav', label: 'Price book', icon: 'tag', open: open('g.sheet|prices'), syn: 'prices cost' },
  ],
  data: [
    { id: 'trips', kind: 'nav', label: 'Trips and budget', icon: 'history', open: open('g.sheet|history'), syn: 'past trips export spending' },
  ],
  setup: [
    { q: 'What do you spend on groceries a week?', row: 'budget', answers: [[100, 'About 100'], [150, 'About 150'], [250, 'About 250']] },
    { q: 'Over how many weeks do your staples repeat?', row: 'cycle', answers: [[1, 'Every week'], [4, 'A month'], [8, 'Two months']] },
  ],
  fresh: async (hub) => { const e = await hub.engine('grocery'); return !((await e.products()) || []).length; },
  load: async (s) => { if (!s.hub || !s.hub.engine) return; try { const eng = await s.hub.engine('grocery'); s.grocery = { eng, set: await eng.settings() }; } catch { s.grocery = null; } },
};
