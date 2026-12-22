// app/old-routing.js in a vm: a released app's old page goes to its new door before anything else runs (also inside the Hub's viewer,
// where it moves the whole Hub tab); the Hub's opener and its links go to the door; unreleased apps and ?old=1 are untouched.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const SRC = fs.readFileSync(new URL('./old-routing.js', import.meta.url), 'utf8');
const BASE = 'https://hub.test/ironlog/';
function run(page, released, { framed = false } = {}) {
  const log = [], listeners = {};
  const loc = (href) => ({ href, origin: 'https://hub.test', pathname: new URL(href).pathname, search: new URL(href).search, replace: (u) => log.push(['replace', u]), assign: (u) => log.push(['assign', u]) });
  const top = { location: loc(BASE + 'index.html') }; top.location.assign = (u) => log.push(['top', u]);
  const w = { location: loc(BASE + page), HUB_RELEASE: { has: (id) => released.includes(id) }, stop: () => log.push(['stop']), addEventListener: () => {} };
  w.top = framed ? top : w;
  const styles = []; const d = { head: { appendChild: (e) => styles.push(e) }, createElement: () => ({}), readyState: 'loading', write: (h) => log.push(['write', h]), currentScript: { src: BASE + 'app/old-routing.js' }, documentElement: { style: {} }, addEventListener: (t, f) => { listeners[t] = f; } };
  if (page === 'index.html') w.openAppFrame = (u) => log.push(['frame', u]);
  vm.runInNewContext(SRC, { window: w, document: d, URL });
  return { w, d, log, listeners, styles };
}
const plain = (v) => JSON.parse(JSON.stringify(v));

test('a released app\'s old page goes to its door at once; the rest of the old page never runs (inert text); hidden meanwhile', () => {
  const { log, d } = run('apps/budget.html?profile=X', ['budget']);
  assert.deepEqual(plain(log), [['replace', BASE + 'app/budget/'], ['write', '<plaintext style="display:none">']]); assert.ok(!log.some((x) => x[0] === 'stop'), 'never window.stop (it would cancel the move)'); assert.equal(d.documentElement.style.visibility, 'hidden');
  assert.deepEqual(plain(run('gym/index.html', ['training']).log)[0], ['replace', BASE + 'app/training/']);
  assert.deepEqual(plain(run('gym/', ['training']).log)[0], ['replace', BASE + 'app/training/']);
  assert.deepEqual(plain(run('apps/calendar.html', ['today']).log)[0], ['replace', BASE + 'app/#/calendar']);
  assert.deepEqual(plain(run('apps/clock.html', ['clock']).log)[0], ['replace', BASE + 'app/clock/']);
});
test('inside the Hub\'s app viewer it moves the whole Hub tab (the Hub stays in the history)', () => {
  assert.deepEqual(plain(run('apps/diet.html', ['diet'], { framed: true }).log)[0], ['top', BASE + 'app/diet/']);
});
test('unreleased apps, ?old=1 and pages that are not app pages are untouched', () => {
  assert.deepEqual(run('apps/budget.html', ['diet']).log, []);
  assert.deepEqual(run('apps/budget.html?old=1', ['budget']).log, []);
  assert.deepEqual(run('apps/checklist.html', ['budget', 'today']).log, []);
  assert.deepEqual(run('apps/budget.html', []).log, []);
});
test('the Hub: openAppFrame and links to old pages open the door for released apps only', () => {
  const r = run('index.html', ['budget', 'clock']);
  r.w.openAppFrame('apps/budget.html?profile=X', 'Budget'); r.w.openAppFrame('apps/todo.html', 'To-Do'); r.w.openAppFrame('apps/clock.html', 'Clock');
  assert.deepEqual(plain(r.log), [['assign', BASE + 'app/budget/'], ['frame', 'apps/todo.html'], ['assign', BASE + 'app/clock/']]);
  let prevented = 0; const ev = (href) => ({ target: { closest: () => ({ getAttribute: () => href }) }, preventDefault: () => { prevented++; }, stopPropagation() {} });
  r.listeners.click(ev('apps/budget.html')); r.listeners.click(ev('apps/grocery.html')); r.listeners.click(ev('https://elsewhere.test/apps/budget.html'));
  assert.equal(prevented, 1); assert.deepEqual(plain(r.log).slice(-1)[0], ['assign', BASE + 'app/budget/']);
  assert.equal(r.w.HUB_ROUTING.target('apps/budget.html'), BASE + 'app/budget/'); assert.equal(r.w.HUB_ROUTING.target('apps/grocery.html'), null);
});
// The live-file wiring (index.html, sw.js, apps/*.html, gym/) is held as a patch until the CEO's go (docs/RELEASE.md); this checks it once applied.
const wired = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8').includes('app/old-routing.js');
test('every old app page loads app/config.js and app/old-routing.js before anything else; the Hub loads both after its own scripts', { skip: wired ? false : 'live wiring held (work/live-hub-routing.patch); tools/release/routing-check.js --patch checks it' }, () => {
  const pages = ['apps/todo.html', 'apps/diet.html', 'apps/schedule.html', 'apps/grocery.html', 'apps/chores.html', 'apps/skin.html', 'apps/budget.html', 'apps/pledge.html', 'apps/calendar.html', 'apps/clock.html', 'gym/index.html'];
  for (const f of pages) {
    const h = fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8'), first = h.indexOf('<script');
    assert.equal(first, h.indexOf('<script src="../app/config.js?v='), f + ': config.js is the first script'); assert.ok(h.indexOf('../app/old-routing.js?v=') > first && h.indexOf('../app/old-routing.js?v=') < h.indexOf('<script', first + 10) + 200, f);
  }
  const hub = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(hub.indexOf('app/old-routing.js?v=') > hub.indexOf('assets/app.js?v=') && hub.indexOf('app/config.js?v=') < hub.indexOf('app/old-routing.js?v='));
  const sw = fs.readFileSync(new URL('../sw.js', import.meta.url), 'utf8'); assert.ok(sw.includes("'./app/old-routing.js'") && sw.includes("'./app/config.js'"));
  assert.ok(!/new-app-link|Try the new/.test(hub), 'no "Try the new" row (CEO 2026-12-21)');
});

test('the Hub hides ONLY the released apps\' own widgets (Today, laptop, phone home), in place', () => {
  const r = run('index.html', ['budget', 'training', 'today', 'water', 'clock']), css = r.styles.map((x) => x.textContent).join('');
  for (const t of ['budget', 'training', 'agenda', 'water']) assert.ok(css.includes('.widget-card[data-widget-type="' + t + '"]'), t);
  for (const k of ['budget', 'gym', 'agenda', 'water', 'clock']) assert.ok(css.includes('.w[data-wk="' + k + '"]'), k);
  for (const t of ['todo', 'diet', 'cook', 'schedule', 'chores', 'notes', 'photos', 'quicklinks', 'activity']) assert.ok(!css.includes('"' + t + '"'), t + ' stays');
  assert.match(css, /visibility:hidden!important/); assert.ok(!/display:\s*none/.test(css), 'hidden in place: nothing else moves');
  assert.equal(run('index.html', []).styles.length, 0, 'nothing released: no style at all');
});

test('Ctrl / Cmd / Shift / middle click on a released app link is left to the browser (a new tab opens the old page, which forwards itself)', () => {
  const r = run('index.html', ['budget']); let prevented = 0;
  for (const mod of [{ ctrlKey: true }, { metaKey: true }, { shiftKey: true }, { button: 1 }]) r.listeners.click({ ...mod, target: { closest: () => ({ getAttribute: () => 'apps/budget.html' }) }, preventDefault: () => { prevented++; }, stopPropagation() {} });
  assert.equal(prevented, 0); assert.equal(r.log.length, 0);
});

test('Water and Clock are released on their own: neither releases Calendar, the Today page or its agenda', () => {
  const released = ['clock', 'pledge', 'chores', 'budget', 'schedule', 'todo', 'water', 'skin', 'diet'];       // Release 1
  assert.deepEqual(run('apps/calendar.html', released).log, []);
  assert.equal(run('index.html', released).w.HUB_ROUTING.target('apps/calendar.html'), null);
  const css = run('index.html', ['water', 'clock']).styles.map((x) => x.textContent).join('');
  assert.ok(!css.includes('agenda'), 'the Today widgets stay');
  assert.deepEqual(run('apps/clock.html', ['water']).log, []);
});

test('Training released: someone who chose the Classic look lands in the new Training too, from every way into the old page', () => {
  // the choice is saved on the device and read by gym/gym-v2.js; routing runs first and never looks at it
  assert.match(fs.readFileSync(new URL('../gym/gym-v2.js', import.meta.url), 'utf8'), /localStorage\.getItem\('gym-look'\)==='classic'/);
  for (const page of ['gym/index.html', 'gym/', 'gym/index.html?source=pwa', 'gym/index.html?profile=X']) assert.deepEqual(plain(run(page, ['training']).log)[0], ['replace', BASE + 'app/training/'], page);
  assert.deepEqual(plain(run('gym/index.html', ['training'], { framed: true }).log)[0], ['top', BASE + 'app/training/']);
  assert.ok(!SRC.includes("getItem('gym-look')"), 'no way for the saved choice to keep the old page');
  assert.deepEqual(run('gym/index.html', ['diet']).log, [], 'not released: Classic stays as it was');
});
