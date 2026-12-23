// Grocery family and Automations, plugged into the controller (G10-API.md): sheets family, onway, links, quickadd, automations; every control is g.<name>.
// Phone sheets and the laptop pages use the same views. The door calls configureFamily() once with what only it knows (who I am, the household, the shell's
// Automations engine, notifications, Budget); every part it leaves out is switched off quietly, nothing is faked.
import { useStyle } from './shop-style.js';
import { createFamily } from '../../engines/grocery/family.js';
import { createGroceryAuto, asGroceryAutomations } from '../../engines/grocery/family-auto.js';
import { newLink, newLinkId, syncLinks } from '../../engines/grocery/family-link.js';
import { checkForPeople } from '../../engines/grocery/allergens.js';
import { matchItem } from '../../engines/grocery/addtext.js';
import { toast } from '../../core/ui/toast.js';
import { placeToast } from '../toast-place.js';
import { familySheet, onwaySheet, linksSheet, quickaddSheet } from './family-views.js';
import { automationsSheet } from './auto-views.js';
import { moreSheet } from './sheets-b.js';
import { readIncoming } from './family-url.js';
import { takeShared } from '../share-image.js';
import { ic } from './html.js';
import { cfg, configureFamily } from './family-config.js';

export { configureFamily };
// everyone in the household, with who was marked as a child (grocery settings `children`; a child does not share the cost of a trip)
const folk = () => { const D = API.m.D || {}, kids = (D.s && D.s.children) || []; return (cfg.people ? cfg.people() : D.people || []).map((p) => ({ ...p, child: !!p.child || kids.includes(p.id) })); };
let API = null, F = null, AUTO = null, seen = '';

const family = () => F || (F = createFamily({ grocery: API.m.g, me: () => cfg.me || (((API.m.D || {}).people || [])[0] || {}).id || 'me', people: folk,
  onAsk: (a) => cfg.notify && cfg.notify(a.byName + ' is asking for something', a.name, { kind: 'ask', link: '#grocery-family' }) }));
const me = () => cfg.me || (((API.m.D || {}).people || [])[0] || {}).id || 'me';

// the shell's engine when the door gave one; else one of our own over the Grocery engine (To-Do, Budget and reminders only if their adapters are given)
async function auto() {
  if (AUTO) return AUTO;
  const a = cfg.auto || {}, g = API.m.g, today = API.m.today;
  const grocery = async () => (await import('../integration/adapters/grocery.js')).createGroceryAdapter({ engine: async () => g, today });
  const adapter = a.adapter || (async (app) => (app === 'grocery' ? grocery() : null));
  let engine = typeof a.engine === 'function' ? await a.engine() : a.engine;
  const own = !engine;
  if (!engine) {
    const [{ createAutomations }, { moneyRules }] = await Promise.all([import('../../engines/automations/engine.js'), import('../integration/packs/money.js')]);
    const bus = a.bus || { on: () => 0, off: () => {}, emit: () => {} };
    engine = createAutomations({ bus, store: g.store, kv: a.kv || null, today, owns: (app) => (a.apps || ['grocery']).includes(app), adapter });
    engine.register(moneyRules({ today, engine: async () => g }).filter((r) => r.app === 'grocery'));
  }
  AUTO = createGroceryAuto({ auto: engine, grocery: g, today, kv: a.kv || null, adapter, ports: a.ports || {}, bus: a.bus || null });
  if (own && a.bus) engine.start();
  if (a.bus && cfg.notify) a.bus.on('automation.proposed', async (e) => { const p = (await AUTO.proposals()).find((x) => x.id === e.data.proposalId); if (p) cfg.notify('Waiting for you', p.text, { kind: 'automation', link: '#grocery-automations' }); });
  await AUTO.load();
  return AUTO;
}

// ---- reading what the screens show ----
async function sync() { if (cfg.links) { const f = family(), done = async (w) => (await API.m.g.weeks()).some((x) => x.week === w && x.completed); try { await syncLinks({ links: cfg.links, family: f, hid: cfg.hid, doneWeek: done }); } catch { /* offline: next time */ } } }
export async function familyData(X) {
  const f = family(), m = API.m; await sync();
  const [asks, shared, last, fair, live] = [await f.openAsks(), await f.shared(), await f.lastTrip(), await f.fairness(), await f.live()];
  const split = last && fair.weeks ? await f.splitOf(last.week) : null, links = cfg.links ? await cfg.links.list(cfg.hid).catch(() => []) : [];
  X.fam = { shares: await f.shares(), asks, shared, last, fair, split, live, links, stores: [...new Set((await f.lines(await f.week())).filter((x) => !x.done).map((x) => x.store))].sort(), me: me(), name: f.nameOf, people: folk(), now: Date.now(), canSplit: !!cfg.budgetSplit && ((split || {}).people || []).length > 1, hasLinks: !!cfg.links };
  if (!m.D) await m.load();
  return X.fam;
}
async function autoData(X) { const a = await auto(); X.auto = { rules: await a.list(), proposals: await a.proposals(), recent: await a.recent() }; }

const stamp = (X) => JSON.stringify([X.fam && [X.fam.asks, X.fam.shared, X.fam.live, X.fam.links.length]]);
const openName = () => { const el = [...document.querySelectorAll('[data-sheet-name], .g-lap')].find((x) => ['family', 'onway'].includes(x.dataset.sheetName || x.dataset.page)); return el ? el.dataset.sheetName || el.dataset.page : null; };
// while the Family or live-trip screen is open, look for changes from the other phone every few seconds (no redraw while someone is typing)
function watch() {
  const tick = async () => { if (openName()) { try { await familyData(API.X); const s = stamp(API.X); if (s !== seen && !(document.activeElement && document.activeElement.tagName === 'INPUT')) { seen = s; await API.refresh(); } } catch { /* next time */ } } setTimeout(tick, cfg.pollMs || 5000); };
  setTimeout(tick, cfg.pollMs || 5000);
}

function actions(api) {
  const first = !API; API = api; F = null; AUTO = null;
  const X = () => api.X, say = (message, undo) => { toast({ message, action: undo ? { label: 'Undo', run: undo } : null }); placeToast(); };
  const reload = async () => { await familyData(X()); seen = stamp(X()); };
  // one family action: do it, read again, then redraw with the Undo toast
  const run = (fn) => async (arg, el) => { const r = await fn(arg, el); if (!r) return; await reload(); await api.done(r); };
  const reauto = async () => { await autoData(X()); await api.refresh(); };
  const val = (id) => (document.getElementById(id) || {}).value || '';
  const A = {
    'g.approve': run((id) => family().approve(id)), 'g.notnow': run((id) => family().notNow(id)),
    'g.ask': run(() => family().ask({ name: val('fam-ask') })), 'g.claim': run((id) => family().claim(id)), 'g.unclaim': run((id) => family().unclaim(id)),
    'g.lastall': () => { X().lastAll = !X().lastAll; api.redraw(); },
    'g.owstore': (s) => { X().ow = s; api.redraw(); },
    'g.tripstart': async () => { const r = await family().tripStart({ store: X().ow || '', budget: parseFloat(val('fam-budget').replace(',', '.')) || 0 }); await reload(); await api.done(r); await api.show('onway'); },
    'g.tripend': run(() => family().tripEnd()), 'g.tripadd': run(() => family().addOnTrip(val('fam-add'))),
    'g.ftick': run((id) => api.m.A.tick(id)),
    'g.split': async (w) => {
      const f = family(), info = await f.splitOf(+w), last = await f.lastTrip(); let r;
      try { r = await cfg.budgetSplit(info, { week: +w, date: String(last.date).slice(0, 10) }); } catch { say('Budget did not save it. Try again.'); return; }
      await f.markSplit(+w); await reload(); await api.refresh(); say('Split in Budget’s Shared', async () => { await r.undo(); await f.markSplit(+w, false); await reload(); await api.refresh(); say('Undone'); });
    },
    'g.fameven': run(async () => { await family().evenShares(); return { msg: 'Split evenly', noUndo: true }; }),
    // helper links
    'g.famlink': async (kind) => {
      const f = family(), id = newLinkId(), w = await f.week();
      try { await cfg.links.create(id, newLink({ kind, hid: cfg.hid, uid: me(), label: kind === 'kid' ? 'Kid link' : 'Shopper link', week: w, lines: await f.lines(w) })); X().link = { url: linkUrl(id) }; } catch { X().link = { error: 'Could not make the link. Check your connection.' }; }
      await reload(); await api.refresh();
    },
    'g.famstop': async (id) => { await cfg.links.revoke(id); X().link = null; await reload(); await api.refresh(); say('Link stopped'); },
    'g.famcopy': async () => { try { await navigator.clipboard.writeText(X().link.url); say('Link copied'); } catch { say('Could not copy. Select the link and copy it.'); } },
    'g.famshare': async () => { try { if (!navigator.share) throw new Error('no share'); await navigator.share({ title: 'Grocery link', url: X().link.url }); } catch (e) { if (e.name !== 'AbortError') await A['g.famcopy'](); } },
    // "Check what we heard"
    'g.qpick': (i) => { const r = X().quick.rows[+i]; r.on = !r.on; api.redraw(); },
    'g.qadd': async () => {
      const g = api.m.g, rows = X().quick.rows.filter((r) => r.on); api.close(); if (!rows.length) return;
      const r = await g.journal.group('add from outside', async () => { for (const x of rows) await g.lineApi.add({ name: x.name, qty: x.qty, productId: x.productId }); return { msg: 'Added ' + rows.length + (rows.length === 1 ? ' item' : ' items'), canUndo: true }; });
      await api.done(r);
    },
    // automations
    'g.automode': async (a) => { const [id, mode] = a.split('|'); await (await auto()).setMode(id, mode); await reauto(); },
    'g.autoyes': async (id) => { const au = await auto(), p = (await au.proposals()).find((x) => x.id === id), r = await au.accept(id); await reauto();
      if (r && r.status === 'done') say(p ? p.text : 'Done', async () => { const u = await au.undo(r.runId); await reauto(); say(u.msg || u.error); }); else say('That did not work. Try again.'); },
    'g.autono': async (id) => { await (await auto()).dismiss(id); await reauto(); },
    'g.autoback': async (runId) => { const u = await (await auto()).undo(runId); await reauto(); say(u.msg || u.error); },
  };
  if (first) setTimeout(() => boot(api).catch((e) => console.error(e)), 0);
  return A;
}
const linkUrl = (id) => (cfg.helperUrl || new URL('./family-helper.html', import.meta.url).href) + '#' + id;

// once, when the controller is in: the Schedule of automations runs, guest asks come in, the existing Helper link sheet uses the rules-guarded links, and
// whatever brought the person here from outside (Siri Shortcut, Share, home-screen shortcut) is opened.
async function boot(api) {
  await cfg.wired; await api.m.load(); watch();
  useStyle();   // shop mode, capture and send: fetched now, so the worker has it for a shop with no signal
  const css = new URL('./family.css', import.meta.url).href;
  if (!document.querySelector('link[data-family]')) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = css; l.dataset.family = ''; document.head.append(l); }
  if (cfg.links && api.m.services && api.m.services.state) { api.m.services.state.helper = true; await api.m.load(); }   // the rules are the server: no key to wait for
  if (cfg.links && api.m.services) api.m.services.helperLink = {
    create: async (week) => { try { const f = family(), id = newLinkId(), doc = newLink({ kind: 'shopper', hid: cfg.hid, uid: me(), label: 'Helper link', week, lines: await f.lines(week) }); await cfg.links.create(id, doc); return { ok: true, data: { id, url: linkUrl(id), expires: doc.expiresAt } }; } catch { return { ok: false, code: 'server', message: 'Could not make the link. Check your connection.', fallback: 'retry' }; } },
    revoke: async (id) => { await cfg.links.revoke(id); return { ok: true }; },
  };
  try { const a = await auto(); if (api.m.useAutomations && !(api.m.automations || {}).live) await api.m.useAutomations(asGroceryAutomations(a, api.m.automations)); } catch (e) { console.error(e); }
  await sync();
  // another tap on Undo (the toast) changes the list under an open Family screen
  document.addEventListener('click', (e) => { if (e.target.closest && e.target.closest('.toast [data-act="undo"]') && openName()) setTimeout(() => familyData(api.X).then(() => api.refresh()), 200); }, true);
  document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.dataset && e.target.dataset.enter) { e.preventDefault(); const b = e.target.parentElement.querySelector('[data-act]'); if (b) b.click(); } });
  await krogerReturn(api, location.href);
  await incoming(api, location.href);
}
// Kroger sends the browser back with ?kroger=connected (or failed): say which, clean the address, and open the Kroger sheet again
export async function krogerReturn(api, href) {
  const u = new URL(href, 'https://x.invalid/'), how = u.searchParams.get('kroger'); if (!how) return false;
  u.searchParams.delete('kroger'); if (typeof history !== 'undefined') history.replaceState(history.state, '', u.pathname + u.search + u.hash);
  await api.show('kroger');
  toast({ message: how === 'connected' ? 'Kroger is connected' : 'Kroger was not connected. Try again.', ...(how === 'connected' ? {} : { kind: 'error' }) }); placeToast();
  return true;
}
export async function incoming(api, href) {
  const inc = readIncoming(href); if (!inc) return false;
  if (typeof history !== 'undefined') history.replaceState(history.state, '', inc.clean);
  if (inc.items.length) {
    const products = await api.m.g.products(), listed = new Set((api.m.D.items || []).filter((x) => !x.done).map((x) => x.pid)), people = cfg.people ? cfg.people() : api.m.D.people;
    api.X.quick = { rows: inc.items.map((it) => { const hit = matchItem(it, products), p = hit.product, c = people.length && p ? checkForPeople(p, people) : null, bad = c && (c.level === 'stop' || c.level === 'avoid');
      return { name: p ? p.name : it.name, productId: p ? p.id : null, qty: it.qty, listed: !!p && listed.has(p.id), warn: bad ? 'Check: ' + c.people.filter((x) => ['stop', 'avoid'].includes(x.level)).map((x) => x.name).join(', ') : '', on: !bad }; }) };
    await api.show('quickadd'); return true;
  }
  // a shared picture: read the list from it (or say plainly that reading photos is off, with the picture still on screen)
  const pic = inc.photo ? await takeShared() : null;
  if (pic) { api.X.sharedPic = URL.createObjectURL(pic); api.X.shot = true; await api.show('capphoto'); const ai = (api.m.D.svc || []).find((r) => r.name === 'ai'); if (ai && ai.enabled) await (await import('./capture-plugin.js')).readPhotoFile(api, pic); return true; }
  if (inc.view) { await api.show(inc.view); return true; }
  return false;
}

// More (p17): Family and Automations on top of the list the app already has (nothing of it is dropped)
function more(m, X) {
  const base = moreSheet(m, X), row = (act, i, t, s) => `<li><button type="button" class="row" data-act="${act}"><span class="row-lead" aria-hidden="true">${ic(i)}</span><span class="row-text"><span class="row-title">${t}</span><span class="row-sub">${s}</span></span>${ic('chevron-right', 'icon--s chev')}</button></li>`;
  if (/sheet\|(family|automations)/.test(base.b)) return base;
  return { ...base, b: base.b.replace('<li>', row('g.sheet|automations', 'refresh-cw', 'Automations', 'What runs by itself, with Undo') + row('g.sheet|family', 'users', 'Family', 'Asks, who gets what, On my way') + '<li>') };
}

export default {
  sheets: { family: familySheet, onway: onwaySheet, links: linksSheet, quickadd: quickaddSheet, automations: automationsSheet, more },
  large: ['family', 'onway', 'links', 'quickadd', 'automations', 'more'],
  prep: { family: async (m, X) => { await familyData(X); seen = stamp(X); }, onway: async (m, X) => { await familyData(X); seen = stamp(X); }, links: async (m, X) => { X.link = null; await familyData(X); }, automations: async (m, X) => { await autoData(X); }, more: async () => {} },
  actions,
  changes: (api) => ({ 'g.pct': async (id, value) => { if (!(parseFloat(String(value).replace(',', '.')) >= 0)) return api.refresh(); await family().setShare(id, String(value).replace(',', '.')); await familyData(api.X); seen = stamp(api.X); await api.refresh(); }, 'g.famchild': async (id) => { const g = api.m.g, kids = new Set((await g.settings()).children || []); kids.has(id) ? kids.delete(id) : kids.add(id); await g.saveSettings({ children: [...kids] }); await api.m.load(); await familyData(api.X); seen = stamp(api.X); await api.refresh(); } }),
};
