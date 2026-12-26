// The landing config (site/landing/config.js) against its schema and the section registry. node --test site/landing/test/
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { validate, markupKey, pickVariant, safeHref, sectionsOf, clean, LIMITS, VARIANTS, SIGNUP, PRICE_KEYS, COPY_FIELDS } from '../config.js';
const L = new URL('../', import.meta.url);
const reg = JSON.parse(fs.readFileSync(new URL('sections/registry.json', L), 'utf8'));
const schema = JSON.parse(fs.readFileSync(new URL('config.schema.json', L), 'utf8'));
const v = (raw) => validate(raw, reg);

test('an empty or broken config gives the defaults, never a throw', () => {
  for (const raw of [undefined, null, 'mix', 42, [], { variant: 'nope' }, { signup: 'maybe' }]) {
    const r = v(raw); assert.equal(r.config.variant, 'mix'); assert.equal(r.config.signup, 'waitlist', 'coming soon: the waitlist is the default');
  }
  assert.ok(v('x').errors.length); assert.equal(v({}).errors.length, 0);
  const big = { copy: { 'c2-hero-playground': { headline: 'x'.repeat(30000) } } };
  assert.match(v(big).errors[0], /over 20000 bytes/);
});
test('variants and signup modes', () => {
  for (const x of ['c1', 'c2', 'c3', 'mix']) assert.equal(v({ variant: x }).config.variant, x);
  assert.equal(v({ signup: 'waitlist' }).config.signup, 'waitlist');
  assert.equal(v({ variant: 'custom' }).config.variant, 'mix', 'custom without sections falls back');
  const c = v({ variant: 'custom', sections: ['c2-nav', 'c2-hero-playground', 'nope', 'c2-hero-playground', 'faq', 7] });
  assert.equal(c.config.variant, 'custom'); assert.deepEqual(c.config.sections, ['c2-nav', 'c2-hero-playground', 'faq']);
  assert.equal(c.warnings.filter((w) => /unknown section|twice/.test(w)).length, 3);
  assert.deepEqual(sectionsOf(c.config, reg, 'custom'), ['c2-nav', 'c2-hero-playground', 'faq', 'signup'], 'waitlist (the default): the form is added');
  assert.deepEqual(sectionsOf({ ...c.config, signup: 'open' }, reg, 'custom'), ['c2-nav', 'c2-hero-playground', 'faq']);
  assert.equal(v({ variant: 'custom', sections: ['c2-nav', 'footer'] }).config.variant, 'mix', 'a list with no main section is not a page');
  assert.equal(v({ sections: Array.from({ length: 40 }, () => 'faq') }).config.sections.length, 1);
});
test('copy: known sections and fields only, within the section limit, as plain text', () => {
  const r = v({ copy: {
    'c2-hero-playground': { headline: '  Say  “bread”.\nIt’s on the list. ', subline: 'y'.repeat(121), cta: 'Start now', colour: 'red' },
    'c3-scenes': { headline: 'no copy here' }, ghost: { headline: 'x' }, faq: { headline: '<img src=x onerror=alert(1)>' },
  } });
  assert.deepEqual(r.config.copy, { 'c2-hero-playground': { headline: 'Say “bread”. It’s on the list.', cta: 'Start now' }, faq: { headline: '<img src=x onerror=alert(1)>' } });
  assert.ok(r.warnings.some((w) => /121 characters, the most is 120/.test(w)));
  assert.ok(r.warnings.some((w) => /has no colour/.test(w)) && r.warnings.some((w) => /c3-scenes/.test(w)) && r.warnings.some((w) => /ghost/.test(w)));
  assert.equal(clean('a\u0000b\u200bc\td'), 'a b c d');
  assert.equal(clean('x\u202ey\u2066z\u2069\u202aw\u0085v'), 'x y z w v');   // bidi overrides and isolates, C1 controls
});
test('prices: free, app and all, each an amount and a note', () => {
  const r = v({ prices: { app: { amount: '$2.49', note: 'a month' }, all: { amount: 'x'.repeat(25) }, gold: { amount: '$1' }, free: { note: '' } } });
  assert.deepEqual(r.config.prices, { app: { amount: '$2.49', note: 'a month' }, free: { note: '' } });
  assert.ok(r.warnings.some((w) => /prices.all.amount/.test(w)) && r.warnings.some((w) => /prices.gold/.test(w)));
});
test('announcement: text, a safe link, an end time', () => {
  const ok = v({ announcement: { text: 'Doors open 6 January', link: { href: '/app/', label: 'Sign in' }, until: '2027-01-06T00:00:00Z' } }).config.announcement;
  assert.deepEqual(ok, { text: 'Doors open 6 January', link: { href: '/app/', label: 'Sign in' }, until: '2027-01-06T00:00:00.000Z' });
  const bad = v({ announcement: { text: 'Hi', link: { href: 'javascript:alert(1)', label: 'Go' } } });
  assert.deepEqual(bad.config.announcement, { text: 'Hi' }); assert.ok(bad.warnings.some((w) => /link was dropped/.test(w)));
  assert.equal(v({ announcement: { text: 'x'.repeat(141) } }).config.announcement, undefined);
  assert.equal(v({ announcement: null }).config.announcement, undefined);
  for (const h of ['javascript:alert(1)', 'JAVASCRIPT:x', 'data:text/html,x', '//evil.example', 'http://x.example', 'https://u:p@x.example', '/a b', '/"x', 'vbscript:x', ' ', '#1x'])
    assert.equal(safeHref(h), null, h);
  for (const [h, out] of [['/app/', '/app/'], ['#faq', '#faq'], ['/app/?screen=create', '/app/?screen=create'], ['https://wrenna.app/blog', 'https://wrenna.app/blog']]) assert.equal(safeHref(h), out);
});
test('A/B: valid tests only; the pick is sticky and follows the split', () => {
  assert.equal(v({ abTest: { variants: ['c1', 'c2'], split: [50, 40] } }).config.abTest, undefined);
  assert.equal(v({ abTest: { variants: ['c1', 'c1'], split: [50, 50] } }).config.abTest, undefined);
  assert.equal(v({ abTest: { variants: ['c1', 'custom'], split: [50, 50] } }).config.abTest, undefined, 'custom needs sections');
  assert.equal(v({ abTest: { variants: ['c1', 'c2'], split: [50.5, 49.5] } }).config.abTest, undefined);
  const cfg = v({ abTest: { variants: ['c2', 'mix', 'c3'], split: [20, 50, 30], key: 'dec-test' } }).config;
  assert.deepEqual(cfg.abTest, { variants: ['c2', 'mix', 'c3'], split: [20, 50, 30], key: 'dec-test' });
  const n = { c2: 0, mix: 0, c3: 0 }; let s = 1;
  const rnd = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
  for (let i = 0; i < 10000; i++) n[pickVariant(cfg, { rnd })]++;
  assert.ok(Math.abs(n.c2 - 2000) < 300 && Math.abs(n.mix - 5000) < 300 && Math.abs(n.c3 - 3000) < 300, JSON.stringify(n));
  const mem = new Map(), store = { get: (k) => mem.get(k), set: (k, x) => mem.set(k, x) };
  const first = pickVariant(cfg, { rnd: () => 0.95, store });
  assert.equal(first, 'c3'); for (let i = 0; i < 20; i++) assert.equal(pickVariant(cfg, { rnd: () => 0.01, store }), 'c3', 'sticky');
  assert.deepEqual([...mem.keys()], ['wrenna.landing.ab.dec-test']); assert.deepEqual([...mem.values()], ['c3'], 'only the pick is kept');
  mem.set('wrenna.landing.ab.dec-test', 'c1'); assert.equal(pickVariant(cfg, { rnd: () => 0.01, store }), 'c2', 'a kept pick that is no longer in the test is picked again');
  assert.equal(pickVariant(v({ variant: 'c1' }).config), 'c1');
});
test('the schema says what the validator does', () => {
  const p = schema.properties;
  assert.deepEqual(p.variant.enum, VARIANTS); assert.deepEqual(p.signup.enum, SIGNUP); assert.deepEqual(p.abTest.properties.variants.items.enum, VARIANTS);
  assert.deepEqual(Object.keys(p.prices.properties), PRICE_KEYS); assert.deepEqual(Object.keys(p.copy.additionalProperties.properties), COPY_FIELDS);
  for (const f of COPY_FIELDS) assert.equal(p.copy.additionalProperties.properties[f].maxLength, LIMITS.copy[f], f);
  assert.equal(p.sections.maxItems, LIMITS.sections); assert.equal(p.sections.items.maxLength, LIMITS.sectionId);
  assert.equal(schema.$defs.price.properties.amount.maxLength, LIMITS.priceAmount); assert.equal(schema.$defs.price.properties.note.maxLength, LIMITS.priceNote);
  assert.equal(p.announcement.properties.text.maxLength, LIMITS.announcement); assert.equal(p.announcement.properties.link.properties.label.maxLength, LIMITS.linkLabel);
  assert.equal(p.announcement.properties.link.properties.href.maxLength, LIMITS.href); assert.equal(p.abTest.properties.variants.maxItems, LIMITS.abVariants);
  assert.equal(schema['x-limits'].bytes, LIMITS.bytes);
  const re = new RegExp(p.announcement.properties.link.properties.href.pattern);
  for (const h of ['/app/', '#faq', 'https://wrenna.app/x']) assert.ok(re.test(h) && safeHref(h), h);
  for (const h of ['javascript:x', '//evil.example', 'data:x']) assert.ok(!re.test(h) && !safeHref(h), h);
  // every registry copy limit is within the schema's
  for (const [id, s] of Object.entries(reg.sections)) for (const [f, c] of Object.entries(s.copy || {})) assert.ok(c.max <= LIMITS.copy[f], `${id}.${f}`);
});

test('markupKey names the first field whose text holds < or > (the one copy for the admin page and the server)', () => {
  assert.equal(markupKey({ copy: { hero: { headline: 'Plain words' } }, prices: { free: { amount: '0' } } }), null);
  assert.equal(markupKey({ copy: { hero: { headline: 'Hi <b>there</b>' } } }), 'headline');
  assert.equal(markupKey({ announcement: { text: 'ok', link: { label: 'a > b' } } }), 'label');
  assert.equal(markupKey('<script>'), ''); assert.equal(markupKey(null), null); assert.equal(markupKey(42), null);
});
test('waitlist mode always has an email form: c1 and c2 get the shared sign-up before their footer; a design that cannot take a sign-up is an error', async () => {
  const { signupProblem } = await import('../config.js');
  for (const v of ['c1', 'c2']) { const ids = sectionsOf({ signup: 'waitlist' }, reg, v); assert.ok(ids.includes('signup'), v); assert.equal(ids[ids.length - 1], reg.variants[v].sections.at(-1), v + ': footer stays last'); }
  assert.deepEqual(sectionsOf({ signup: 'waitlist' }, reg, 'c3'), reg.variants.c3.sections);
  assert.deepEqual(sectionsOf({ signup: 'open' }, reg, 'c1'), reg.variants.c1.sections);
  for (const v of ['c1', 'c2', 'c3', 'mix']) for (const m of ['open', 'waitlist']) assert.equal(signupProblem({ signup: m }, reg, v), null, v + ' ' + m);
  const bad = validate({ variant: 'custom', sections: ['faq', 'footer'], signup: 'open' }, reg);
  assert.ok(bad.errors.some((e) => /open mode needs/.test(e)), 'custom page with no create button: refused');
  assert.equal(validate({ variant: 'custom', sections: ['faq', 'footer'], signup: 'waitlist' }, reg).errors.length, 0, 'waitlist: the sign-up is added');
});
test('A/B warnings say what to fix', () => {
  assert.match(validate({ abTest: { variants: ['c1', 'c2'], split: [60, 60] } }, reg).warnings.join(), /add up to 120%, they must add up to 100%/);
  assert.match(validate({ abTest: { variants: ['c1'], split: [100] } }, reg).warnings.join(), /pick 2 to 4 designs/);
  assert.match(validate({ abTest: { variants: ['c1', 'c1'], split: [50, 50] } }, reg).warnings.join(), /only once/);
});

test('coming soon: the default is the waitlist in config.js, the schema and default-config.json, and every design gets an email form', async () => {
  const { DEFAULTS } = await import('../config.js');
  assert.equal(DEFAULTS.signup, 'waitlist'); assert.equal(schema.properties.signup.default, 'waitlist');
  const def = JSON.parse(fs.readFileSync(new URL('default-config.json', L), 'utf8')); assert.equal(def.signup, 'waitlist');
  for (const x of ['c1', 'c2', 'c3', 'mix']) assert.ok(sectionsOf(v({ variant: x }).config, reg, x).some((id) => id === 'signup' || id === 'c3-pricing'), x);
});
test('modeHtml (the build): waitlist hides the open blocks, shows the waitlist ones, sends every create/join button to the form and keeps the original', async () => {
  const { modeHtml, WAIT_CTA } = await import('../assemble.js');
  const src = '<div class="a" data-mode="open"><a class="btn" href="../app/?screen=create" data-cta="create">Create your household</a></div>'
    + '<p class="b" data-mode="waitlist" hidden>Soon</p><a href="#join" data-cta="join">Start free</a><button type="submit" data-cta="join">Start free</button><a href="../app/" data-cta="signin">Sign in</a>';
  const w = modeHtml(src, 'waitlist', '#signup');
  assert.match(w, /<div class="a" data-mode="open" hidden>/); assert.match(w, /<p class="b" data-mode="waitlist">Soon/);
  assert.equal((w.match(new RegExp(WAIT_CTA, 'g')) || []).length, 3);
  assert.doesNotMatch(w.replace(/data-open-href="[^"]*"/g, ''), /screen=create/, 'no live link to the create screen');
  assert.match(w, /href="#signup" data-open-href="\.\.\/app\/\?screen=create" data-cta="create" data-open-text="Create your household"/);
  assert.match(w, /<a href="\.\.\/app\/" data-cta="signin">Sign in<\/a>/, 'Sign in stays');
  assert.equal(modeHtml(w, 'waitlist', '#signup'), w, 'twice is the same');
  const o = modeHtml(src, 'open', '#signup'); assert.match(o, /<div class="a" data-mode="open">/); assert.match(o, /<p class="b" data-mode="waitlist" hidden>/); assert.match(o, /screen=create" data-cta="create">Create your household/);
});
test('the built live page (site/index.html) is in waitlist mode before any script: no create link, the form shown, the coming-soon lines', () => {
  const html = fs.readFileSync(new URL('../index.html', L), 'utf8');
  const links = [...html.matchAll(/<a\b[^>]*>/g)].map((m) => m[0]);
  assert.equal(links.filter((a) => / href="[^"]*screen=create"/.test(a)).length, 0, 'no <a href> to ?screen=create');
  for (const a of links.filter((x) => /data-cta="(create|join)"/.test(x))) assert.match(a, / href="#signup"/, a);
  assert.match(html, /<form class="su-wait" data-mode="waitlist" novalidate>/, 'the form is not hidden');
  assert.match(html, /<div class="su-open" data-mode="open" hidden>/);
  assert.match(html, /Opening soon\. Join the waitlist and we’ll tell you the day it opens\./);
  assert.match(html, /the basic version still works/);
  assert.match(html, /href="\.\.\/app\/legal\/privacy\.html#waitlist"/); assert.match(html, /href="leave\/"/);
  for (const v of ['c1', 'c2', 'c3', 'mix']) assert.doesNotMatch(fs.readFileSync(new URL(`${v}/index.html`, L), 'utf8'), / href="[^"]*screen=create"/, v + ': the design page does not link the create screen');
});
