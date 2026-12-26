#!/usr/bin/env node
// One deliberate break per launch line, applied INSIDE a disposable checkout (the GitHub runner), to prove each row of the launch report
// can turn FAIL (tools/test/launch-check.js --break A5). Refuses to run in a working tree unless LC_BREAK_OK=1 (GitHub sets CI=true).
// Idempotent: a second call for the same line does nothing. Never edits anything outside the runner's checkout.
//   node tools/test/launch/break.js <app> <line> [n]     A14 takes n = 1, 2 or 3: one of the app's three real code breaks (a14-breaks.js)
// Exit 3 when the break cannot be applied (its text is gone): the job then runs the line unbroken, so it reads as NOT caught, never as caught.
const fs = require('fs'), path = require('path'), A = require('./apps');
const [app, line, which] = process.argv.slice(2);
if (!process.env.CI && !process.env.LC_BREAK_OK) { console.log('break.js: refused, not a CI checkout (set LC_BREAK_OK=1 in a throwaway copy)'); process.exit(2); }
const R = (f) => path.join(A.ROOT, f), mark = R(`.lc-break-${line}${which ? '-' + which : ''}`);
if (fs.existsSync(mark)) process.exit(0);
const cssOf = (dir) => (A.exists(dir) ? fs.readdirSync(R(dir)).filter((f) => f.endsWith('.css')).map((f) => dir + '/' + f) : []);
const appCss = () => [...cssOf(`features/${app}`), 'design/kit/base.css'];
const append = (files, text) => { for (const f of files) fs.appendFileSync(R(f), '\n' + text + '\n'); };
const sub = (f, from, to) => { const t = fs.readFileSync(R(f), 'utf8'); if (!t.includes(from)) throw new Error(`break ${line}: "${from.slice(0, 40)}" not in ${f}`); fs.writeFileSync(R(f), t.replace(from, to)); };
const B = {
  // a feature of the original loses its home
  A1: () => { const pre = A.PREFIX[app]; if (pre) for (const f of fs.readdirSync(R('docs/features')).filter((x) => /^home-map-.*\.md$/.test(x) && !/unhomed|placements/.test(x))) { const t = fs.readFileSync(R('docs/features/' + f), 'utf8'), re = new RegExp('^(\\| ' + pre + '-\\d+ \\|[^|]*\\| )(\\w[\\w-]*)( \\|)', 'm'); if (re.test(t)) { fs.writeFileSync(R('docs/features/' + f), t.replace(re, '$1UNHOMED$3')); break; } }
    const rd = R(`features/${app}/README.md`); if (fs.existsSync(rd)) fs.writeFileSync(rd, fs.readFileSync(rd, 'utf8').replace(/parity/gi, 'p-rity')); },
  // a daily job needs a control that is not there (the tap counter stops: FAIL)
  A2: () => { for (const f of fs.readdirSync(R('tools/test/jobs')).filter((x) => x.startsWith(app + '-') && x.endsWith('.json'))) { const j = JSON.parse(fs.readFileSync(R('tools/test/jobs/' + f), 'utf8')); if (Array.isArray(j) && j[0] && Array.isArray(j[0].steps)) { j[0].steps.unshift({ click: '#lc-break-no-such-control' }); fs.writeFileSync(R('tools/test/jobs/' + f), JSON.stringify(j)); } } },
  // the app is not drawn on its door
  A3: () => append(appCss(), `.widget[data-type="${app}"], .door-screen, .lp, .pa, .d-page, .g-lap, .td-lap, .nt-lap { display: none !important; }`),
  // the navigation is gone
  A4: () => append(['features/nav.css'], '.hn-side, .hn-bar, .hn-tabs, nav { display: none !important; }'),
  // faint text everywhere in the app
  A5: () => append(appCss(), '* { color: #cfcfcf !important; }'),
  // white labels on white buttons
  A6: () => append(appCss(), 'button, [data-act], [role=button] { color: #fafafa !important; background: #ffffff !important; }'),
  // view-only offers everything
  A9: () => { sub('features/view-only.js', 'export function allowed(app, act, may) {', 'export function allowed(app, act, may) { return true;'); sub('features/view-only.js', 'export function strip(el, app, may) {', 'export function strip(el, app, may) { return;'); sub('features/view-only.js', 'export const editable = (app, may) =>', 'export const editable = (app, may) => true || '); },
  // the service worker caches nothing
  A11: () => { for (const f of ['app/sw.js', 'sw.js']) if (A.exists(f)) fs.writeFileSync(R(f), "self.addEventListener('install', () => self.skipWaiting()); self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim())); self.addEventListener('fetch', () => {});\n"); },
  A11s: () => B.A11(),
  // a personal email and a safety claim in the app's code (built here, so no such text is ever in the repo)
  A12: () => fs.writeFileSync(R(`features/${app}/zz-lc-break.js`), `export const who = '${['pat', 'person'].join('.')}${'@'}${['mailbox', 'lc', 'net'].join('-').replace(/-net$/, '.net')}';\nexport const say = '${'This is safe ' + 'to eat'}';\n`),
  // the copier changes one field of every record of this app
  A13: () => { const w = require(R('tools/release/apps')).APPS[app].writes; sub('src/migration/util.js', 'out[path] = Object.assign({ owner, createdBy: by, createdAt: t, updatedBy: by, updatedAt: t, migratedFrom: oldRef }, data);', `out[path] = Object.assign({ owner, createdBy: by, createdAt: t, updatedBy: by, updatedAt: t, migratedFrom: oldRef }, data); if (${w}.test(path)) { const k = Object.keys(data || {})[0]; if (k) out[path][k] = 'lc-break'; }`); },
  // one real behaviour of the app broken in its code (a14-breaks.js, three per app, one per job): the app's own tests must FAIL
  A14: () => { const set = require('./a14-breaks').BREAKS[app] || [], b = set[(+which || 1) - 1]; if (!b) throw new Error(`break A14: no break ${which || 1} for ${app}`); sub(b[0], b[2], b[3]); console.log(`break.js: A14 #${which || 1} ${b[0]}: ${b[1]}`); },
  // every time on the screens written 24-hour, whatever the setting (Auto in en-US is 12-hour: strays)
  A7: () => sub('core/ui/time-text.js', 'export const timeText = (t) => clockText(t, timeOptions());', "export const timeText = (t) => clockText(t, { ...timeOptions(), hours: '24' });"),
  // Today stops removing what a widget below already shows
  A16: () => sub('features/today/dedupe.js', 'export function dedupeScreen(root) {', 'export function dedupeScreen(root) { return;'),
  // hand-written values in the app's CSS
  A17: () => append(cssOf(`features/${app}`).slice(0, 1).concat(cssOf(`features/${app}`).length ? [] : ['design/kit/base.css']), '.lc-break { color: #123456; border-radius: 7px; transition: opacity 230ms cubic-bezier(.2,.8,.2,1); }'),
};
if (!B[line]) { console.log(`break.js: no break for ${line}`); process.exit(2); }
try { B[line](); } catch (e) { console.log('break.js: NOT APPLIED ' + e.message); process.exit(3); }
fs.writeFileSync(mark, ''); console.log(`break.js: ${line} broken for ${app}`);
