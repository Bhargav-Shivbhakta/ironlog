// SEO and answer-engine checks (launch ops 2026-12-23; LAUNCH-READINESS MK-2, MK-3): the landing's JSON-LD against schema.org's types, and
// robots.txt, sitemap.xml, canonical and Open Graph on every public page. Run: node --test tools/landing/structured-data.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { faqOf, structuredData, ldTag } from './structured-data.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const ORIGIN = JSON.parse(read('site/landing/sections/registry.json')).site.origin;

// schema.org (read 2026-12-23): the properties each type has (own + inherited from Thing / CreativeWork / Organization), and what Google's
// rich results need on top. Only properties listed here may appear: a typo or a property of another type fails.
const THING = ['@id', '@type', 'name', 'description', 'url', 'image', 'sameAs', 'identifier', 'alternateName'];
const CREATIVE = [...THING, 'inLanguage', 'publisher', 'author', 'about', 'mainEntity', 'headline', 'datePublished', 'dateModified'];
const TYPES = {
  Organization: { props: [...THING, 'logo', 'email', 'address', 'founder', 'foundingDate', 'contactPoint'], need: ['name', 'url'] },
  ImageObject: { props: [...CREATIVE, 'contentUrl', 'width', 'height', 'caption'], need: ['url'] },
  WebSite: { props: [...CREATIVE, 'potentialAction'], need: ['name', 'url'] },
  SoftwareApplication: { props: [...CREATIVE, 'applicationCategory', 'applicationSubCategory', 'operatingSystem', 'offers', 'aggregateRating', 'softwareVersion', 'downloadUrl', 'installUrl', 'featureList', 'screenshot', 'permissions', 'storageRequirements'], need: ['name', 'applicationCategory', 'operatingSystem'] },
  FAQPage: { props: [...CREATIVE], need: ['mainEntity'] },
  Question: { props: [...CREATIVE, 'acceptedAnswer', 'suggestedAnswer', 'answerCount', 'text'], need: ['name', 'acceptedAnswer'] },
  Answer: { props: [...CREATIVE, 'text', 'upvoteCount'], need: ['text'] },
};
const CATEGORIES = ['GameApplication', 'SocialNetworkingApplication', 'TravelApplication', 'ShoppingApplication', 'SportsApplication', 'LifestyleApplication', 'BusinessApplication', 'DesignApplication', 'DeveloperApplication', 'DriverApplication', 'EducationalApplication', 'HealthApplication', 'FinanceApplication', 'SecurityApplication', 'BrowserApplication', 'CommunicationApplication', 'DesktopEnhancementApplication', 'EntertainmentApplication', 'MultimediaApplication', 'HomeApplication', 'UtilitiesApplication', 'ReferenceApplication'];
function check(node, where, ids) {
  const t = TYPES[node['@type']]; assert.ok(t, `${where}: unknown @type ${node['@type']}`);
  for (const k of Object.keys(node)) assert.ok(t.props.includes(k), `${where}: ${node['@type']} has no property "${k}" on schema.org`);
  for (const k of t.need) assert.ok(node[k] !== undefined && node[k] !== '', `${where}: ${node['@type']} needs "${k}"`);
  for (const [k, v] of Object.entries(node)) {
    if (['url', 'logo', 'image', 'contentUrl'].includes(k) && typeof v === 'string') assert.match(v, /^https:\/\//, `${where}.${k}: an absolute https address`);
    if (v && typeof v === 'object' && !Array.isArray(v)) { if (v['@type']) check(v, `${where}.${k}`, ids); else assert.ok(ids.has(v['@id']), `${where}.${k}: points at ${v['@id']}, which is not in the graph`); }
    if (Array.isArray(v)) v.forEach((x, i) => x && typeof x === 'object' && check(x, `${where}.${k}[${i}]`, ids));
  }
}
const ldOf = (html) => { const all = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]; assert.equal(all.length, 1, 'one JSON-LD block'); return JSON.parse(all[0][1]); };

test('site/index.html: one JSON-LD graph of Organization, WebSite, SoftwareApplication and FAQPage, valid schema.org shapes', () => {
  const html = read('site/index.html'), ld = ldOf(html);
  assert.equal(ld['@context'], 'https://schema.org'); const g = ld['@graph'];
  assert.deepEqual(g.map((n) => n['@type']), ['Organization', 'WebSite', 'SoftwareApplication', 'FAQPage']);
  const ids = new Set(g.map((n) => n['@id'])); assert.equal(ids.size, g.length, 'every node has its own @id');
  for (const n of g) { check(n, n['@type'], ids); assert.ok(n['@id'].startsWith(ORIGIN + '/#'), n['@id']); }
  const app = g[2]; assert.ok(CATEGORIES.includes(app.applicationCategory), app.applicationCategory); assert.equal(app.url, ORIGIN + '/app/');
  assert.equal(app.description, /<meta name="description" content="([^"]+)">/.exec(html)[1].replace(/&amp;/g, '&'), 'the app says what the page says');
  assert.equal(g[0].logo.url, ORIGIN + '/design/brand/wrenna/pwa/icon-512.png'); assert.ok(fs.existsSync(path.join(ROOT, 'design/brand/wrenna/pwa/icon-512.png')));
});
test('the FAQPage is the page\'s own faq section, word for word, and each question is on the page', () => {
  const html = read('site/index.html'), faq = ldOf(html)['@graph'][3].mainEntity;
  const section = /<section class="fq-band[\s\S]*?<\/section>/.exec(html)[0], shown = faqOf(section);
  assert.ok(shown.length >= 4); assert.deepEqual(faq.map((q) => [q.name, q.acceptedAnswer.text]), shown.map((x) => [x.q, x.a]));
  for (const q of faq) { assert.ok(q.name.endsWith('?'), q.name); assert.doesNotMatch(q.name + q.acceptedAnswer.text, /<|@brand/, 'plain text, the brand filled in'); }
});
test('the JSON-LD tag cannot be closed by its text; no price is claimed before the CEO sets one (BL-2)', () => {
  const t = ldTag(structuredData({ origin: 'https://x.test', name: 'N', description: '</script><b>', faq: [{ q: 'Q?', a: '</script>' }] }));
  assert.equal((t.match(/<\/script>/g) || []).length, 1); assert.match(t, /\\u003c\/script>/);
  assert.doesNotMatch(JSON.stringify(ldOf(read('site/index.html'))), /"offers"|"price"/);
});

// every page a visitor can reach on the public site (dist/: site/ at the root, app/ at /app/)
const pages = () => {
  const list = (dir, prefix) => fs.readdirSync(path.join(ROOT, dir)).filter((f) => f.endsWith('.html')).map((f) => ({ file: `${dir}/${f}`, url: `${ORIGIN}${prefix}${f}` }));
  const doors = ['app/index.html', ...fs.readdirSync(path.join(ROOT, 'app')).filter((d) => d !== 'help' && fs.existsSync(path.join(ROOT, 'app', d, 'index.html'))).map((d) => `app/${d}/index.html`)];
  return [...list('site', '/'), ...list('app/help', '/app/help/'), ...list('app/legal', '/app/legal/'), ...list('app', '/app/').filter((p) => !p.file.endsWith('/index.html')),
    ...doors.map((f) => ({ file: f, url: `${ORIGIN}/${f.replace(/index\.html$/, '')}`, door: true }))];
};
const noindex = (h) => /<meta name="robots" content="[^"]*noindex/.test(h);
test('every public page is either indexable with a description, canonical and Open Graph, or says noindex (a door page by header)', async () => {
  const { hosting } = await import('../release/hosting-config.js').then((m) => m.default || m);
  const prod = hosting().find((t) => t.target === 'production'), robotsHeader = (u) => prod.headers.some((b) => b.regex && new RegExp(b.regex).test(u) && b.headers.some((h) => h.key === 'X-Robots-Tag' && /noindex/.test(h.value)));
  const indexable = [];
  for (const p of pages()) {
    const h = read(p.file), u = new URL(p.url).pathname;
    if (noindex(h) || robotsHeader(u) || robotsHeader(u + 'index.html')) continue;
    assert.ok(!p.door, `${p.file}: a door page (the app's sign-in) is not a page to index: X-Robots-Tag noindex (hosting-config.js)`);
    indexable.push(p.url);
    assert.match(h, /<title>[^<]{10,}<\/title>/, p.file); assert.match(h, /<meta name="description" content="[^"]{30,}">/, p.file);
    const canon = (/<link rel="canonical" href="([^"]+)">/.exec(h) || [])[1]; assert.equal(canon, p.url.replace(/index\.html$/, (m) => (p.file === 'site/index.html' ? '' : m)), p.file + ': canonical is its own address');
    for (const k of ['og:type', 'og:site_name', 'og:title', 'og:description', 'og:url', 'og:image']) assert.match(h, new RegExp(`<meta property="${k}" content="[^"]+">`), `${p.file}: ${k}`);
    assert.equal(/<meta property="og:url" content="([^"]+)">/.exec(h)[1], canon, p.file + ': og:url is the canonical');
    const img = /<meta property="og:image" content="([^"]+)">/.exec(h)[1]; assert.ok(img.startsWith(ORIGIN + '/') && fs.existsSync(path.join(ROOT, 'site', img.slice(ORIGIN.length + 1))), p.file + ': og:image exists in site/');
    assert.match(h, /<meta name="twitter:card" content="summary_large_image">/, p.file);
  }
  assert.ok(indexable.includes(ORIGIN + '/index.html') && indexable.length >= 2, indexable.join());
  // the sitemap lists exactly the indexable pages; robots.txt points at it and keeps the endpoints and the admin site out
  const sm = [...read('site/sitemap.xml').matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]).sort();
  assert.deepEqual(sm, indexable.map((u) => (u === ORIGIN + '/index.html' ? ORIGIN + '/' : u)).sort(), 'node tools/landing/build-pages.mjs');
  const robots = read('site/robots.txt'); assert.match(robots, /^User-agent: \*$/m); assert.match(robots, /^Disallow: \/api\/$/m); assert.match(robots, /^Disallow: \/admin\/$/m);
  assert.match(robots, new RegExp(`^Sitemap: ${ORIGIN}/sitemap\\.xml$`, 'm')); assert.doesNotMatch(robots, /^Disallow: \/$/m, 'the site is crawlable');
  for (const u of sm) assert.ok(!/^Disallow: (\/app\/help|\/app\/legal)/m.test(robots), u);
});
