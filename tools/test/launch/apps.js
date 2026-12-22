// Per-app facts for tools/test/launch-check.js: which page each check opens, which files belong to the app, its feature-id prefix.
// One place, so every launch line looks at the same page and the same files.
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '../../..');
const APPS = ['today', 'training', 'diet', 'water', 'skin', 'pledge', 'grocery', 'budget', 'chores', 'notes', 'todo', 'schedule', 'calendar', 'clock'];
// feature ids in docs/features/<doc>.md (home map rows); water and notes have no list of their own
const PREFIX = { today: 'HUB', training: 'TRN', diet: 'DIET', todo: 'TODO', clock: 'CLK', schedule: 'SCH', calendar: 'CAL', pledge: 'PLG', skin: 'SKN', chores: 'CHR', grocery: 'GRO', budget: 'BUD' };
const exists = (f) => fs.existsSync(path.join(ROOT, f));
// the app's real door (what a person opens)
function door(app) {
  if (app === 'today') return 'app/index.html';
  if (exists(`app/${app}/index.html`)) return `app/${app}/index.html`;
  return `app/index.html#${app}`;
}
// the page the screen checks run on (the dev page draws the app's widget with sample data, as the earlier reviews used)
function screen(app) {
  if (app === 'today') return 'app/index.html';
  if (app === 'training') return 'app/index.html?widgets=training:L';
  if (app === 'budget') return 'features/budget/preview.html?widgets=budget:L';
  if (exists(`features/${app}/dev.html`)) return `features/${app}/dev.html?widgets=${app}:L`;
  return `app/index.html?widgets=${app}:L`;
}
// the app's own source folders and files (A12 safe scan, A14 tests, A17 token lint)
function files(app, { tests = false, live = false } = {}) {
  const dirs = [`features/${app}`, `engines/${app}`, `app/${app}`].filter(exists);
  const extra = ['diet', 'todo', 'clock'].includes(app) ? [`apps/${app}-v2.css`, `apps/${app}-v2.js`] : app === 'training' ? ['gym/gym-v2.css', 'gym/gym-v2.js'] : [];
  const out = [];
  const walk = (d) => { for (const e of fs.readdirSync(path.join(ROOT, d), { withFileTypes: true })) { const f = d + '/' + e.name; if (e.isDirectory()) { if (e.name !== 'node_modules') walk(f); } else out.push(f); } };
  dirs.forEach(walk);
  for (const f of extra) if (exists(f)) out.push(f);
  const isTest = (f) => /\.test\.m?js$/.test(f);
  // the live old Hub (gym/, apps/*, index.html, sw.js, budget.html) is untouchable: never judged as new-app quality.
  // files(app, {live: true}) lists the app's live files so a check can show them as "live, not counted".
  return out.filter((f) => (live ? LIVE.test(f) : !LIVE.test(f))).filter((f) => (tests ? isTest(f) : !isTest(f) && /\.(js|mjs|css|html)$/.test(f)));
}
const LIVE = /^(gym\/|apps\/|index\.html$|sw\.js$|budget\.html$)/;
// where the app's own controls live on its door (phone widget / door screen, laptop page), as tools/test/doors-open.js finds them;
// the shell (side nav, phone bar, search, weather, profile) is outside these and is checked on its own
function roots(app) {
  if (app === 'today') return '.widget, .td-hero, .today';
  return `.door-screen, .widget[data-type="${app}"], [data-app="${app}"], .td-lap, .nt-lap, .g-lap, .d-page, .lp, .pa, .cl`;
}
const SHELL = '.hn-side, .hn-bar, .hn-top, .hn-tabs, .ns-spot, .view-bar';
const SHELL_ACT = /^(weather\.|hn\.|nav\||open\||quick\.|lay\.|set\.|stack\.|view\.back|search)/;
module.exports = { ROOT, APPS, PREFIX, door, screen, files, exists, roots, SHELL, SHELL_ACT, LIVE };
