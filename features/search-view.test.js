// The navigation's pure parts: Search's date words, "add anything" phrases and friendly dates; the shell's markup (13 apps in their groups, every
// control named, the open app's colour on its row and tab only, no New button).
import test from 'node:test';
import assert from 'node:assert/strict';
import { range, addIntent, friendly, ASK } from './search-view.js';

globalThis.document = globalThis.document || { documentElement: { dataset: {} } };
const { shellHTML, APPS, GROUPS, clockWords, initials } = await import('./chrome.js');

test('date words become day ranges', () => {
  const t = '2026-12-22';            // a Tuesday
  assert.deepEqual(range('today', t), [t, t]);
  assert.deepEqual(range('tomorrow', t), ['2026-12-23', '2026-12-23']);
  assert.deepEqual(range('this week', t), ['2026-12-21', '2026-12-27']);
  assert.deepEqual(range('last week', t), ['2026-12-14', '2026-12-20']);
  assert.deepEqual(range('this month', t), ['2026-12-01', '2026-12-31']);
  assert.deepEqual(range('last month', t), ['2026-11-01', '2026-11-30']);
  assert.deepEqual(range('next month', t), ['2027-01-01', '2027-01-31']);
  assert.deepEqual(range('november', t), ['2026-11-01', '2026-11-30']);
  assert.deepEqual(range('february', '2028-03-05'), ['2028-02-01', '2028-02-29'], 'leap year');
  assert.deepEqual(range('december', '2026-03-01'), ['2025-12-01', '2025-12-31'], 'a month name not reached yet is last year');
  assert.equal(range('someday', t), null);
});
test('add phrases pick the app', () => {
  assert.deepEqual(addIntent('Add milk to Grocery'), { dest: 'Grocery', title: 'milk' });
  assert.deepEqual(addIntent('add oat milk to the shopping list'), { dest: 'Grocery', title: 'oat milk' });
  assert.deepEqual(addIntent('buy lemons'), { dest: 'Grocery', title: 'lemons' });
  assert.deepEqual(addIntent('note the gate code is 4411'), { dest: 'Notes', title: 'the gate code is 4411' });
  assert.deepEqual(addIntent('remind me to call the plumber'), { dest: 'To-Do', title: 'call the plumber' });
  assert.deepEqual(addIntent('add dentist to schedule'), { dest: 'Schedule', title: 'dentist' });
  assert.equal(addIntent('milk'), null);
  assert.match(friendly('2026-12-26'), /26/);
  assert.ok(ASK.every((c) => c.id && Array.isArray(c.args)) && ASK.length <= 60, 'answer commands fit command.interpret');
});
test('the shell: 13 apps in three groups, one tab bar of four, the open app coloured only where it is selected', () => {
  assert.equal(Object.keys(APPS).length, 13);
  assert.deepEqual(GROUPS.flatMap((g) => g[1]).sort(), Object.keys(APPS).sort());
  const groups = GROUPS.map(([name, apps]) => ({ name, apps }));
  const h = shellHTML({ route: 'budget', app: 'budget', title: 'Budget', owned: (a) => a !== 'pledge', main: '<p>x</p>', groups, folded: ['Health'], me: { name: 'Alex Rivera', sub: 'Home with Sam' }, panelOn: true });
  const rows = [...h.matchAll(/class="hn-row"[^>]*>/g)].map((m) => m[0]);
  assert.equal(rows.length, 15, 'Today, Search and 13 apps');
  assert.ok(rows.every((r) => /aria-label="[^"]+"/.test(r)), 'every row is named (the icon rail shows only icons)');
  assert.equal(rows.filter((r) => r.includes('aria-current')).length, 1); assert.ok(rows.find((r) => r.includes('aria-current')).includes('data-app="budget"'));
  assert.ok(h.includes('data-act="paywall|pledge"') && h.includes('Pledge, not in your apps'), 'an app not owned offers Get');
  assert.match(h, /class="hn-grp is-fold"><button type="button" class="hn-gh" data-act="hn.fold\|Health" aria-expanded="false"/);
  // axe button-name (launch audit B2): at 820 px the rail hides .hn-lbl, so each group's fold button carries its name itself
  const folds = [...h.matchAll(/<button [^>]*class="hn-gh"[^>]*>/g)].map((m) => m[0]);
  assert.equal(folds.length, GROUPS.length);
  for (const [name] of GROUPS) assert.ok(folds.some((b) => b.includes(`data-act="hn.fold|${name}"`) && b.includes(`aria-label="${name}"`)), name + ' fold button is named');
  const bar = h.slice(h.indexOf('class="hn-bar"'));
  assert.match(bar, /data-app="budget"/, 'the tab bar takes the open app');
  assert.equal((bar.match(/class="hn-tab"/g) || []).length, 4);
  assert.match(bar, /href="#apps" class="hn-tab" data-act="nav\|apps" aria-current="page"/, 'an open app selects Apps');
  assert.ok(!/quick\.open|side-add|tab-add/.test(h), 'no New button anywhere');
  assert.ok(h.includes('data-shell="brand"') && h.includes('data-act="open|clock"') && h.includes('data-act="weather.open"') && h.includes('data-act="hn.me"'));
  assert.equal(initials('Alex Rivera'), 'AR'); assert.equal(initials(''), '?');
  assert.match(clockWords(new Date(2026, 11, 22, 9, 41)).time, /9:41/);
});
test('the Wrenna set: every file the pages use exists, the manifest and the door pages point at it', async () => {
  const fs = await import('node:fs'), { BRAND_FILES, BRAND } = await import('../core/brand.js'), root = new URL('../', import.meta.url);
  for (const f of BRAND_FILES) assert.ok(fs.existsSync(new URL(f, root)), f);
  const man = JSON.parse(fs.readFileSync(new URL('app/home-hub.webmanifest', root), 'utf8')), manUrl = new URL('app/home-hub.webmanifest', root);
  assert.equal(man.name, BRAND.name); assert.equal(man.short_name, BRAND.name);
  for (const i of man.icons) assert.ok(fs.existsSync(new URL(i.src, manUrl)) && /wrenna/.test(i.src), i.src);
  assert.ok(man.icons.some((i) => i.purpose === 'maskable'));
  for (const d of ['app/index.html', 'app/budget/index.html', 'app/training/index.html']) {
    const page = new URL(d, root), h = fs.readFileSync(page, 'utf8');
    assert.match(h, new RegExp(`<title>[^<]* · ${BRAND.name}</title>`)); const icons = [...h.matchAll(/<link rel="(?:icon|apple-touch-icon)" href="([^"]+)"/g)].map((m) => m[1]);
    assert.ok(icons.length === 4 && icons.every((x) => fs.existsSync(new URL(x, page))), d + ' ' + icons);
  }
});
