// The Grocery dev page (features/grocery/dev.html?widgets=grocery:L,cook:L): the real registry, grid, widgets and sheets on made-up data, without the Today door.
// Test scaffolding like ?widgets= in doors/door.js; used by tools/test (jobs, ui-check, buttons).
import { createRegistry } from '../../core/widgets/registry.js';
import { mountGrid } from '../../core/widgets/grid.js';
import { setIconBase } from '../../core/ui/icon.js';
import { watchSize } from '../../core/ui/size.js';
import { registerGrocery } from './register.js';
import { devCall } from './dev.js';

setIconBase(new URL('../../design/kit/icons.svg', import.meta.url).href);
const html = document.documentElement; watchSize(html, window);
const q = new URLSearchParams(location.search), want = (q.get('widgets') || 'grocery:L,cook:L').split(',').map((x) => x.split(':')).filter((x) => x[0] && x[1]);
const today = () => q.get('today') || new Date().toLocaleDateString('en-CA');
const registry = createRegistry(), host = document.getElementById('app-root');
const router = { go: (n) => { window.__route = n; } };   // a stand-in for the shell router (the address is not changed, so a reload starts on Today); open a page with dev.html#grocery-list
if (q.get('theme') === 'dark') html.dataset.theme = 'dark';
const w = await registerGrocery({ registry, today, router, dev: { hour: () => +(q.get('hour') || 18), shared: q.get('shared') !== '0', call: q.get('fake') ? devCall : null, flags: q.get('nokey') ? {} : { receipts: true, ai: true, helper: true, offers: true, photo: true } } });
for (const n of (q.get('on') || '').split(',').filter(Boolean)) await w.dev.services.setToggle(n, true);
window.__grocery = w; window.__training = { model: { state: true } };   // the tap runner waits for this name: the page is ready here
// ?mode=long (very long names and words, big numbers, 60 items) or ?mode=empty (no items, nothing planned): the long-content pass
const mode = q.get('mode'), g = w.dev.engine;
if (mode === 'long') {
  const words = ['Extraordinarily-unreasonably-long-product-name', 'Unpronounceable Chrysanthemum-flavoured', 'Hyperconcentrated multi-purpose'];
  for (let i = 0; i < 60; i++) await g.addLine({ id: 'long-' + i, name: words[i % 3] + ' ' + (i + 1), store: i % 4 ? 'Supermarket with an extremely long shop name' : 'Market', category: 'food', qty: 1 + (i % 7) * 111, price: 12345.67 + i, week: await g.activeWeek() });
  await g.saveSettings({ weeklyBudget: 987654.32 });
}
if (mode === 'empty') { for (const x of await g.linesOf(await g.activeWeek())) await g.removeLine(x.id); }
if (mode) await w.widget.refresh();
mountGrid(host, { layout: want.map(([type, size]) => ({ id: type + '-1', type, size })), registry, observe: false });
if (location.hash.length > 1) await w.widget.route({ name: location.hash.slice(1) });
window.addEventListener('hashchange', () => w.widget.route({ name: location.hash.slice(1) }));
