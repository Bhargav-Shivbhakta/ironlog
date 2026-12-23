// Settings v2 (SPEC §12 tests): Search golden tests; the three ways into each app's settings open one page; no greyed row; no setting key owned
// twice; links land on a row that exists; Reset to recommended; the old values copied into Language and region once (A13). Made-up data only.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../../core/region/region.js';
import { loadModels, allPages, byId, indexPages, appRoute } from './registry.js';
import { expand } from './template.js';
import { check, owners, toReset, visible } from './rows.js';
import { buildIndex, search, grouped } from './search.js';
import { groupsHTML, pickerHTML } from './render.js';
import { APP_ORDER } from './whole.js';
import { settingsHere } from './here.js';
import { copyOld } from './region-store.js';

// a state with everything switched on (partner, notifications, automations, every region row live), and one with nothing
const rule = (id, app, title, mode = 'do') => ({ id, app, title, modes: ['do', 'ask', 'off'], mode, def: 'do' });
function full() {
  const prefs = new Map();
  const notify = { settings: { on: true, tone: 'gentle', cap: 4, quiet: { on: true, from: '22:00', to: '07:00' }, apps: {}, kinds: {}, showTitles: false }, paused: false,
    catalog: APP_ORDER.filter((a) => a !== 'today').map((id) => ({ id, name: id, on: true, kinds: [{ id: id + '.remind', label: 'Reminders', on: true }] })) };
  return {
    ctx: {}, prefs: { get: (k, d = null) => (prefs.has(k) ? prefs.get(k) : d), set: (k, v) => prefs.set(k, v), apply() {} }, region: R.resolve({ region: 'US' }), live: { has: () => true },
    deviceRegion: 'US', deviceZone: 'America/Los_Angeles', owned: () => true, partner: 'Sam', levelName: 'View only', switchOn: false, icons: {}, hour24: false, localeHour: '12',
    looks: [['precision', 'Precision']], themes: [['light', 'Light']], tints: [['', 'Standard']], tintMode: () => 'light', lookKey: 'precision', themeKey: 'light', zones: R.ZONES, preview: 'Wed',
    notify, notifyApp: (a) => (a === 'today' ? null : true), halfHours: () => [['22:00', '10:00 pm'], ['07:00', '7:00 am']], quietText: '10:00 pm – 7:00 am',
    auto: { master: true, paused: false, waiting: 1, A: {} }, rulesOf: (a) => (a === 'today' ? [] : [rule(a + '-1', a, `A ${a} rule`), ...(a === 'calendar' ? [rule('cal-wk', a, 'Week numbers')] : [])]),     // an app row that starts with the word: the whole app's row still wins (+6) shareable: () => true, shareText: () => 'Household · View only',
    appCount: 13, appValue: () => '', resettable: () => true, wxOn: true, aiOn: false,
  };
}
const empty = () => ({ ...full(), partner: '', notify: null, notifyApp: () => null, auto: null, rulesOf: () => [], live: { has: () => false } });
let pages, S;
test.before(async () => { pages = allPages(await loadModels()); S = full(); });
const live = (s) => pages.map((p) => expand(p, s));

test('every page and row is well formed (kinds, ids, owners, what each opens)', () => {
  assert.deepEqual(check(live(S)), []);
  assert.equal(new Set(pages.map((p) => p.id)).size, pages.length, 'page ids are unique');
  for (const p of pages) if (p.back) assert.ok(byId(pages, p.back), `${p.id} goes back to ${p.back}`);
});

test('no setting key is owned twice (A16): each has one home, every other place is a link', () => {
  const twice = [...owners(live(S)).entries()].filter(([, at]) => at.length > 1);
  assert.deepEqual(twice, []);
});

test('every link lands on a page that exists and a row that is there', () => {
  const all = live(S);
  for (const p of all) for (const g of p.groups) for (const r of g.rows) {
    if (r.kind !== 'link') continue;
    const to = byId(all, r.to); assert.ok(to, `${p.id}/${r.id} -> ${r.to}`);
    if (r.row) assert.ok(to.groups.some((x) => x.rows.some((y) => y.id === r.row)), `${p.id}/${r.id} -> ${r.to}#${r.row}`);
  }
});

test('no greyed or dead row anywhere, with everything on and with nothing set up', () => {
  for (const s of [full(), empty()]) for (const p of live(s)) {
    const html = groupsHTML(p, s) + visible(p, s).flatMap((g) => g.rows).filter((r) => r.kind === 'pick').map((r) => pickerHTML(p, r, s)).join('');
    assert.doesNotMatch(html, /\bdisabled\b|aria-disabled|Not available yet|Not set up yet|Off until|Needs someone/i, p.id);
  }
});

test('the three ways into an app’s settings open the same page: Settings › Apps, Ctrl , (and the profile menu) inside the app, and its route', () => {
  const home = byId(pages, 'root'), apps = home.groups.find((g) => g.id === 'apps').rows;
  for (const a of APP_ORDER) {
    const page = byId(pages, 'app:' + a); assert.ok(page, a);
    assert.equal(apps.find((r) => r.app === a).to, page.id, `Settings › Apps › ${a}`);
    assert.equal(appRoute(a).params.p, page.id, `${a} route`);
    const router = { current: () => ({ name: a === 'today' ? 'today' : a + '-history', params: {} }) }; assert.equal(settingsHere(router).p, page.id, `Ctrl , in ${a}`);
  }
  // the phone's Profile › Settings on the Today door opens the Settings home (2 taps); inside another app it opens that app's page
  assert.deepEqual(settingsHere({ current: () => ({ name: 'today', params: {} }) }, { phone: true }), {}, 'Profile › Settings on Today (phone)');
  assert.equal(settingsHere({ current: () => ({ name: 'diet-history', params: {} }) }, { phone: true }).p, 'app:diet', 'Profile › Settings in Diet (phone)');
  // the shell's own routes are not an app: Settings from Search or Apps opens the Settings home
  for (const name of ['search', 'apps', 'insights']) assert.deepEqual(settingsHere({ current: () => ({ name, params: {} }) }), {}, `Ctrl , in ${name}`);
  { const r = { current: () => ({ name: 'settings', params: { p: 'appearance' } }) }; assert.deepEqual(settingsHere(r), { p: 'appearance' }, 'Ctrl , in Settings stays');
  }
});
// "…" first row and the laptop Settings tab: wired app by app in stages 2 and 3 (features/<app> menus and laptop pages)
// the "…" first row and the laptop Settings tab, app by app (stage 2: Training, Diet, Budget, Chores). Read from the sources the menus are drawn from.
const DONE = { budget: ['features/budget/app.js', /HUB = \[\['', \['settings'\]\]/, 'features/budget/laptop.js', /\['settings', ic\('settings'/],
  chores: ['features/chores/host.js', /more: \(\) => `<p class="mh">Chores<\/p><button type="button" role="menuitem" data-act="c\.settings">/, 'features/chores/laptop.js', /\['settings', ic\('settings'\)/],
  diet: ['features/diet/sheets-day.js', /aria-label="Diet actions">\$\{it\('settings'/, 'features/diet/desktop.js', /\['settings', '<span class="sr-only">Settings<\/span>'/],
  training: ['features/training/sheets-a.js', /M = \[\['settings', 'Training settings'/, 'features/training/laptop.js', /\['settings', 'Settings'\]\]/] };
test('stage 2 apps: the "…" first row is "<App> settings", the laptop page has the Settings tab, and both open the app’s one page', async () => {
  const fs = await import('node:fs'), root = new URL('../../', import.meta.url);
  for (const [a, [menuFile, menuRe, lapFile, lapRe]] of Object.entries(DONE)) {
    assert.match(fs.readFileSync(new URL(menuFile, root), 'utf8'), menuRe, a + ' "…" first row');
    assert.match(fs.readFileSync(new URL(lapFile, root), 'utf8'), lapRe, a + ' laptop tab');
    const src = fs.readFileSync(new URL(menuFile.replace(/[^/]+$/, ''), root).pathname + (a === 'budget' ? 'widget.js' : a === 'chores' ? 'host.js' : 'widget.js'), 'utf8');
    assert.match(src, new RegExp(`#settings\\?p=' \\+ encodeURIComponent\\('app:${a}'\\)`), a + ': the row opens #settings?p=app:' + a);
  }
});
test.todo('the other apps: "…" first row and laptop Settings tab (stage 3)');

const idx = (s = S) => buildIndex(indexPages(live(s), s), s);
const top = (q) => search(idx(), q)[0];
test('Search golden: "week", "kg", "quiet", "remind"', () => {
  assert.equal(top('week').label, 'First day of the week');
  assert.equal(top('week').path, 'Language and region › Time and dates');
  assert.equal(search(idx(), 'week')[1].label, 'Week numbers', 'then the app’s own');
  assert.ok(['Measurement', 'Body weight', 'Gym weights'].includes(top('kg').label), top('kg').label);
  assert.ok(search(idx(), 'kg').some((e) => e.label === 'Gym weights'));
  assert.equal(top('quiet').label, 'Quiet hours'); assert.equal(top('quiet').page, 'notifications');
  assert.equal(search(idx(), 'quiet').filter((e) => e.label === 'Quiet hours').length, 1, 'found once: the app links are not indexed');
  assert.match(top('remind').label, /^Remind/); assert.ok(top('remind').app, 'an app’s own reminder switch comes first');
  assert.ok(search(idx(), 'remind').some((e) => e.label === 'Notifications' && !e.row), 'and the Notifications page, by its synonyms');
  assert.equal(top('24-hour').label, 'Time format');
  assert.equal(top('dark').label, 'Theme', 'Dark finds the theme (lead 2026-12-23)');
  assert.deepEqual(search(idx(), 'zzzz'), []);
});
test('Search: a setting that does not work yet is not found; results group as Top hit, Wrenna, then the apps in order', () => {
  assert.ok(!search(idx(empty()), 'week').some((e) => e.label === 'First day of the week'));
  const g = grouped(search(idx(), 'rule'), APP_ORDER);
  assert.ok(g.top); assert.equal(g.groups[0].app, null);
  const order = g.groups.slice(1).map((x) => APP_ORDER.indexOf(x.app)); assert.deepEqual(order, [...order].sort((a, b) => a - b));
  assert.ok(g.groups.every((x) => x.rows.length <= 5));
});

test('Reset to recommended lists only the rows that differ', async () => {
  const s = full(); s.prefs.set('textSize', 'large'); s.notify.settings.cap = 8;
  const out = toReset([byId(pages, 'appearance'), byId(pages, 'notifications')], s).map((x) => x.row.id);
  assert.deepEqual(out.sort(), ['cap', 'larger']);
});

test('the old per-app values are copied into Language and region once, and nothing old is changed (A13)', async () => {
  const mem = new Map(); globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
  const docs = new Map([['settings/weather', { unit: 'C' }], ['waterPlan/settings', { unit: 'oz' }], ['settings/budget@h', { currency: 'GBP' }], ['settings/grocery@h', { currency: '$' }]]), writes = [];
  const key = (r) => `${r.kind}/${r.id}${r.owner === null ? '@h' : ''}`;
  const store = { get: async (r) => docs.get(key(r)) || null, create: async (kind, data, o) => { writes.push([kind, o.id, o.owner]); const k = key({ kind, id: o.id, owner: o.owner }); docs.set(k, { ...(docs.get(k) || {}), ...data }); } };
  try {
    const from = await copyOld(store);
    assert.deepEqual(from.sort(), ['budget', 'water', 'weather']);
    const r = R.read(); assert.deepEqual([r.units.temp, r.units.wind, r.units.drink, r.currency], ['°C', 'km/h', 'fl oz', 'GBP']);
    assert.deepEqual(docs.get('settings/weather'), { unit: 'C' }); assert.deepEqual(docs.get('waterPlan/settings'), { unit: 'oz' });     // copy only
    assert.equal(await copyOld(store), null, 'once'); assert.equal(writes.length, 2);
  } finally { delete globalThis.localStorage; }
});

test('first-run setup: at most 3 questions, 2 to 4 answers, a recommended answer among them, and each answer writes a row that exists', async () => {
  const models = await loadModels(), { recAnswer } = await import('./setup.js');
  for (const [a, m] of Object.entries(models)) {
    if (!m.setup) continue;
    const page = expand(byId(pages, 'app:' + a), S);
    assert.ok(m.setup.length <= 3, a);
    for (const q of m.setup) {
      assert.ok(q.answers.length >= 2 && q.answers.length <= 4, `${a}: ${q.q}`);
      assert.ok(q.apply || page.groups.some((g) => g.rows.some((r) => r.id === q.row && r.set)), `${a}: ${q.q} writes a row`);
      assert.ok(q.answers.some(([k]) => String(k) === String(recAnswer(q, page, S))), `${a}: ${q.q} has its recommended answer`);
    }
  }
});
