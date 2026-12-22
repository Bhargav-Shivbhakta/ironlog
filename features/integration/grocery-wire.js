// What the Grocery loader (lazy.js) hands to Grocery: Schedule's evenings, and the family / Automations / helper-link / Kroger set-up. Loaded with the Grocery
// app only, so none of it is in the shell.
import { addDays } from '../../engines/time/civil.js';
import { cfg, configureFamily } from '../grocery/family-config.js';

// Schedule's events of the coming days, as Grocery's busy-week swaps read them (only real events, not routine blocks)
export async function groceryBusy(h, { from, days = 7 }) {
  const S = await h.engine('schedule'), out = [];
  for (let i = 0; i < days; i++) { const date = addDays(from, i); for (const x of (await S.day(date)).items) if (x.type === 'event' && x.startHM) out.push({ date, at: x.startHM, title: x.private ? 'something on' : x.title }); }
  return out;
}
// Grocery family, Automations, helper links and Kroger: what only the shell knows (family-config.js). c.server (Firebase doors only) gives the helper links.
// what the helper links' direct REST calls need, from doors/backends.js `server`: the project, the person's ID token and the App Check token
const restAuth = (projectId, auth, sdk, check) => ({ projectId, token: async () => (auth.currentUser ? auth.currentUser.getIdToken() : null), appCheck: check ? async () => (await sdk.getToken(check, false)).token : null });
export function wireGrocery(h, c) {
  cfg.wired = setUp(h, c).catch((e) => console.error(e));       // family-plugin.js waits for this before it reads cfg
  return cfg.wired;
}
async function setUp(h, c) {
  const [{ setKrogerCall }, { budgetSplitFor }, { createBusyPorts }] = await Promise.all([import('../grocery/send-kroger.js'), import('../grocery/family-wire.js'), import('../../engines/grocery/busy.js')]);
  setKrogerCall(c.call);          // the server answers "not available" until config/flags.adapters.kroger.enabled (the app cannot read that document)
  const hid = c.household && c.household(), server = c.server && hid ? restAuth(...c.server) : null, notify = h.notifier && h.notifier('grocery');
  const links = server ? (await import('../grocery/family-rest.js')).createRestLinks(server) : null;
  const shellRules = async () => { for (let i = 0; i < 80 && !h.automations; i++) await new Promise((ok) => setTimeout(ok, 100)); return h.automations || null; };       // the door attaches them after the first screen
  configureFamily({ me: h.me(), hid, people: () => h.people().map((id) => ({ id, name: h.nameOf(id) })), links, helperUrl: new URL((typeof window !== 'undefined' && window.__assets ? '../' : '../../') + 'features/grocery/family-helper.html', import.meta.url).href,
    auto: { engine: shellRules, adapter: (a) => h.adapter(a), kv: h.kv, bus: h.bus,
      ports: createBusyPorts({ grocery: () => h.engine('grocery'), diet: () => h.shims.cookDiet().state(), busy: (x) => groceryBusy(h, x), today: () => (typeof h.today === 'function' ? h.today() : h.today) }) }, budgetSplit: budgetSplitFor(() => h.engine('budget')),
    notify: notify ? (title, body, o = {}) => Promise.resolve(notify(title, body, o)).catch(() => {}) : null });
}
