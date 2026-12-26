// The live landing page (site/index.html): reads the public config document site/landing, then shows the variant it asks for.
//   1. The page arrives already built with the bundled default (default-config.json), so it reads and works without script or Firebase.
//   2. The config: the copy kept from the last visit at once, else Firestore (REST, no SDK) for up to 450 ms, else the default. A fresh copy
//      is fetched in the background and kept for the next visit. Anything that fails validation is dropped (config.js), key by key.
//   3. If the variant (or the A/B pick, sticky per visitor in localStorage, nothing personal) needs other sections, they are fetched and
//      put in place before anything starts. Copy, prices and the banner are set with textContent only: config text is never HTML.
//   4. The sections start (boot.js), and one "view" is counted for the variant (POST /api/landing-event: the variant and the event, nothing else).
// Preview: ?variant=c1|c2|c3|mix shows that variant and skips the A/B test and the count.
// ?preview=1 (the admin site's frames) shows the unpublished draft the admin page left in this tab's sessionStorage; nothing is counted.
import registry from './registry.js';
import defaults from './default-config.js';
import { validate, pickVariant, sectionsOf, safeHref } from './config.js';
import { resolve, wrap, styles, ROLES, WAIT_CTA } from './assemble.js';
import { boot } from './boot.js';

const HERE = new URL('./', import.meta.url);
const ROOT = new URL('../../', import.meta.url).href;           // the repo root (the build makes this '../': site/ is the root there)
const SITE = new URL('../', import.meta.url).href;              // the landing site's root (site/; the root in the built site)
const CACHE = 'wrenna.landing.config', WAIT_MS = 450, DOC = 'site/landing';
const store = { get: (k) => { try { return localStorage.getItem(k); } catch (_) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (_) { /* private mode */ } } };
const once = { get: (k) => { try { return sessionStorage.getItem(k); } catch (_) { return null; } }, set: (k, v) => { try { sessionStorage.setItem(k, v); } catch (_) { /* private mode */ } } };

/* ---------- Firestore REST: one public document, typed values -> plain JSON */
export function fromFirestore(v) {
  if (!v || typeof v !== 'object') return null;
  if ('stringValue' in v) return v.stringValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return Number(v.doubleValue);
  if ('booleanValue' in v) return !!v.booleanValue;
  if ('nullValue' in v) return null;
  if ('timestampValue' in v) return v.timestampValue;
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(fromFirestore);
  if ('mapValue' in v) return fields(v.mapValue.fields);
  return null;
}
const fields = (f) => Object.fromEntries(Object.entries(f || {}).map(([k, x]) => [k, fromFirestore(x)]));
async function fetchConfig(ms) {
  await import(ROOT + 'assets/firebase-config.js').catch(() => null);   // sets window.IRONLOG_FIREBASE (the build's retarget step rewrites it per project)
  const fb = window.IRONLOG_FIREBASE;
  if (!fb || !fb.projectId) return null;
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), ms);
  try {
    const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(fb.projectId)}/databases/(default)/documents/${DOC}?key=${encodeURIComponent(fb.apiKey || '')}`;
    const r = await fetch(url, { signal: ctl.signal, credentials: 'omit', cache: 'no-store' });
    if (!r.ok) return null;
    const doc = await r.json();
    const raw = fields(doc.fields);
    store.set(CACHE, JSON.stringify({ at: Date.now(), raw }));
    return raw;
  } catch (_) { return null; } finally { clearTimeout(t); }
}
function cached() { try { const c = JSON.parse(store.get(CACHE) || 'null'); return c && c.raw ? c.raw : null; } catch (_) { return null; } }

/* ---------- counting: one view and one sign-up per variant per visit; the variant and the event, nothing else */
let variantLabel = document.documentElement.dataset.lpVariant || 'mix', preview = false;
function count(event) {
  if (preview || !['view', 'signup'].includes(event)) return;
  const k = 'wrenna.landing.sent.' + variantLabel + '.' + event; if (once.get(k)) return; once.set(k, '1');
  const body = JSON.stringify({ variant: variantLabel, event });
  try { if (navigator.sendBeacon && navigator.sendBeacon('/api/landing-event', new Blob([body], { type: 'text/plain' }))) return; } catch (_) { /* fall through */ }
  fetch('/api/landing-event', { method: 'POST', body, keepalive: true, credentials: 'omit', headers: { 'content-type': 'text/plain' } }).catch(() => {});
}

/* ---------- a different section list: fetch the sections, load their CSS, then swap the page body */
async function render(ids, { unify = false } = {}) {
  const { list } = resolve(registry.sections, ['announcement', ...ids]);
  const texts = await Promise.all(list.map((s) => fetch(new URL(`sections/${s.base}/section.html`, HERE)).then((r) => { if (!r.ok) throw new Error(s.base); return r.text(); })));
  const byBase = Object.fromEntries(list.map((s, i) => [s.base, texts[i]]));
  const have = new Set([...document.querySelectorAll('link[rel="stylesheet"]')].map((l) => l.href));
  const want = [...styles(list, registry.families), ...(unify ? ['unify.css'] : [])].map((h) => new URL(h, HERE).href).filter((h) => !have.has(h));
  await Promise.all(want.map((href) => new Promise((ok) => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = href; l.onload = l.onerror = ok; document.head.append(l); })));
  const anchors = new Set(), by = { banner: [], nav: [], main: [], footer: [] };
  for (const s of list) by[ROLES.includes(s.entry.role) ? s.entry.role : 'main'].push(wrap(s, byBase[s.base], { rootPrefix: ROOT, sitePrefix: SITE, anchors, brand: registry.brand }));
  const tpl = document.createElement('template');
  tpl.innerHTML = [...by.banner, ...by.nav, `<main id="main">${by.main.join('\n')}</main>`, ...by.footer].join('\n');
  const ann = tpl.content.querySelector('[data-ls="announcement"]'); if (ann) ann.hidden = true;
  document.querySelectorAll('body > [data-ls], body > main').forEach((n) => n.remove());
  document.body.insertBefore(tpl.content, document.querySelector('body > script[type="module"]'));
  document.documentElement.dataset.lpSections = ids.join(' ');
}

/* ---------- the config's texts, all as text */
export function apply(config, doc = document) {
  const roots = [...doc.querySelectorAll('[data-ls]')];
  // copy per section: the first match for a headline or a subline, every match for a button
  for (const r of roots) {
    const c = config.copy && config.copy[r.dataset.ls], spec = (registry.sections[r.dataset.ls] || {}).copy || {};
    if (!c) continue;
    for (const [f, text] of Object.entries(c)) { if (!spec[f]) continue; const els = [...r.querySelectorAll(spec[f].sel)]; (f === 'cta' ? els : els.slice(0, 1)).forEach((el) => { el.textContent = text; el.dataset.lpCopy = f; }); }
  }
  // prices
  for (const [k, p] of Object.entries(config.prices || {})) {
    if (p.amount) doc.querySelectorAll(`[data-price="${k}"]`).forEach((el) => { el.textContent = p.amount; });
    if (p.note !== undefined) doc.querySelectorAll(`[data-price-note="${k}"]`).forEach((el) => { el.textContent = p.note; el.hidden = !p.note; });
  }
  // sign-up mode
  const mode = config.signup;
  roots.forEach((r) => { r.dataset.signup = mode; });
  doc.querySelectorAll('[data-mode]').forEach((el) => { el.hidden = el.dataset.mode !== mode; });
  // waitlist: every create or join button goes to the email form and says so; the link's own address and text are kept (data-open-href,
  // data-open-text; the build writes the default mode into the page the same way, assemble.js modeHtml), so open mode puts them back
  const target = doc.getElementById('signup') ? '#signup' : doc.getElementById('join') ? '#join' : null;
  doc.querySelectorAll('[data-cta="create"], [data-cta="join"]').forEach((a) => {
    if (mode === 'waitlist') {
      if (a.closest('[data-mode="open"]')) return;
      if (a.tagName === 'A' && target && a.getAttribute('href') !== target) { if (a.dataset.openHref === undefined) a.dataset.openHref = a.getAttribute('href'); a.setAttribute('href', target); }
      if (!a.dataset.lpCopy) { if (a.dataset.openText === undefined) a.dataset.openText = a.textContent; a.textContent = WAIT_CTA; }
    } else {
      if (a.dataset.openHref !== undefined) a.setAttribute('href', a.dataset.openHref);
      if (a.dataset.openText !== undefined && !a.dataset.lpCopy) a.textContent = a.dataset.openText;
    }
  });
  // the banner
  const ban = doc.querySelector('[data-ls="announcement"]'), a = config.announcement;
  if (ban) {
    const live = a && (!a.until || Date.parse(a.until) > Date.now());
    ban.hidden = !live;
    if (live) {
      ban.querySelector('[data-ann="text"]').textContent = a.text;
      const link = ban.querySelector('[data-ann="link"]'), href = a.link && safeHref(a.link.href);
      link.hidden = !href;
      if (href) { link.textContent = a.link.label; link.setAttribute('href', href); if (/^https:/.test(href)) link.setAttribute('rel', 'noopener'); }
    }
  }
  // links to sections that are not on this page hide themselves (nav and footer)
  doc.querySelectorAll('[data-ls] a[href^="#"]').forEach((l) => { const id = l.getAttribute('href').slice(1); if (id && id !== 'top' && id !== 'main' && !doc.getElementById(id)) l.hidden = true; });
}

/* ---------- start */
async function start() {
  const q = new URLSearchParams(location.search), forced = q.get('variant');
  const draft = q.has('preview') ? once.get('wrenna.landing.preview') : null;
  if (q.has('preview')) preview = true;
  let raw = draft ? JSON.parse(draft) : cached(), fresh = null;
  const net = draft ? Promise.resolve(null) : fetchConfig(raw ? 4000 : WAIT_MS);
  if (!raw) raw = await net; else net.then((x) => { fresh = x; });
  const { config, warnings } = validate(raw || defaults, registry);
  if (warnings.length) console.warn('landing config:', warnings);
  let variant;
  if (forced && (registry.variants[forced] || (preview && forced === 'custom'))) { variant = forced; preview = true; }
  else variant = pickVariant(config, { store });
  variantLabel = variant;
  const ids = sectionsOf(config, registry, variant);
  if (ids.join(' ') !== document.documentElement.dataset.lpSections) {
    try { await render(ids, { unify: !!(registry.variants[variant] || {}).unify }); }
    catch (e) { console.error('landing: could not show ' + variant + '; showing the built-in page', e); variantLabel = document.documentElement.dataset.lpVariant; }
  }
  document.documentElement.dataset.lpVariant = variantLabel;
  apply(config);
  window.__landing = { variant: variantLabel, config, count, fresh: () => fresh };
  await boot();
  count('view');
  // a sign-up: any create link in open mode; the forms (shared sign-up, c3's card) count their own submit, open or waitlist
  document.addEventListener('click', (e) => { const a = e.target.closest && e.target.closest('a[data-cta="create"]'); if (a && config.signup === 'open') count('signup'); });
}
start().catch((e) => { console.error('landing:', e); boot(); });
// the site's own small worker (site/site-sw.js): a page that cannot load shows the offline or 500 page. After the page has loaded, never on the way.
if ('serviceWorker' in navigator && location.protocol === 'https:' && window.top === window && !document.documentElement.hasAttribute('data-lp-static')) {
  addEventListener('load', () => setTimeout(() => navigator.serviceWorker.register(new URL('../site-sw.js', import.meta.url), { scope: new URL('../', import.meta.url).pathname }).catch(() => {}), 3000), { once: true });
}
