#!/usr/bin/env node
// One-time migration (2026-12-22): splits the three approved landing concepts (design/landing-c1.html, -c2, -c3) into section modules
// under site/landing/sections/<id>/ (section.html + section.css) and a kit per concept under site/landing/kits/<family>/kit.css.
// The JavaScript of each section was rewritten by hand (section.js, kit.js); this tool only moves markup and CSS, so it can be rerun
// while the split is checked against the originals. Run: NODE_PATH=$(npm root -g) node tools/landing/split.mjs
//   - CSS: every rule goes to the section whose markup its selector starts in (tables below), else to the concept's kit; every selector
//     is scoped under the section root (.ls-<id>) or the kit root (.lp-<family>); :root/html/body become that root; keyframes get the family prefix.
//   - HTML: ids are prefixed with the section id except page anchors; links to the old mockups go to the app; asset paths start with @root/.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { parse, splitList, scopeSelector, subjectKey, renameKeyframes, serialize } from './css-scope.mjs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const OUT = path.join(ROOT, 'site/landing');

const FAMILIES = {
  c1: {
    file: 'design/landing-c1.html',
    state: { '.cine': '.is-cine', '.paused': '.is-paused', '[data-nav="dark"]': '[data-nav="dark"]', '[data-nav="light"]': '[data-nav="light"]', ':not([data-nav])': ':not([data-nav])' },
    anchors: ['day', 'price'],
    sections: {
      'c1-nav': { role: 'nav', pick: ['body > a.skip', 'body > header.nav'], keys: ['.skip', '.nav', '.clock'] },
      'c1-day-story': { pick: ['#sky', 'main > section.scene'], wrapScenes: true, keys: ['.sky', '.scene', '.pin', '.copy', '.stage', '.blk', '.hour', '.hero', '.said-blk', '.bigq', '.dev', '.phone', '.laptop', '.ui', '.sb', '.view', '.v-head', '.card', '.card-h', '.row', '.chip', '.tabs', '.av', '.ck', '.s-sched', '.alarm', '.s-wren', '.st-lbl', '.side', '.lmain', '.lh', '.pbtn', '.obtn', '.s-groc', '.meal', '.skipd', '.glist', '.aisle', '.gi', '.cnt', '.tapw', '.tap', '.ph-only', '.lap-only', '.s-bud', '.bar', '.cat', '.settle', '.tx-h', '.trow', '.s-ch', '.chore', '.dark-ui', '.s-night', '.nrow', '.tmrw', '[data-glide]', '[data-ink="dawn"]'] },
      'c1-apps-table': { pick: ['main > section.ledger'], keys: ['.ledger'] },
      'c1-pricing': { pick: ['main > section.price'], keys: ['.price', '.plans', '.plan', '.fill', '.facts'] },
      'c1-footer': { role: 'footer', pick: ['body > footer.foot'], keys: ['.foot'] },
    },
    // rules that cross section roots, written by hand
    manual: {
      'main,.foot': { 'c1-day-story': '.ls-c1-day-story .scenes{position:relative;z-index:var(--z-base)}', 'c1-footer': '.ls-c1-footer .foot{position:relative;z-index:var(--z-base)}' },
      'html.cine main > .scene': { 'c1-day-story': '.ls-c1-day-story.is-cine .scenes > .scene{background:transparent}' },
    },
  },
  c2: {
    file: 'design/landing-c2.html',
    state: {},
    anchors: ['apps'],
    sections: {
      'c2-nav': { role: 'nav', pick: ['body > header.nav'], keys: ['.nav', '.nav-r'] },
      'c2-hero-playground': { pick: ['main > section.hero'], keys: ['.hero', '#wa-host', '.wa', '.wa-ring', '.side', '.hh', '.hl', '.main', '.mh', '.view', '.today', '.card', '.card-h', '.appview', '.wbar', '.heybtn', '.sugg', '.chip', '.said', '.fly', '.strip', '.mz', '.nojs'] },
      'c2-tiles': { pick: ['main > section#apps'], keys: ['.bands', '.band', '.bento', '.tile', '.s3', '.s4', '.s5', '.s6', '.s7', '.s8', '.r2'] },
      'c2-two-screens': { pick: ['main > section.duo-band'], keys: ['.duo-band', '.duo', '.scr', '.scr-h', '.pres', '.toast', '.wire', '.duo-ctl'] },
      'c2-vault': { pick: ['main > section:nth-of-type(4)'], keys: ['.vault', '.facts', '.stage', '.mosaic', '.mfig', '.vbox', '.lockv', '.readout', '.vctl'] },
      'c2-pricing': { pick: ['main > section.sandband'], keys: ['.sandband', '.ledger', '.lrow', '.close', '.btn-rust'] },
      'c2-footer': { role: 'footer', pick: ['body > footer'], keys: ['footer', '.foot'] },
    },
    manual: {
      '.hero+.sec': { kit: '.ls-c2-hero-playground + .lp-c2 > .sec{padding-top:var(--space-2xl)}' },
    },
  },
  c3: {
    file: 'design/landing-c3.html',
    state: { '.paused': '.is-paused' },
    anchors: ['grocery', 'cook', 'fair', 'hey', 'share', 'price', 'join'],
    sections: {
      'c3-nav': { role: 'nav', pick: ['body > a.vh', 'body > header.nav'], keys: ['.nav', '.nav-links', '.pause', '.i-play', '.i-pause'] },
      'c3-nest-film': { pick: ['main > section.story'], keys: ['.story', '.stage', '.stage-grid', '.txt', '.art', '.scene', '.hero-l', '.lead', '.actions', '.nest-l', '.grp', '.grp-h', '.app', '.now', '.now-name', '.now-line', '.now-count', '.board-wrap', '.board-cap', '.board', '.sb', '.sb-top', '.sb-clock', '.sb-g', '.sb-r', '.sb-me', '.bd', '.bd-h', '.bd-g', '.w', '.wh', '.ring', '.big', '.bar', '.h-wall', '.h-roof', '.h-win', '.h-door', '.h-bar', '.straw', '.branch', '.leaf', '.leaf2', '.gtwig'] },
      'c3-scenes': { pick: ['main > section#grocery', 'main > section#cook', 'main > section#fair'], keys: ['.perch', '.scenario', '.gro-h', '.gro-panel', '.gro-cols', '.st', '.meal', '.gl', '.gro-foot', '.gro-q', '.cook-panel', '.cook-t', '.cook-q', '.dish', '.plates', '.plate', '.pot', '.potbar', '.cook-foot', '.pair', '.chores-c', '.budget-c', '.kv', '.chart', '.fair', '.settle', '.blk', '.kv2'] },
      'c3-hey-wren': { pick: ['main > section#hey'], keys: ['.hey', '.hey-disc', '.hey-ring', '.hey-t', '.asks', '.ask', '.hey-go', '.hey-note', '.hey-s', '.hey-wren', '.heard', '.hstate', '.result'] },
      'c3-share': { pick: ['main > section#share'], keys: ['.share-t', '.facts', '.share-p', '.lv', '.sum'] },
      'c3-pricing': { pick: ['main > section#price'], keys: ['.price', '.price-t', '.zero', '.zero-l', '.tiers', '.tier', '.fine', '.join', '.end-nest'] },
      'c3-footer': { role: 'footer', pick: ['body > footer.foot'], keys: ['.foot'] },
    },
    manual: {},
  },
};
// CSS a section needs because it is no longer the whole page
const EXTRA = {
  // the fixed sky shows through the scenes only: the section clips it to its own box (clip-path clips fixed descendants too)
  'c1-day-story': '/* split: the sky is fixed to the screen; the section clips it to its own box, so it never shows over the sections around it */\n.ls-c1-day-story{clip-path:inset(0)}\n',
};
// The concept pages' symbols that differ under one name: the c2 lock and play are drawn differently, so they get their own names.
const SYMBOL_RENAME = { c2: { 'i-lock': 'i-lock-c2', 'i-play': 'i-play-c2' } };

function linkFix(html, fam) {
  // the old mockup links: the app is at app/ (sign in) and app/?screen=create (a new household)
  html = html.replace(/href="signin\.html\?screen=create"/g, 'href="@root/app/?screen=create" data-cta="create"').replace(/href="signin\.html"/g, 'href="@root/app/" data-cta="signin"');
  html = html.replace(/<a ([^>]*)href="\.\.\/index\.html"([^>]*)>([\s\S]*?)<\/a>/g, (m, a, b, inner) => {
    const signin = /Sign in/.test(inner);
    return `<a ${a}href="@root/app/${signin ? '' : '?screen=create'}" data-cta="${signin ? 'signin' : 'create'}"${b}>${inner}</a>`;
  });
  html = html.replace(/(src|href)="(brand\/wrenna\/[^"]+)"/g, '$1="@root/design/$2"');
  for (const [a, b] of Object.entries(SYMBOL_RENAME[fam] || {})) html = html.split(`href="#${a}"`).join(`href="#${b}"`);
  return html;
}
// markers the page config uses (site/landing/landing.js): the price texts, the sign-up links, the hours of the day story
function must(html, a, b) { if (!html.includes(a)) throw new Error('patch: not found ' + a.slice(0, 60)); return html.split(a).join(b); }
function patch(sid, html) {
  if (sid === 'c1-day-story') html = html.replace(/<section class="scene[^"]*" id="(s-[a-z]+)"[\s\S]*?<\/section>/g, (m, id) => `<!--scene:${id}-->\n${m}\n<!--/scene-->`);
  if (sid === 'c1-pricing') {
    html = must(html, '<dd class="pr free">Free</dd>', '<dd class="pr free" data-price="free">Free</dd>');
    html = must(html, 'data-fill="price-app"', 'data-fill="price-app" data-price="app"');
    html = must(html, 'data-fill="price-all"', 'data-fill="price-all" data-price="all"');
  }
  if (sid === 'c2-pricing') {
    html = must(html, '<div class="pr">Free</div>', '<div class="pr" data-price="free">Free</div>');
    html = must(html, '<div class="pr num">$1.99<small>to $2.99 a month</small></div>', '<div class="pr num"><span data-price="app">$1.99</span><small data-price-note="app">to $2.99 a month</small></div>');
    html = must(html, '<div class="pr num">$7.99<small>a month</small></div>', '<div class="pr num"><span data-price="all">$7.99</span><small data-price-note="all">a month</small></div>');
  }
  if (sid === 'c3-pricing') {
    html = must(html, '<div class="zero num" aria-hidden="true">$0</div>', '<div class="zero num" aria-hidden="true" data-price="free">$0</div>');
    html = must(html, '<b>$1.99 to $2.99</b><span>an app a month, AI included</span>', '<b data-price="app">$1.99 to $2.99</b><span data-price-note="app">an app a month, AI included</span>');
    html = must(html, '<b>$7.99</b><span>a month for all thirteen</span>', '<b data-price="all">$7.99</b><span data-price-note="all">a month for all thirteen</span>');
    html = must(html, '<button class="btn btn-pri" type="submit">Start free</button>', '<button class="btn btn-pri" type="submit" data-cta="join">Start free</button>');
  }
  if (sid === 'c3-nav' || sid === 'c3-nest-film') html = must(html, '<a class="btn btn-pri" href="#join">Start free</a>', '<a class="btn btn-pri" href="#join" data-cta="join">Start free</a>');
  return html;
}
function renameIds(html, sid, anchors) {
  const ids = {};
  html.replace(/\sid="([^"]+)"/g, (m, id) => { if (!anchors.includes(id)) ids[id] = `${sid}--${id}`; return m; });
  html = html.replace(/(\s(?:id|for|aria-labelledby|aria-describedby|aria-controls|list)=")([^"]+)"/g, (m, a, v) => a + v.split(/\s+/).map((x) => ids[x] || x).join(' ') + '"');
  html = html.replace(/(\shref="#)([^"]+)"/g, (m, a, v) => (ids[v] ? a + ids[v] + '"' : m));
  return { html, ids };
}

const browser = await chromium.launch();
const ctx = await browser.newContext({ javaScriptEnabled: false });
const page = await ctx.newPage();
const registry = [];
const sprite = new Map();
for (const [fam, F] of Object.entries(FAMILIES)) {
  const src = fs.readFileSync(path.join(ROOT, F.file), 'utf8');
  await page.goto('file://' + path.join(ROOT, F.file));
  // symbols
  for (const m of src.matchAll(/<symbol[^>]*id="([^"]+)"[\s\S]*?<\/symbol>/g)) {
    const nm = (SYMBOL_RENAME[fam] || {})[m[1]] || m[1];
    const xml = m[0].replace(`id="${m[1]}"`, `id="${nm}"`);
    if (sprite.has(nm) && sprite.get(nm) !== xml) throw new Error('symbol clash ' + nm);
    sprite.set(nm, xml);
  }
  // markup per section
  const idMaps = {};
  for (const [sid, S] of Object.entries(F.sections)) {
    let parts = [];
    for (const sel of S.pick) parts.push(...(await page.$$eval(sel, (els) => els.map((e) => e.outerHTML))));
    if (!parts.length) throw new Error(`${sid}: nothing at ${S.pick}`);
    if (S.wrapScenes) { const sky = parts.shift(); parts = [sky, '<div class="scenes">', ...parts, '</div>']; }
    let html = linkFix(parts.join('\n'), fam);
    if (sid === 'c1-day-story') html = html.replace(/<section class="scene([^"]*)" id="(s-[a-z]+)"/g, '<section class="scene$1" id="$2" data-scene="$2"');
    html = patch(sid, html);
    const r = renameIds(html, sid, F.anchors); html = r.html; idMaps[sid] = r.ids;
    fs.mkdirSync(path.join(OUT, 'sections', sid), { recursive: true });
    fs.writeFileSync(path.join(OUT, 'sections', sid, 'section.html'), html.trim() + '\n');
  }
  // CSS buckets
  const css = /<style>([\s\S]*?)<\/style>/.exec(src)[1];
  const stamp = css.match(/\/\* Hallmark[\s\S]*?\*\//g) || [];
  const blocks = parse(css);
  const keyNames = new Set([...css.matchAll(/@keyframes\s+([\w-]+)/g)].map((m) => m[1]));
  const owner = {}; for (const [sid, S] of Object.entries(F.sections)) for (const k of S.keys) owner[k] = sid;
  const allIds = Object.assign({}, ...Object.values(idMaps));
  const buckets = { kit: [] }; for (const sid of Object.keys(F.sections)) buckets[sid] = [];
  const opts = { state: F.state };
  function place(b, into) {
    if (b.type === 'raw') { into('kit').push(b); return; }
    if (b.type === 'media') {
      const sub = {}; const local = (k) => (sub[k] = sub[k] || []);
      for (const x of b.blocks) place(x, local);
      for (const [k, list] of Object.entries(sub)) into(k).push({ type: 'media', prelude: b.prelude, blocks: list });
      return;
    }
    const man = F.manual[b.sel.replace(/\s+/g, ' ').trim()];
    if (man) { for (const [k, text] of Object.entries(man)) into(k).push({ type: 'raw', text }); return; }
    const sels = splitList(b.sel);
    const owners = new Set(sels.map((s) => owner[subjectKey(s, opts)] || 'kit'));
    const k = owners.size === 1 ? [...owners][0] : 'kit';
    const scope = k === 'kit' ? `.lp-${fam}` : `.ls-${k}`;
    const ids = k === 'kit' ? allIds : idMaps[k];
    into(k).push({ type: 'rule', sel: sels.map((s) => scopeSelector(s, scope, { ...opts, ids })).join(','), body: b.body });
  }
  for (const b of blocks) place(b, (k) => buckets[k]);
  const head = (what) => `/* ${what}: split from ${F.file} by tools/landing/split.mjs (2026-12-22). Scoped: every selector starts at ${what.includes('kit') ? `.lp-${fam}` : 'the section root'}. */\n`;
  const fix = (t) => { t = renameKeyframes(t, `${fam}-`, keyNames); for (const [a, b] of Object.entries(SYMBOL_RENAME[fam] || {})) t = t.split(`#${a}`).join(`#${b}`); return t; };
  fs.mkdirSync(path.join(OUT, 'kits', fam), { recursive: true });
  fs.writeFileSync(path.join(OUT, 'kits', fam, 'kit.css'), stamp.join('\n') + '\n' + head(`the ${fam} kit`) + fix(serialize(buckets.kit)) + '\n');
  for (const [sid, S] of Object.entries(F.sections)) {
    fs.writeFileSync(path.join(OUT, 'sections', sid, 'section.css'), head(sid) + fix(serialize(buckets[sid])) + '\n' + (EXTRA[sid] || ''));
    registry.push({ id: sid, family: fam, role: S.role || 'main' });
  }
  console.log(fam, Object.fromEntries(Object.entries(buckets).map(([k, v]) => [k, v.length])));
}
fs.writeFileSync(path.join(OUT, 'sprite.svg'), `<svg xmlns="http://www.w3.org/2000/svg" class="lp-sprite" width="0" height="0" aria-hidden="true" focusable="false"><defs>${[...sprite.values()].join('')}</defs></svg>\n`);
console.log('symbols', sprite.size);
await browser.close();
