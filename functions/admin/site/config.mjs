// The landing page config (Firestore document site/landing, written by the admin site): validate and clean it. Pure, no DOM, no network;
// used by landing.js in the browser, by tools/landing/build-pages.mjs and by the tests (site/landing/test/config.test.mjs).
// The rules are written down in config.schema.json; LIMITS below must match it (the tests check). Anything that does not pass is dropped
// with a warning and the page uses its default for that key: a bad config never breaks the page, and no config text is ever HTML.

export const VARIANTS = ['c1', 'c2', 'c3', 'mix', 'custom'];
export const SIGNUP = ['waitlist', 'open'];
export const PRICE_KEYS = ['free', 'app', 'all'];
export const COPY_FIELDS = ['headline', 'subline', 'cta'];
export const LIMITS = {
  sections: 20, sectionId: 40, copy: { headline: 80, subline: 160, cta: 32 }, priceAmount: 24, priceNote: 60,
  announcement: 140, linkLabel: 40, href: 300, abVariants: 4, abKey: 40, bytes: 20000,
};
// signup: 'waitlist' while the site says coming soon (CEO 2026-12-25); the admin site switches to 'open' when sign-up opens
export const DEFAULTS = { variant: 'mix', signup: 'waitlist' };

const isObj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
// plain text only: control characters out, whitespace collapsed, trimmed
// (bidi embeddings, overrides and isolates U+202A–202E, U+2066–2069 too: they could flip how the page or the admin site shows the text)
export const clean = (s) => String(s).replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028\u2029\u202a-\u202e\u2066-\u2069\ufeff]/g, ' ').replace(/\s+/g, ' ').trim();
// a link the banner may use: a path on this site ("/app/", "#faq") or https; never javascript:, data:, //host or anything else
// Text goes on a public page: no markup, whatever the page does with it. The name of the first field whose text holds < or > ('' for a
// top-level string), or null when there is none. One copy for the admin page (before Publish) and the server (functions/admin/landing.js).
export function markupKey(v, key = '') {
  if (typeof v === 'string') return /[<>]/.test(v) ? key : null;
  if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) { const bad = markupKey(x, k); if (bad !== null) return bad; }
  return null;
}
export function safeHref(h) {
  if (typeof h !== 'string') return null;
  const s = h.trim();
  if (!s || s.length > LIMITS.href || /[\s<>"'`\\]/.test(s)) return null;
  if (/^#[A-Za-z][\w-]*$/.test(s)) return s;
  if (/^\/(?!\/)[\w\-./?=&%#~]*$/.test(s)) return s;
  try { const u = new URL(s); if (u.protocol === 'https:' && !u.username && !u.password) return u.href; } catch (_) { /* not a URL */ }
  return null;
}

// (raw, registry) -> { config, errors, warnings }. errors: the config could not be used at all; warnings: a key was dropped.
export function validate(raw, registry) {
  const errors = [], warnings = [], config = { ...DEFAULTS };
  const sections = (registry && registry.sections) || {};
  if (!isObj(raw)) { errors.push('the config is not an object'); return { config, errors, warnings }; }
  try { if (JSON.stringify(raw).length > LIMITS.bytes) { errors.push(`the config is over ${LIMITS.bytes} bytes`); return { config, errors, warnings }; } } catch (_) { errors.push('the config cannot be read'); return { config, errors, warnings }; }
  const known = new Set(['variant', 'sections', 'abTest', 'copy', 'prices', 'announcement', 'signup', 'updatedAt', 'updatedBy', 'version']);
  for (const k of Object.keys(raw)) if (!known.has(k)) warnings.push(`unknown key ${k} ignored`);

  // sections (for custom): known ids only, each once
  let list = null;
  if (raw.sections !== undefined) {
    if (!Array.isArray(raw.sections)) warnings.push('sections is not a list');
    else {
      list = [];
      for (const id of raw.sections.slice(0, LIMITS.sections)) {
        if (typeof id !== 'string' || id.length > LIMITS.sectionId || !Object.prototype.hasOwnProperty.call(sections, id)) { warnings.push(`unknown section ${String(id).slice(0, 40)} dropped`); continue; }
        if (list.includes(id)) { warnings.push(`section ${id} listed twice`); continue; }
        list.push(id);
      }
      if (raw.sections.length > LIMITS.sections) warnings.push(`only the first ${LIMITS.sections} sections are used`);
      if (!list.some((id) => sections[id].role === 'main')) { if (raw.sections.length) warnings.push('sections has no main section'); list = null; }
    }
  }
  if (list) config.sections = list;

  if (raw.variant !== undefined) {
    if (!VARIANTS.includes(raw.variant)) warnings.push(`variant ${String(raw.variant).slice(0, 20)} is not one of ${VARIANTS.join(', ')}`);
    else if (raw.variant === 'custom' && !config.sections) warnings.push('variant custom needs a sections list; using the default');
    else config.variant = raw.variant;
  }

  if (raw.abTest !== undefined && raw.abTest !== null) {
    const a = raw.abTest, ok = isObj(a) && Array.isArray(a.variants) && Array.isArray(a.split) && a.variants.length >= 2 && a.variants.length <= LIMITS.abVariants && a.split.length === a.variants.length;
    const vs = ok ? a.variants : [], sp = ok ? a.split : [];
    const good = ok && vs.every((v) => VARIANTS.includes(v) && (v !== 'custom' || config.sections)) && new Set(vs).size === vs.length
      && sp.every((n) => Number.isInteger(n) && n >= 0 && n <= 100) && sp.reduce((s, n) => s + n, 0) === 100
      && (a.key === undefined || (typeof a.key === 'string' && /^[\w-]{1,40}$/.test(a.key)));
    if (good) config.abTest = { variants: [...vs], split: [...sp], ...(a.key ? { key: a.key } : {}) };
    else {
      const n = ok ? vs.length : 0, sum = ok ? sp.reduce((s, x) => s + (Number(x) || 0), 0) : 0;
      warnings.push(!ok ? 'A/B test not used: pick 2 to 4 designs and give each a share of visitors'
        : new Set(vs).size !== n ? 'A/B test not used: each design can be in the test only once'
        : vs.some((v) => !VARIANTS.includes(v) || (v === 'custom' && !config.sections)) ? 'A/B test not used: one of the designs does not exist (Custom needs its own section list)'
        : !sp.every((x) => Number.isInteger(x) && x >= 0 && x <= 100) ? 'A/B test not used: each share is a whole number from 0 to 100'
        : sum !== 100 ? `A/B test not used: the shares add up to ${sum}%, they must add up to 100%`
        : 'A/B test not used: the test name may use letters, digits, - and _ only (40 at most)');
    }
  }

  if (raw.copy !== undefined) {
    if (!isObj(raw.copy)) warnings.push('copy is not an object');
    else {
      const out = {};
      for (const [sid, fields] of Object.entries(raw.copy)) {
        const spec = sections[sid] && sections[sid].copy;
        if (!spec || !isObj(fields)) { warnings.push(`copy for ${sid.slice(0, 40)}: no such section, or it has no text to change`); continue; }
        for (const [f, v] of Object.entries(fields)) {
          if (!COPY_FIELDS.includes(f) || !spec[f]) { warnings.push(`copy ${sid}.${f.slice(0, 20)}: this section has no ${f.slice(0, 20)}`); continue; }
          if (typeof v !== 'string') { warnings.push(`copy ${sid}.${f}: not text`); continue; }
          const t = clean(v), max = Math.min(spec[f].max, LIMITS.copy[f]);
          if (!t) { warnings.push(`copy ${sid}.${f}: empty`); continue; }
          if (t.length > max) { warnings.push(`copy ${sid}.${f}: ${t.length} characters, the most is ${max}; the page keeps its own text`); continue; }
          (out[sid] = out[sid] || {})[f] = t;
        }
      }
      if (Object.keys(out).length) config.copy = out;
    }
  }

  if (raw.prices !== undefined) {
    if (!isObj(raw.prices)) warnings.push('prices is not an object');
    else {
      const out = {};
      for (const [k, v] of Object.entries(raw.prices)) {
        if (!PRICE_KEYS.includes(k) || !isObj(v)) { warnings.push(`prices.${k.slice(0, 20)} ignored (free, app or all, each {amount, note})`); continue; }
        const p = {};
        if (typeof v.amount === 'string' && clean(v.amount) && clean(v.amount).length <= LIMITS.priceAmount) p.amount = clean(v.amount); else if (v.amount !== undefined) warnings.push(`prices.${k}.amount: text up to ${LIMITS.priceAmount} characters`);
        if (typeof v.note === 'string' && clean(v.note).length <= LIMITS.priceNote) p.note = clean(v.note); else if (v.note !== undefined) warnings.push(`prices.${k}.note: text up to ${LIMITS.priceNote} characters`);
        if (Object.keys(p).length) out[k] = p;
      }
      if (Object.keys(out).length) config.prices = out;
    }
  }

  if (raw.announcement !== undefined && raw.announcement !== null) {
    const a = raw.announcement;
    if (!isObj(a) || typeof a.text !== 'string' || !clean(a.text)) warnings.push('announcement needs text');
    else if (clean(a.text).length > LIMITS.announcement) warnings.push(`announcement: over ${LIMITS.announcement} characters; not shown`);
    else {
      const ann = { text: clean(a.text) };
      if (a.link !== undefined && a.link !== null) {
        const href = isObj(a.link) ? safeHref(a.link.href) : null, label = isObj(a.link) && typeof a.link.label === 'string' ? clean(a.link.label) : '';
        if (href && label && label.length <= LIMITS.linkLabel) ann.link = { href, label };
        else warnings.push('announcement.link needs a label (40 characters at most) and a link to this site or https; the link was dropped');
      }
      if (typeof a.until === 'string' && !Number.isNaN(Date.parse(a.until))) ann.until = new Date(Date.parse(a.until)).toISOString();
      else if (a.until !== undefined) warnings.push('announcement.until is not a date');
      config.announcement = ann;
    }
  }

  if (raw.signup !== undefined) { if (SIGNUP.includes(raw.signup)) config.signup = raw.signup; else warnings.push(`signup is waitlist or open`); }
  // every design this config can show must be able to take a sign-up in its mode (the admin site and the server refuse to publish otherwise)
  if (registry && registry.variants) for (const v of (config.abTest ? config.abTest.variants : [config.variant])) { const why = signupProblem(config, registry, v); if (why) errors.push(why); }
  return { config, errors, warnings };
}

// sections that hold an email form for the waitlist (the anchor its buttons go to)
export const SIGNUP_FORMS = { signup: 'signup', 'c3-pricing': 'join' };
// the section list a variant shows. In waitlist mode a page without an email form gets the shared sign-up section before its footer,
// so every "Join the waitlist" button has a form to go to (c1 and c2 have none of their own).
export function sectionsOf(config, registry, variant) {
  const ids = variant === 'custom' ? (config.sections || registry.variants[DEFAULTS.variant].sections) : (registry.variants[variant] || registry.variants[DEFAULTS.variant]).sections;
  if (config.signup !== 'waitlist' || ids.some((id) => SIGNUP_FORMS[id])) return ids;
  const at = ids.findIndex((id) => registry.sections[id] && registry.sections[id].role === 'footer');
  return at < 0 ? [...ids, 'signup'] : [...ids.slice(0, at), 'signup', ...ids.slice(at)];
}
// the page a config shows in a design and mode can take sign-ups: null, or why not (the admin site and the server refuse to publish then)
export function signupProblem(config, registry, variant) {
  const ids = sectionsOf(config, registry, variant);
  if (config.signup === 'waitlist' && !ids.some((id) => SIGNUP_FORMS[id])) return `${variant}: waitlist mode needs a section with an email form (sign-up)`;
  if (config.signup === 'open' && !ids.some((id) => SIGNUP_FORMS[id] || (registry.sections[id] && registry.sections[id].copy && registry.sections[id].copy.cta))) return `${variant}: open mode needs a section with a create button (a nav, a hero, a price list or the sign-up)`;
  return null;
}

// A/B: the variant this visitor sees. Sticky: the pick is kept in storage under the test's key, with nothing about the visitor in it.
// rnd: () => [0, 1)   store: { get(k), set(k, v) } (localStorage in the browser)
export function pickVariant(config, { rnd = Math.random, store = null } = {}) {
  const ab = config.abTest;
  if (!ab) return config.variant;
  const key = 'wrenna.landing.ab.' + (ab.key || ab.variants.join('-') + '.' + ab.split.join('-'));
  const kept = store && store.get(key);
  if (kept && ab.variants.includes(kept)) return kept;
  let r = rnd() * 100, pick = ab.variants[ab.variants.length - 1];
  for (let i = 0; i < ab.variants.length; i++) { if (r < ab.split[i]) { pick = ab.variants[i]; break; } r -= ab.split[i]; }
  if (store) store.set(key, pick);
  return pick;
}
