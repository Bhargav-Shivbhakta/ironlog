// Builds a landing page from section modules. Runs in the browser (site/landing/landing.js, for a config the page was not built for)
// and in Node (tools/landing/build-pages.mjs, which writes the static pages). No DOM: strings in, strings out.
//   sections: registry.sections (sections/registry.json); ids: the order wanted; src(base) -> the section's section.html text.
// Every section is wrapped in <div class="ls lp-<family> ls-<base>" data-ls="<id>">: its CSS is scoped to that root, so any order works.

export const ROLES = ['banner', 'nav', 'main', 'footer'];

// [ids] -> { list: [{id, base, entry}], dropped: [ids] }   unknown or repeated ids are dropped (and reported), never fatal
export function resolve(sections, ids) {
  const seen = new Set(), list = [], dropped = [];
  for (const id of ids || []) {
    const entry = typeof id === 'string' && Object.prototype.hasOwnProperty.call(sections, id) ? sections[id] : null;
    if (!entry || seen.has(id)) { dropped.push(id); continue; }
    seen.add(id); list.push({ id, base: entry.base || id, entry });
  }
  return { list, dropped };
}

// remove the element that starts at `start` (an index of '<tag'), counting nested tags of the same name
export function cutElement(html, start) {
  const tag = /^<([a-z0-9]+)/i.exec(html.slice(start))[1];
  const re = new RegExp(`<${tag}\\b|</${tag}>`, 'gi'); re.lastIndex = start;
  let depth = 0, m;
  while ((m = re.exec(html))) { depth += m[0][1] === '/' ? -1 : 1; if (depth === 0) return html.slice(0, start) + html.slice(m.index + m[0].length); }
  return html;
}

// the section's params, applied to its markup: hours (c1 day story: which scenes stay), hero:false (the day story starts at 6:30)
export function applyParams(html, params) {
  if (!params) return html;
  if (Array.isArray(params.hours)) html = html.replace(/<!--scene:(s-[a-z]+)-->[\s\S]*?<!--\/scene-->/g, (m, id) => (params.hours.includes(id) ? m : ''));
  if (params.hero === false) {
    const i = html.indexOf('<div class="blk hero"'); if (i >= 0) html = cutElement(html, i);
    html = html.replace('aria-labelledby="c1-day-story--h-hero"', 'aria-labelledby="c1-day-story--h-dawn"');   // the 6:30 heading names the first scene
  }
  return html;
}

const attr = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

// one wrapped section. anchors: a Set of page anchors already used (a second section with the same anchor keeps its own, prefixed)
// brand: the product's name (core/brand.js BRAND.name, carried in registry.js as `brand`); sections write it as @brand
// @root/ is the repo root (the app, design/), @site/ the landing site's own root (site/ in the source tree, the root in the built site)
export function wrap({ id, base, entry }, html, { rootPrefix = '', sitePrefix = rootPrefix + 'site/', anchors = new Set(), brand = '' } = {}) {
  html = applyParams(html, entry.params).split('@root/').join(rootPrefix).split('@site/').join(sitePrefix);
  if (brand) html = html.split('@brand').join(brand);
  // a section made from another one's folder (c1-day-story-3h) names its ids after itself, so both can share a page
  if (id !== base) html = html.split(`${base}--`).join(`${id}--`);
  for (const a of entry.anchors || []) {
    if (!html.includes(`id="${a}"`)) continue;
    if (anchors.has(a)) html = html.split(`id="${a}"`).join(`id="${id}--${a}"`);
    else anchors.add(a);
  }
  const extra = Object.entries(entry.attrs || {}).map(([k, v]) => ` ${k}="${attr(v)}"`).join('');
  return `<div class="ls lp-${entry.family} ls-${base}" data-ls="${attr(id)}" data-ls-base="${attr(base)}"${entry.js ? ' data-ls-js' : ''}${extra}>\n${html.trim()}\n</div>`;
}

// the stylesheets a list needs, in order: kits (one per family), then each section's own
export function styles(list, families) {
  const out = [], fams = [];
  for (const s of list) if (!fams.includes(s.entry.family)) fams.push(s.entry.family);
  for (const f of fams) out.push(families[f].kit + 'kit.css');
  for (const s of list) { const h = `sections/${s.base}/section.css`; if (!out.includes(h)) out.push(h); }
  return out;
}

// the body: banner and nav first, then <main> with the main sections, then the footers
export function body(list, src, opts = {}) {
  const anchors = new Set(), by = { banner: [], nav: [], main: [], footer: [] };
  for (const s of list) by[ROLES.includes(s.entry.role) ? s.entry.role : 'main'].push(wrap(s, src(s.base), { ...opts, anchors }));
  return [...by.banner, ...by.nav, `<main id="main">\n${by.main.join('\n')}\n</main>`, ...by.footer].join('\n');
}

// page-level look from the first main section's family: the html background (seen past the page ends) and the anchor offset
export function pageLook(list, families) {
  const first = list.find((s) => s.entry.role === 'main') || list[0];
  return (first && families[first.entry.family].page) || { bg: '#1A1614', scrollPad: '96px' };
}

// The sign-up mode written into a built page (tools/landing/build-pages.mjs), so the page is right before any script runs; landing.js
// apply() does the same on the live page and can undo it. Strings only.
//   [data-mode="open"|"waitlist"]: hidden unless it is this mode's block
//   waitlist: every create or join button says "Join the waitlist" and a create link goes to `target` (the form's anchor); the link's own
//   address and text are kept in data-open-href / data-open-text, so the live page can switch back to open
export const WAIT_CTA = 'Join the waitlist';
export function modeHtml(html, mode, target) {
  html = html.replace(/<([a-z][a-z0-9]*)\b([^>]*?)\sdata-mode="(open|waitlist)"([^>]*)>/g, (all, tag, a, m, b) => {
    const rest = (a + ' data-mode="' + m + '"' + b).replace(/\shidden(="")?(?=[\s>]|$)/g, '');
    return `<${tag}${rest}${m === mode ? '' : ' hidden'}>`;
  });
  if (mode !== 'waitlist') return html;
  return html.replace(/<(a|button)\b([^>]*\bdata-cta="(?:create|join)"[^>]*)>([^<]*)<\/\1>/g, (all, tag, attrs, text) => {
    if (/\sdata-open-text=/.test(attrs)) return all;
    let a = attrs;
    if (tag === 'a' && target) { const h = /\shref="([^"]*)"/.exec(a); if (h && h[1] !== target) a = a.replace(h[0], ` href="${target}" data-open-href="${h[1]}"`); }
    return `<${tag}${a} data-open-text="${attr(text)}">${WAIT_CTA}</${tag}>`;
  });
}
