// The section modules: each one stands alone (its own folder, CSS scoped to its root, ids that cannot clash), the registry and the
// pages agree, and the assembler keeps params, anchors and order. node --test site/landing/test/
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { resolve, applyParams, wrap, body, styles, cutElement } from '../assemble.js';
import { parse, splitList, scopeSelector, subjectKey, renameKeyframes } from '../../../tools/landing/css-scope.mjs';
const L = new URL('../', import.meta.url);
const read = (p) => fs.readFileSync(new URL(p, L), 'utf8');
const reg = JSON.parse(read('sections/registry.json'));
const folders = [...new Set(Object.entries(reg.sections).map(([id, s]) => s.base || id))];

test('every section has its folder, its CSS, and its script when the registry says it has one', () => {
  for (const [id, s] of Object.entries(reg.sections)) {
    const base = s.base || id;
    assert.ok(fs.existsSync(new URL(`sections/${base}/section.html`, L)), id + ' html');
    assert.ok(fs.existsSync(new URL(`sections/${base}/section.css`, L)), id + ' css');
    assert.equal(fs.existsSync(new URL(`sections/${base}/section.js`, L)), !!s.js, id + ' js');
    if (s.js) assert.match(read(`sections/${base}/section.js`), /export function mount\(root/, id + ' mount');
    assert.ok(reg.families[s.family], id + ' family');
    for (const [f, c] of Object.entries(s.copy || {})) assert.ok(c.sel && c.max > 0, `${id}.${f}`);
  }
  for (const [v, p] of Object.entries(reg.variants)) for (const id of p.sections) assert.ok(reg.sections[id], `${v}: ${id}`);
});
test('section CSS is scoped to the section root, kit CSS to the kit root', () => {
  const check = (file, scope) => {
    const walk = (blocks) => { for (const b of blocks) {
      if (b.type === 'media') walk(b.blocks);
      else if (b.type === 'rule') for (const s of splitList(b.sel)) assert.ok(new RegExp(`^(html[^ ]* )?(\\.ls-[\\w-]+ \\+ )?${scope.replace(/[.]/g, '\\.')}([.:\\[ ]|$)`).test(s), `${file}: ${s}`);
      else assert.match(b.text, /^@keyframes (c1|c2|c3|sh)-/, `${file}: ${b.text.slice(0, 40)}`);
    } };
    walk(parse(read(file)));
  };
  for (const base of folders) check(`sections/${base}/section.css`, `.ls-${base}`);
  for (const f of Object.keys(reg.families)) check(`kits/${f}/kit.css`, `.lp-${f}`);
});
test('ids never clash between sections (page anchors are the only shared names, and the assembler de-dupes them)', () => {
  const seen = new Map();
  for (const base of folders) {
    const anchors = new Set(Object.values(reg.sections).filter((s) => (s.base || '') === base || reg.sections[base] === s).flatMap((s) => s.anchors || []));
    for (const m of read(`sections/${base}/section.html`).matchAll(/\sid="([^"]+)"/g)) {
      const id = m[1];
      if (anchors.has(id)) continue;
      assert.ok(id.startsWith(base + '--'), `${base}: id ${id} is not prefixed`);
      assert.ok(!seen.has(id), `${id} in ${base} and ${seen.get(id)}`); seen.set(id, base);
    }
  }
});
test('markup: no inline script or handler, assets through @root/, no link back to the old mockups', () => {
  for (const base of folders) {
    const h = read(`sections/${base}/section.html`);
    assert.doesNotMatch(h, /<script|\son[a-z]+=/i, base);
    assert.doesNotMatch(h, /signin\.html|\.\.\/index\.html|src="brand\//, base);
  }
});
test('the assembler: unknown and repeated ids dropped, roles in order, anchors de-duped, params applied', () => {
  const r = resolve(reg.sections, ['faq', 'nope', 'c2-nav', 'faq', 'footer']);
  assert.deepEqual(r.list.map((x) => x.id), ['faq', 'c2-nav', 'footer']); assert.deepEqual(r.dropped, ['nope', 'faq']);
  const html = body(resolve(reg.sections, ['footer', 'c1-pricing', 'pricing', 'c2-nav']).list, (b) => read(`sections/${b}/section.html`), { rootPrefix: '../' });
  assert.ok(html.indexOf('data-ls="c2-nav"') < html.indexOf('<main') && html.indexOf('</main>') < html.indexOf('data-ls="footer"'));
  assert.equal((html.match(/id="price"/g) || []).length, 1); assert.match(html, /id="pricing--price"/);
  assert.doesNotMatch(html, /@root\//);
  const day = read('sections/c1-day-story/section.html');
  const three = applyParams(day, reg.sections['c1-day-story-3h'].params);
  assert.deepEqual([...three.matchAll(/data-scene="(s-[a-z]+)"/g)].map((m) => m[1]), reg.sections['c1-day-story-3h'].params.hours);
  assert.doesNotMatch(three, /data-a="hero"|<h1/); assert.match(day, /data-a="hero"/);
  assert.equal(cutElement('<a><div class="x"><div>i</div></div><b></b></a>', 3), '<a><b></b></a>');
  assert.deepEqual(styles(resolve(reg.sections, ['c2-nav', 'c1-day-story-3h', 'c2-vault']).list, reg.families), ['kits/c2/kit.css', 'kits/c1/kit.css', 'sections/c2-nav/section.css', 'sections/c1-day-story/section.css', 'sections/c2-vault/section.css']);
  assert.match(wrap(resolve(reg.sections, ['c1-nav']).list[0], '<b></b>'), /^<div class="ls lp-c1 ls-c1-nav" data-ls="c1-nav" data-ls-base="c1-nav" data-ls-js data-nav="dark">/);
});
test('two sections from one folder (c1-day-story and c1-day-story-3h) share a page with no repeated id', () => {
  for (const order of [['c1-day-story', 'c1-day-story-3h'], ['c1-day-story-3h', 'c1-day-story']]) {
    const html = body(resolve(reg.sections, order).list, (b) => read(`sections/${b}/section.html`));
    const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
    assert.deepEqual(ids.filter((x, i) => ids.indexOf(x) !== i), [], order.join(' then '));
    assert.equal(ids.filter((x) => x === 'day').length, 1);
    for (const m of html.matchAll(/aria-labelledby="([^"]+)"/g)) assert.ok(ids.includes(m[1]), 'label ' + m[1]);
  }
});
test('the built pages: every label, description, control and #link names an element on that page, and no id repeats', () => {
  for (const f of ['../index.html', ...Object.keys(reg.variants).map((v) => `${v}/index.html`)]) {
    const h = read(f), all = [...h.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]), ids = new Set(all);
    assert.deepEqual(all.filter((x, i) => all.indexOf(x) !== i), [], f + ' repeated ids');
    const refs = [...h.matchAll(/(?:aria-labelledby|aria-describedby|aria-controls|\sfor)="([^"]+)"/g)].flatMap((m) => m[1].split(' ')).concat([...h.matchAll(/href="#([^"]+)"/g)].map((m) => m[1]));
    assert.deepEqual(refs.filter((x) => !ids.has(x)), [], f);
  }
});
test('the brand name comes from core/brand.js: sections write @brand, the pages carry the name', async () => {
  const { BRAND } = await import('../../../core/brand.js');
  const word = new RegExp(`\\b${BRAND.name}\\b`);
  for (const base of folders) {
    assert.doesNotMatch(read(`sections/${base}/section.html`), word, base + ': write @brand');
    if (fs.existsSync(new URL(`sections/${base}/section.js`, L))) assert.doesNotMatch(read(`sections/${base}/section.js`).replace(/^\s*(\/\/|\/\*).*$/gm, ''), word, base + '.js: read the name from the page');
  }
  for (const f of ['../index.html', ...Object.keys(reg.variants).map((v) => `${v}/index.html`)]) {
    const h = read(f);
    assert.doesNotMatch(h, /@brand/, f); assert.match(h, new RegExp(`data-lp-brand="${BRAND.name}"`), f);
    assert.match(h, new RegExp(`<title>[^<]*${BRAND.name}`), f);
  }
});
test('search and sharing basics: the live page is indexable with Open Graph, the design pages are not; robots.txt and sitemap.xml agree', () => {
  const live = read('../index.html'), site = reg.site;
  for (const t of ['<link rel="canonical" href="' + site.origin + '/">', 'property="og:title"', 'property="og:description"', `property="og:image" content="${site.origin}/${site.ogImage}"`, 'name="twitter:card"', 'name="description"', 'name="theme-color"'])
    assert.ok(live.includes(t), 'live page: ' + t);
  assert.doesNotMatch(live, /name="robots"/);
  assert.ok(fs.existsSync(new URL('../' + site.ogImage, L)), 'the Open Graph picture ' + site.ogImage);
  for (const v of Object.keys(reg.variants)) assert.match(read(`${v}/index.html`), /<meta name="robots" content="noindex">/, v);
  const robots = read('../robots.txt'), map = read('../sitemap.xml');
  assert.match(robots, new RegExp(`Sitemap: ${site.origin}/sitemap.xml`)); assert.doesNotMatch(robots, /Disallow: \/\s*$/m);
  assert.ok(map.includes(`<loc>${site.origin}/</loc>`) && map.includes('/app/help/index.html'));
  // a legal page is listed once it may be indexed: a draft says noindex, and a sitemap must not list a noindex page (tools/landing/structured-data.test.mjs)
  const privacyDraft = /<meta name="robots" content="noindex">/.test(fs.readFileSync(new URL('../../app/legal/privacy.html', L), 'utf8'));
  assert.equal(map.includes('/app/legal/privacy.html'), !privacyDraft);
});
test('every footer links the legal pages, and the pages exist', () => {
  for (const base of ['footer', 'c1-footer', 'c2-footer', 'c3-footer']) {
    const h = read(`sections/${base}/section.html`);
    for (const f of ['privacy', 'terms', 'cookies', 'accessibility']) assert.ok(h.includes(`href="@root/app/legal/${f}.html"`), `${base}: ${f}`);
    for (const m of h.matchAll(/href="@root\/(app\/legal\/[\w-]+\.html)"/g)) assert.ok(fs.existsSync(new URL('../../' + m[1], L)), m[1]);
  }
});
test('the built pages are up to date with the sections (run tools/landing/build-pages.mjs)', () => {
  for (const v of Object.keys(reg.variants)) {
    const page = read(`${v}/index.html`);
    assert.match(page, new RegExp(`data-lp-sections="${reg.variants[v].sections.join(' ')}"`), v);
    for (const id of reg.variants[v].sections) assert.ok(page.includes(`data-ls="${id}"`), `${v}: ${id}`);
  }
});
test('the CSS scoper', () => {
  const o = { state: { '.cine': '.is-cine', '.paused': '.is-paused', '[data-nav="dark"]': '[data-nav="dark"]' } };
  const s = (x, sc = '.S') => scopeSelector(x, sc, o);
  assert.equal(s(':root'), '.S'); assert.equal(s('html'), '.S'); assert.equal(s('body'), '.S');
  assert.equal(s('.a .b'), '.S .a .b'); assert.equal(s('.a>.b'), '.S .a>.b');
  assert.equal(s('.js .chip'), 'html.js .S .chip'); assert.equal(s('.js:not(.rm) .story'), 'html.js:not(.rm) .S .story');
  assert.equal(s('html:not(.js) .x'), 'html:not(.js) .S .x'); assert.equal(s('html.cine .scene + .scene'), '.S.is-cine .scene + .scene');
  assert.equal(s('html[data-nav="dark"] .nav'), '.S[data-nav="dark"] .nav'); assert.equal(s('.paused .mz *'), '.S.is-paused .mz *');
  assert.equal(scopeSelector('#wa-host .x', '.S', { ids: { 'wa-host': 'h--wa-host' } }), '.S #h--wa-host .x');
  assert.equal(subjectKey('html.cine .scene .x', o), '.scene'); assert.equal(subjectKey('.tile.r2 .glass'), '.tile');
  assert.deepEqual(splitList('.a,.b:is(.c,.d), [x="1,2"]'), ['.a', '.b:is(.c,.d)', '[x="1,2"]']);
  assert.equal(renameKeyframes('@keyframes ring{}.x{animation:ring 1s, blink 2s}.ring{color:red}', 'c1-', new Set(['ring', 'blink'])), '@keyframes c1-ring{}.x{animation:c1-ring 1s, c1-blink 2s}.ring{color:red}');
  const p = parse('@media (max-width:700px){.a{b:c}.d{e:f}}@keyframes k{from{x:y}}.g{h:i}');
  assert.equal(p[0].type, 'media'); assert.equal(p[0].blocks.length, 2); assert.equal(p[1].type, 'raw'); assert.equal(p[2].sel, '.g');
});
test('one price story: every price list has the same amounts, a note for each (admin notes land there) and the proposal line', () => {
  for (const base of ['c1-pricing', 'c2-pricing', 'c3-pricing', 'pricing']) {
    const h = read(`sections/${base}/section.html`);
    assert.match(h, /data-price="app">\$1\.99 to \$2\.99</, base); assert.match(h, /data-price="all">\$7\.99</, base);
    for (const k of ['app', 'all']) assert.match(h, new RegExp(`data-price-note="${k}"`), base + ' ' + k);
    assert.match(h, /Proposed prices, confirmed before launch\. Every app is free for 14 days/, base);
  }
});
test('c3: Sign in goes to the app, and the brand mark is coloured inside its symbol', () => {
  for (const base of ['c3-nav', 'c3-footer']) assert.doesNotMatch(read(`sections/${base}/section.html`), /href="#join">Sign in/, base);
  const sym = /<symbol id="brandicon"[\s\S]*?<\/symbol>/.exec(read('sprite.svg'))[0];
  for (const m of sym.matchAll(/<(rect|path|circle)\b[^>]*>/g)) assert.match(m[0], /fill="#/, m[0].slice(0, 40));
});
