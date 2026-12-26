#!/usr/bin/env node
/* Release build (A-6): bundles and minifies the new app into dist/ with esbuild. No build step is needed to develop; this is the CI release step.
     node tools/release/build.js [--out dist] [--no-minify] [--lenient]
   esbuild is an npm dev dependency (`npm i -D esbuild`); if it is not in node_modules the global install is tried.
   What it makes (the dev tree is not touched):
     dist/assets/boot-<hash>.js + chunk-<hash>.js   ONE entry (doors/boot.js) with code splitting: every import() in the source (seed, apps, engines,
                                                    sheets, app pages) becomes its own chunk, loaded on demand. Every door shares the shell chunks
                                                    (cached once), so the second door opens from cache.
     dist/design/kit/index-<hash>.css, dist/features CSS   minified and hashed; the kit and Today CSS are in the page, each app's CSS is linked
                                                    by lazy.js when its widget first draws (through window.__assets, written into every page).
     dist/app/(all)index.html                        the door pages, rewritten to the hashed files, with <link rel=modulepreload> for the shell chunks.
     dist/app/sw.js                                 the service worker with PRECACHE = every shell file (names carry the hash, so VERSION = hash of the list).
     dist/manifest.json                             source path -> dist path, sizes (raw / gzip).
   Files that find a neighbour with new URL('./x', import.meta.url) (app CSS, exercises.json) get a copy next to the chunks (dist/assets/). */
const fs = require('fs'), path = require('path'), zlib = require('zlib'), crypto = require('crypto'), { purge, splitLooks, splitConditional, splitBoard, makeUsed, flatNames } = require('./css.js'), budget = require('./budget.js');
const ROOT = path.resolve(__dirname, '../..'), argv = process.argv.slice(2), arg = (k, d) => { const i = argv.indexOf('--' + k); return i < 0 ? d : argv[i + 1]; };
const OUT = path.resolve(ROOT, arg('out', 'dist')), MIN = !argv.includes('--no-minify'), LENIENT = argv.includes('--lenient');   // --lenient: a missing import becomes an empty module with a warning (a measuring build while someone else is mid-edit); never for release
function loadEsbuild() { for (const p of ['esbuild', '/opt/npm-tools/node_modules/esbuild', path.join(ROOT, 'node_modules/esbuild'), ...(process.env.NODE_PATH || '').split(path.delimiter).filter(Boolean).map((d) => path.join(d, 'esbuild'))]) { try { return require(p); } catch {} }
  try { const g = require('child_process').execSync('npm root -g', { encoding: 'utf8' }).trim(); return require(path.join(g, 'esbuild')); } catch {} throw new Error('esbuild not found: run `npm i -D esbuild`'); }
const esbuild = loadEsbuild();
const rel = (f) => path.relative(ROOT, f).split(path.sep).join('/'), gz = (b) => zlib.gzipSync(b, { level: 9 }).length;
const walk = (d, o = []) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); e.isDirectory() ? walk(f, o) : o.push(f); } return o; };
const NOTICE_FILES = ['vendor/NOTICES.txt', 'vendor/zxing/LICENSE.txt', 'design/kit/fonts/LICENSE-Inter.txt', 'design/kit/fonts/LICENSE-Newsreader.txt'];   // vendor/NOTICES.txt
const put = (to, data) => { fs.mkdirSync(path.dirname(path.join(OUT, to)), { recursive: true }); fs.writeFileSync(path.join(OUT, to), data); };

(async () => {
  fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
  const noTests = { name: 'no-tests', setup(b) { b.onLoad({ filter: /\.test\.js$/ }, () => ({ contents: 'export {}', loader: 'js' })); } };   // import('./' + name + '.js') makes esbuild glob the folder, tests included
  const lenient = { name: 'lenient', setup(b) { b.onResolve({ filter: /^\.\.?\// }, (a) => { if (a.namespace !== 'file' || fs.existsSync(path.resolve(a.resolveDir, a.path)) || fs.existsSync(path.resolve(a.resolveDir, a.path.replace(/\.js$/, '') + '.js'))) return null; console.warn('MISSING (lenient): ' + path.relative(ROOT, a.resolveDir) + ' -> ' + a.path); return { path: a.path, namespace: 'missing' }; }); b.onLoad({ filter: /.*/, namespace: 'missing' }, () => ({ contents: 'export {}', loader: 'js' })); } };
  const common = { plugins: LENIENT ? [noTests, lenient] : [noTests], absWorkingDir: ROOT, bundle: true, minify: MIN, write: true, metafile: true, logLevel: 'warning', legalComments: 'none' };
  // 1a. One shell chunk. esbuild puts two modules in one file only when the same entry points reach them; the shell was 38 files, and each was compressed
  //     alone (about 10 KB more on every door) and waited for its own request. Every other module also imports a virtual barrel of the shell, so all of the
  //     shell has the same reach and lands in one chunk. Importing what is already loaded runs nothing again. (tools/release/shell-chunk.js)
  // 1b. Each listed app's peek (its first paint) as one chunk too (shell-chunk.js `peeks`)
  const PEEK_GROUPS = (arg('peek-groups', process.env.PEEK_GROUPS || 'training,diet,chores')).split(',').filter(Boolean);
  const shellChunk = await require('./shell-chunk.js')(esbuild, ROOT, ['doors/boot.js', 'features/app.js', 'features/shell.js', 'features/integration/lazy.js', 'features/integration/hub-core.js', 'doors/app-entry.js'], { peeks: PEEK_GROUPS });
  // 1. JavaScript: one entry, code splitting
  const js = await esbuild.build({ ...common, plugins: [shellChunk, ...common.plugins], entryPoints: { boot: 'doors/boot.js' }, format: 'esm', splitting: true, target: 'es2022', outdir: path.join(OUT, 'assets'), entryNames: '[name]-[hash]', chunkNames: 'chunk-[hash]' });
  const outs = Object.entries(js.metafile.outputs).map(([f, m]) => ({ file: rel(path.resolve(ROOT, f)).replace(/^.*?(?=assets\/)/, ''), m }));
  for (const o of outs) if ((o.m.entryPoint || '').startsWith('stand-in:')) o.m.entryPoint = rel(o.m.entryPoint.slice('stand-in:'.length));       // shell-chunk.js: an import() of a shell module goes through a stand-in
  const entry = outs.find((o) => o.m.entryPoint === 'doors/boot.js' && /\/boot-/.test('/' + o.file)).file, eager = new Set([entry]);
  const walkStatic = (f) => { const m = outs.find((o) => o.file === f).m; for (const i of m.imports) if (i.kind === 'import-statement') { const n = i.path.replace(/^.*?(?=assets\/)/, ''); if (!eager.has(n)) { eager.add(n); walkStatic(n); } } };
  walkStatic(entry);
  // the boot import()s the hub and Today's code at once (parallel with the first paint): they belong to the shell, so they are preloaded and precached too
  const part = (ep) => { const set = new Set(); const o = outs.find((x) => x.m.entryPoint === ep); if (o) { const save = new Set(eager); set.add(o.file); eager.add(o.file); walkStatic(o.file); for (const f of eager) if (!save.has(f)) set.add(f); for (const f of set) eager.delete(f); } return set; };
  const hubSet = part('features/integration/hub-core.js'), todaySet = part('features/today/today.js'), rulesSet = part('features/integration/hub-rules.js');
  // the shell's screens and the lazy registry are dynamic imports of the door (shorter scripts, not one long one): always loaded, so always preloaded
  for (const ep of ['features/app.js', 'features/integration/lazy.js']) for (const f of part(ep)) eager.add(f);
// Today's banner numbers and Add sheet are loaded by the shell but are Today's: preloaded on that door. Settings is kept for offline use.
// app/index.html also serves the other routes (#notes, #calendar): what only the Today screen runs is preloaded only when that is the screen being opened
const navSet = new Set(['features/app-sheets.js', 'features/today/quick-add.js', 'features/shell.js', 'features/chrome-tools.js'].flatMap((ep) => [...part(ep)])), todayOnly = new Set([...todaySet, ...part('features/today/day-feed.js')].filter((f) => !navSet.has(f)));
// a chunk that three or more others import is shared UI, not Today's: every route asks for it, so it stays preloaded
for (const f of [...todayOnly]) if (outs.filter((o) => o.m.imports.some((i) => i.kind === 'import-statement' && i.path.endsWith(f))).length >= 3) todayOnly.delete(f);
for (const ep of ['features/today/day-feed.js', 'features/app-sheets.js', 'features/today/quick-add.js', 'features/shell.js', 'features/chrome-tools.js']) for (const f of part(ep)) todaySet.add(f);
const laterSet = new Set(['doors/app-entry.js', 'features/today/settings.js', 'features/today/settings-prefs.js', 'features/today/settings-colours.js', 'features/today/banner-art.js', 'doors/dev-backends.js', 'doors/session.js', 'features/today/banner-pick.js',
  // every sheet Settings and Today open on demand: they must open offline too
  'features/today/settings-account.js', 'features/today/own-widgets.js', 'features/today/settings-automations.js', 'features/today/settings-voice.js', 'features/today/settings-switch.js', 'features/today/look-sync.js', 'features/today/weather.js', 'features/today/cards.js', 'features/notify/sheet.js', 'features/view-only.js', 'features/today/settings-sharing.js', 'features/integration/app-ports.js', 'features/today/frames.js', 'features/today/day-cards.js', 'features/today/pause.js', 'features/today/privacy.js', 'features/apps-edit.js', 'features/search-view.js', 'features/nav-menu.js', 'engines/notify/index.js', 'engines/notify/permission.js',
  // Diet's pages, sheets and setup, and the server calls, are all loaded on demand: they must open offline on first use too
  ...['register', 'peek', 'services', 'sheets-day', 'sheets-log', 'sheets-plan', 'sheets-app', 'why', 'insights', 'actions-log', 'cook-app', 'meals-app', 'actions-app', 'more', 'desktop', 'desk-views', 'setup', 'widget-views-wide', 'widget-views-single', 'widget-views-ring', 'widget-views', 'ref'].map((f) => `features/diet/${f}.js`),
  // the links between apps that an app's screens ask for on first use (energy from Training, Grocery and Water ports)
  ...fs.readdirSync(path.join(ROOT, 'features/integration/adapters')).filter((f) => f.endsWith('.js') && !f.endsWith('.test.js')).map((f) => `features/integration/adapters/${f}`),
  // and the engines Today's widgets and Quick add load on demand, so a first visit is enough to work offline
  ...['budget/engine', 'calendar/index', 'chores/index', 'clock/engine', 'diet/index', 'grocery/index', 'notes/index', 'pledge/index', 'schedule/index', 'skin/engine', 'todo/index', 'training/cardio', 'training/index', 'water/index'].map((e) => `engines/${e}.js`)].flatMap((ep) => [...part(ep)]));
  // A11: every screen of Clock, Pledge, Chores, Notes and Calendar (sheets, tool pages, sounds, automations), and Settings v2 (features/settings: every app's settings rows), opens offline on first use: every chunk their code can ask for, however late
  const OFFLINE = /^(features|engines)\/(clock|pledge|chores|laptop|notes|calendar|settings)\//, follow = (f) => { if (laterSet.has(f)) return; const o = outs.find((x) => x.file === f); if (!o) return; laterSet.add(f); for (const i of o.m.imports) if (i.kind === 'import-statement' || i.kind === 'dynamic-import') follow(i.path.replace(/^.*?(?=assets\/)/, '')); };
  for (const o of outs) if (o.m.entryPoint && OFFLINE.test(o.m.entryPoint) && !/\/(dev|sample)\.js$/.test(o.m.entryPoint)) follow(o.file);
  const eagerAll = () => [...eager, ...hubSet, ...todaySet];          // another door's page does not preload Today's code (loaded when needed)
  // 2. CSS: the kit, Today's and every feature's (each its own file, minified, hashed)
  const cssIn = ['design/kit/index.css', 'features/today/today.css', ...walk(path.join(ROOT, 'features')).filter((f) => f.endsWith('.css')).map(rel).filter((f) => f !== 'features/today/today.css' && f !== 'features/today/today-layout.css')];   // today-layout.css is @imported by today.css (bundled into it)
  const css = await esbuild.build({ ...common, entryPoints: cssIn, outdir: OUT, outbase: ROOT, entryNames: '[dir]/[name]-[hash]', external: ['*.svg', '*.png', '*.woff2', '*.webp'] });
  const assets = {}; for (const [f, m] of Object.entries(css.metafile.outputs)) if (m.entryPoint) assets[m.entryPoint] = rel(path.resolve(ROOT, f)).replace(/^.*?(?=(design|features)\/)/, '');
  // 2b. purge: drop class selectors nothing built uses (JS chunks, door pages); the kit's per-look custom properties go to one small file per look
  const pagesSrc = walk(path.join(ROOT, 'app')).filter((f) => f.endsWith('.html')), htmlText = pagesSrc.map((f) => fs.readFileSync(f, 'utf8')).join('\n');
  const jsFiles = walk(path.join(OUT, 'assets')).filter((f) => f.endsWith('.js')), jsText = jsFiles.map((f) => fs.readFileSync(f, 'utf8')).join('\n'), corpus = jsText + '\n' + htmlText;
  const hash8 = (t) => crypto.createHash('sha1').update(t).digest('hex').slice(0, 8).toUpperCase(), purged = { before: 0, after: 0 };
  for (const [src, out] of Object.entries(assets)) {
    const f = path.join(OUT, out), r = process.env.NO_PURGE ? { css: fs.readFileSync(f, 'utf8'), before: 0, after: 0 } : purge(fs.readFileSync(f, 'utf8'), corpus); purged.before += r.before; purged.after += r.after; let css = r.css;
    if (src === 'design/kit/index.css' && !process.env.NO_SPLIT) { const sp = splitLooks(css); css = sp.common; for (const [look, t] of Object.entries(sp.looks)) { const to = `design/kit/look-${look}-${hash8(t)}.css`; put(to, t); assets['look:' + look] = to; }
      // the dark theme and the other looks' rules leave the common sheet: only someone who chose one downloads them (css.js splitConditional keeps the cascade)
      const c = splitConditional(css); css = c.base; for (const [name, t] of Object.entries(c.extras)) { const to = `design/kit/kit-${name}-${hash8(t)}.css`; put(to, t); assets['kit:' + name] = to; } }
    if (src === 'features/today/today.css' && !process.env.NO_SPLIT) { const sp = splitBoard(css), to = `features/today/today-board-${hash8(sp.board)}.css`; css = sp.base; put(to, sp.board); assets['today:board'] = to; }
    fs.writeFileSync(f, css);
  }
  // 2c. the icon sprite in two files: what the shell's own code and pages draw, and the rest (fetched only when one of those is drawn). Icons nothing uses are dropped.
  const sprite = fs.readFileSync(path.join(ROOT, 'design/kit/icons.svg'), 'utf8'), syms = [...sprite.matchAll(/<symbol[^>]*id="i-([^"]+)"[\s\S]*?<\/symbol>/g)].map((m) => ({ name: m[1], xml: m[0] }));
  const shellText = [...eagerAll()].map((f) => fs.readFileSync(path.join(OUT, f), 'utf8')).join('\n') + '\n' + htmlText + '\n' + fs.readFileSync(path.join(OUT, assets['features/today/today.css']), 'utf8') + (assets['today:board'] ? fs.readFileSync(path.join(OUT, assets['today:board']), 'utf8') : '');
  const word = (t, n) => new RegExp('(?<![\\w-])' + n.replace(/-/g, '\\-') + '(?![\\w-])').test(t), anyUse = makeUsed(corpus);
  const inShell = syms.filter((x) => word(shellText, x.name)), more = syms.filter((x) => !inShell.includes(x) && (word(corpus, x.name) || anyUse(x.name)));
  const svg = (a) => `<svg xmlns="http://www.w3.org/2000/svg" width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false"><defs>${a.map((x) => x.xml).join('')}</defs></svg>`;
  const shellSvg = svg(inShell), moreSvg = svg(more); assets['design/kit/icons.svg'] = `design/kit/icons-${hash8(shellSvg)}.svg`; put(assets['design/kit/icons.svg'], shellSvg);
  const iconMap = { file: `design/kit/icons-more-${hash8(moreSvg)}.svg`, names: more.map((x) => x.name) }; put(iconMap.file, moreSvg);
  const flat = flatNames(cssIn.filter((x) => x.startsWith('features/'))); for (const [f, b] of Object.entries(flat)) fs.copyFileSync(path.join(OUT, assets[f]), path.join(OUT, 'assets', b));       // unique by path (tools/release/css.js flatNames)
  // 3. files that chunks reach by new URL('./x', import.meta.url), and the icon sprite
  put('reference/cancel-guides.json', fs.readFileSync(path.join(ROOT, 'reference/cancel-guides.json'))); assets['reference/cancel-guides.json'] = 'reference/cancel-guides.json';
  put('reference/skin-clash.json', fs.readFileSync(path.join(ROOT, 'reference/skin-clash.json'))); assets['reference/skin-clash.json'] = 'reference/skin-clash.json';
  // self-hosted fonts (design/kit/fonts.css, review M7) sit beside the built kit CSS; the pinned barcode reader (features/grocery/camera.js ZXING) keeps its path
  for (const f of fs.readdirSync(path.join(ROOT, 'design/kit/fonts')).filter((x) => x.endsWith('.woff2'))) put('design/kit/fonts/' + f, fs.readFileSync(path.join(ROOT, 'design/kit/fonts', f)));
  for (const f of ['vendor/zxing/zxing-library-0.21.3.min.js']) { put(f, fs.readFileSync(path.join(ROOT, f))); assets[f] = f; }
  // the licence texts that must travel with the third-party files (release hardening 2026-12-26; tools/release/notices.test.js)
  for (const f of NOTICE_FILES) put(f, fs.readFileSync(path.join(ROOT, f)));
  { const ver = /export const SDK_VERSION = '([\d.]+)'/.exec(fs.readFileSync(path.join(ROOT, 'doors/sdk-pins.js'), 'utf8'))[1];       // the pinned Firebase SDK (doors/backends.js loadSdk), same path in dist
    const d = 'vendor/firebase/' + ver; for (const f of fs.readdirSync(path.join(ROOT, d))) put(d + '/' + f, fs.readFileSync(path.join(ROOT, d, f))); }
  const ex = 'features/training/library/exercises.json'; if (fs.existsSync(path.join(ROOT, ex))) put('assets/library/exercises.json', fs.readFileSync(path.join(ROOT, ex)));
  // 3b. the release switch (app/config.js) and the public Firebase web settings it reads, same paths as the source tree (docs/RELEASE.md)
  for (const f of ['app/config.js', 'assets/firebase-config.js']) { put(f, fs.readFileSync(path.join(ROOT, f))); assets[f] = f; }
  // config.js is on every door's first load and is half comments: they are stripped (not minified: hosting-config.js rewrites its `var PROJECT = '…';` line)
  put('app/config.js', fs.readFileSync(path.join(ROOT, 'app/config.js'), 'utf8').replace(/^\/\*[\s\S]*?\*\/\n/, '').replace(/^[ \t]*\/\/.*\n/gm, '').replace(/[ \t]{2,}\/\/ .*$/gm, ''));
  // 4. door pages
  const pages = walk(path.join(ROOT, 'app')).filter((f) => f.endsWith('.html')), mapJson = JSON.stringify(assets);
  // core/brand.js BRAND_FILES, read without running the browser module: every quoted design/brand/wrenna path plus the mascot set
  const brandSrc = fs.readFileSync(path.join(ROOT, 'core/brand.js'), 'utf8'), brandDir = 'design/brand/wrenna/';
  const brandFiles = [...new Set([...[...brandSrc.matchAll(/'((?:favicon|pwa|wordmark)\/[^']+|icon-[a-z-]+\.svg)'/g)].map((m) => brandDir + m[1]),
    ...fs.readdirSync(path.join(ROOT, brandDir, 'mascot')).filter((f) => /-24\.svg$/.test(f)).map((f) => brandDir + 'mascot/' + f)])].filter((f) => fs.existsSync(path.join(ROOT, f)));
  const shell = [...new Set([...pages.map((f) => rel(f)), 'app/config.js', 'assets/firebase-config.js', ...eager, ...hubSet, ...todaySet, ...rulesSet, ...laterSet, assets['design/kit/index.css'], assets['features/today/today.css'], ...(assets['today:board'] ? [assets['today:board']] : []), ...(assets['look:precision'] ? [assets['look:precision']] : []), ...Object.keys(assets).filter((k) => k.startsWith('kit:')).map((k) => assets[k]), assets['design/kit/icons.svg'], assets['features/notify/notify.css'], assets['features/today/today-settings.css'], assets['features/nav.css'], iconMap.file, ...brandFiles.filter((f) => f.endsWith('.svg')),
    assets['features/integration/app-entry.css'],
    ...cssIn.filter((x) => x.startsWith('features/')).map((x) => assets[x]),       // the flat copies of these are ALIASES below: cached, not downloaded twice
    // the shell (weather, search, nav, Settings on Ctrl+,) reaches lazy chunks and sheets from many places: rather than a list that goes stale, every
    // built chunk and every look and theme sheet is kept, so anything it asks for offline is there
    ...outs.map((o) => o.file).filter((f) => f.endsWith('.js')), ...Object.values(assets).filter((f) => f.endsWith('.css'))])];
  const version = 'r' + crypto.createHash('sha1').update(shell.join('|') + ['features/grocery/family-helper.html', 'features/grocery/family-helper.js', 'features/grocery/family-share-sw.js', 'features/notes/share-sw.js'].map((f) => fs.readFileSync(path.join(ROOT, f), 'utf8')).join('') + [...eager, ...Object.values(assets)].sort().join('|')).digest('hex').slice(0, 8);
  const snapJs = esbuild.transformSync(fs.readFileSync(path.join(ROOT, 'doors/snap.js'), 'utf8').replace(/'__SNAP_V__'/, JSON.stringify(version)), { minify: MIN }).code.trim();       // the snapshot reader, inlined in every page
  put('assets/warm-intl.js', esbuild.transformSync(fs.readFileSync(path.join(ROOT, 'doors/warm-intl.js'), 'utf8'), { minify: MIN }).code);
  shell.push('assets/warm-intl.js');
  const lookTag = (up) => `<link rel="stylesheet" href="${up(assets['look:precision'])}">`;
  const bootJs = esbuild.transformSync(fs.readFileSync(path.join(ROOT, 'doors/look-boot.js'), 'utf8'), { minify: MIN }).code.trim();       // saved theme and look, before the first paint
  // The common kit sheet and, right after it, the one extra sheet this person's saved theme or look needs (doors/door.js does the same later). Both are
  // written by a script that stands BEFORE any stylesheet: a script after one waits for it to arrive, which held up every later request by 0.1 s.
  const kitTag = (up, common) => { const m = Object.fromEntries(Object.keys(assets).filter((k) => k.startsWith('kit:')).map((k) => [k.slice(4), up(assets[k])])); if (!Object.keys(m).length) return common;
    return `<script>${esbuild.transformSync(`(function(d,c,m){var h=d.documentElement,t=h.getAttribute('data-theme'),f=m[h.getAttribute('data-look')]||((t==='dark'||t==='auto')&&m.dark);d.write(c+(f?'<link rel="stylesheet" href="'+f+'">':''))})(document,${JSON.stringify(common)},${JSON.stringify(m)})`, { minify: MIN }).code.trim()}</script>`; };
  put('app/home-hub.webmanifest', fs.readFileSync(path.join(ROOT, 'app/home-hub.webmanifest')));
  for (const f of ['icon-192.png', 'icon-512.png', 'icon-maskable-512.png']) put(f, fs.readFileSync(path.join(ROOT, f)));
  for (const f of brandFiles) put(f, fs.readFileSync(path.join(ROOT, f)));        // the Wrenna set the pages use (core/brand.js BRAND_FILES; favicons, PWA icons, marks, Wren)
  // a door that is not released (app/config.js RELEASED) starts on the dev backends: preload them too, or they arrive after two more round trips
  const released = JSON.parse((/var RELEASED = (\[[^\]]*\])/.exec(fs.readFileSync(path.join(ROOT, 'app/config.js'), 'utf8')) || [0, '[]'])[1].replace(/'/g, '"'));
  const devSet = [...laterSet].filter((e) => { const o = outs.find((x) => x.file === e); return o && o.m.entryPoint === 'doors/dev-backends.js'; });
  const withDeps = (l) => { const s = new Set(); const add = (f) => { if (s.has(f) || eager.has(f)) return; s.add(f); for (const i of outs.find((x) => x.file === f).m.imports) if (i.kind === 'import-statement') add(i.path.replace(/^.*?(?=assets\/)/, '')); }; l.forEach(add); return [...s]; };
  const devPre = withDeps(devSet);
  for (const f of pages) {
    const dir = path.dirname(f); let h = fs.readFileSync(f, 'utf8');
    const up = (t) => path.relative(dir, path.join(ROOT, t)).split(path.sep).join('/') || '.';
    h = h.replace(/<script src="[^"]*doors\/look-boot\.js"><\/script>/, () => `<script>${bootJs.replace(/(["'])warm-intl\.js\1/, JSON.stringify(up('assets/warm-intl.js')))}</script>`);
    h = h.replace(/<script src="[^"]*doors\/snap\.js"><\/script>/, () => `<script>${snapJs}</script>`);
    h = h.replace(/<link rel="stylesheet" href="([^"]+\.css)">/g, (all, href) => { if (/^https?:/.test(href)) return all; const k = rel(path.resolve(dir, href)); return assets[k] ? (k === 'design/kit/index.css' ? kitTag(up, `<link rel="stylesheet" href="${up(assets[k])}">`) + (assets['look:precision'] ? lookTag(up) : '') : `<link rel="stylesheet" href="${up(assets[k])}">` + (k === 'features/today/today.css' && rel(f) === 'app/index.html' && assets['today:board'] ? `<link rel="stylesheet" href="${up(assets['today:board'])}">` : '')) : all; });
    // #notes and #calendar on this page load like another door: the shell's Today parts (nav tools, Add sheet, Today's sheets, shared Today UI) are preloaded
    // only when Today is the screen being opened; on another route they load when the shell asks (no screen difference: tools/perf/shotdiff.js)
    const todayLate = rel(f) === 'app/index.html' && todaySet.size ? `;if(!/^#(?!today\\b)./.test(location.hash))document.write(${JSON.stringify([...todayOnly, ...[...todaySet].filter((e) => !todayOnly.has(e))].filter((e, i, a) => !eager.has(e) && !hubSet.has(e) && e !== entry && a.indexOf(e) === i).map((e) => `<link rel="modulepreload" href="${up(e)}">`).join(''))})` : '';
    h = h.replace(/<script type="module" src="[^"]*doors\/boot\.js"><\/script>/, `<script>window.__assets=${mapJson};window.__icons=${JSON.stringify(iconMap)}${todayLate}</script>\n` + [...eager, ...hubSet, ...(released.includes((/data-door="([a-z]+)"/.exec(h) || [])[1]) ? [] : devPre)].filter((e, i, a) => e !== entry && a.indexOf(e) === i).map((e) => `<link rel="modulepreload" href="${up(e)}">`).join('\n') + `\n<script type="module" src="${up(entry)}"></script>`);
    // the page's CSP (review M7) allows scripts from 'self' only: the scripts the build inlines (snapshot reader, asset map) are added by their sha256
    const inl = [...h.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => `'sha256-${crypto.createHash('sha256').update(m[1]).digest('base64')}'`);
    h = h.replace(/(<meta http-equiv="Content-Security-Policy" content="[^"]*script-src 'self')/, (m) => m + (inl.length ? ' ' + inl.join(' ') : ''));
    put(rel(f), h);
  }
  // 4a. the help centre's stylesheet (its pages, app/help/*.html, are handled with the door pages above; tools/release/help-pages.js)
  for (const f of ['app/help/help.css'].filter((x) => fs.existsSync(path.join(ROOT, x)))) { put(f, fs.readFileSync(path.join(ROOT, f))); shell.push(f); }
  // 4b. the grocery helper page (a link opens it; no shell): its script as one file at the same path (it finds vendor/ and assets/ from there), its page
  //     with the built kit CSS; and the share-target script app/sw.js imports
  const helperDir = 'features/grocery/', helper = [helperDir + 'family-helper.html', helperDir + 'family-helper.js', helperDir + 'family-share-sw.js'], noteShare = 'features/notes/share-sw.js';
  await esbuild.build({ ...common, entryPoints: [helper[1]], format: 'esm', target: 'es2022', outfile: path.join(OUT, helper[1]) });
  put(helper[0], fs.readFileSync(path.join(ROOT, helper[0]), 'utf8').replace('<link rel="stylesheet" href="../../design/kit/index.css">', `<link rel="stylesheet" href="../../${assets['design/kit/index.css']}">` + (assets['kit:dark'] ? `<link rel="stylesheet" href="../../${assets['kit:dark']}">` : '') + (assets['look:precision'] ? `<link rel="stylesheet" href="../../${assets['look:precision']}">` : '')));
  put(helper[2], fs.readFileSync(path.join(ROOT, helper[2])));
  put(noteShare, fs.readFileSync(path.join(ROOT, noteShare)));
  shell.push(...helper, noteShare);
  // 5. service worker: precache the shell (door pages, eager JS, kit + Today CSS, icons); everything else is cached when first used
  let sw = fs.readFileSync(path.join(ROOT, 'app/sw.js'), 'utf8');
  if (!/const PRECACHE = null;/.test(sw) || !/const ALIASES = \{\};/.test(sw) || !/const VERSION = '[^']*';/.test(sw)) throw new Error('app/sw.js lacks the PRECACHE / VERSION lines the build replaces');
  // a chunk asks for some sheets by their flat name (new URL('./x.css', import.meta.url)), the screens by the hashed one: the same bytes, so the worker
  // downloads the hashed file and keeps it under both names
  const aliases = Object.fromEntries(Object.entries(flat).map(([f, b]) => ['assets/' + b, assets[f]]));
  put('app/sw.js', sw.replace(/const PRECACHE = null;/, `const PRECACHE = ${JSON.stringify(shell)};`).replace(/const ALIASES = \{\};/, `const ALIASES = ${JSON.stringify(aliases)};`).replace(/const VERSION = '[^']*';/, `const VERSION = '${version}';`));
  // 5a. the landing site (tools/release/site.js): site/ is the root of dist/, the landing at /, the app at /app/
  const site = require('./site.js').copySite({ root: ROOT, out: OUT, put });
  console.log(`site: ${site.files.length} files at the root (the landing), ${site.extra.length} more it names from outside site/`);
  await require('./build-admin.js').build({ root: ROOT, out: OUT, esbuild, minify: MIN });       // the admin site, dist/admin/ (docs/ADMIN.md)
  // 5b. per-widget first-paint budget (tools/release/budget.js, widget-budget.json): fails the build when an app exceeds the budget or its recorded debt
  const lazyMod = await import(require('url').pathToFileURL(path.join(ROOT, 'features/integration/lazy.js')).href), specFile = path.join(ROOT, 'tools/release/widget-budget.json');
  const spec = fs.existsSync(specFile) ? JSON.parse(fs.readFileSync(specFile, 'utf8')) : { budgetKB: 8, debt: {} };
  const rows = budget.measure({ root: ROOT, outs, outDir: OUT, shell: new Set([...eager, ...hubSet]), assets, appOf: lazyMod.APP_OF, css: lazyMod.CSS, peekCss: lazyMod.PEEK_CSS });
  if (argv.includes('--write-budget')) { spec.debt = Object.fromEntries(rows.filter((r) => r.total > (spec.budgetKB || 8) * 1024).map((r) => [r.app, Math.ceil(r.total / 102.4) / 10])); fs.writeFileSync(specFile, JSON.stringify(spec, null, 2) + '\n'); }
  const verdict = budget.check(rows, spec); var budgetFail = verdict.fail.length > 0; console.log(budget.report(rows, verdict)); put('widget-budget.json', JSON.stringify(rows, null, 1));
  // 6. manifest and report
  const files = walk(OUT).filter((f) => !f.endsWith('manifest.json')).map((f) => ({ f: path.relative(OUT, f).split(path.sep).join('/'), raw: fs.statSync(f).size, gz: gz(fs.readFileSync(f)) }));
  put('manifest.json', JSON.stringify({ version, entry, eager: [...eager], hub: [...hubSet], today: [...todaySet], assets, shell, files }, null, 1));
  const sum = (a, k) => a.reduce((s, x) => s + x[k], 0), pick = (set) => files.filter((x) => set.some((p) => x.f === p));
  const first = pick([...eager, ...hubSet, assets['design/kit/index.css'], assets['features/today/today.css'], ...(assets['look:precision'] ? [assets['look:precision']] : []), assets['design/kit/icons.svg']]);
  console.log(`dist: ${files.length} files, ${(sum(files, 'raw') / 1024).toFixed(0)} KB raw / ${(sum(files, 'gz') / 1024).toFixed(0)} KB gzip; version ${version}`);
  console.log(`shell (a door's JS ${eager.size + hubSet.size} files + kit CSS + Today CSS + icons; Today's code, ${todaySet.size} files, loads on the Today door): ${(sum(first, 'raw') / 1024).toFixed(0)} KB raw / ${(sum(first, 'gz') / 1024).toFixed(0)} KB gzip, ${first.length} files + the page`);
  if (budgetFail && !argv.includes('--no-budget')) { console.error('\nBuild failed: a widget is over its first-paint budget (see the list above). Fix it, or record the debt with --write-budget (debts only go down).'); process.exit(1); }
})().catch((e) => { console.error(e.message || e); process.exit(1); });
