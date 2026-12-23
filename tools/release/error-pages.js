#!/usr/bin/env node
'use strict';
/* The error pages (launch ops 2026-12-23): 404, 500 and offline, for the public site (site/) and for the app (app/). One source, so the six
   pages cannot drift apart; the states design (design/states.html: notfound, server, offline) with the wren, one heading and a way back.
   No hint lines (RULES U-10): a heading and the buttons, nothing else.

     node tools/release/error-pages.js            writes the six pages
     node tools/release/error-pages.js --check    exit 1 if a page on disk differs from what this file makes

   Where each page is used:
     site/404.html      Firebase Hosting serves /404.html, with status 404, for every path it has no file for (the app's too). It can be
                        served at ANY depth, so it is self-contained: inline style, the wren inline, absolute links (/ and /app/).
     site/500.html      site/offline.html   the site's service worker (site/site-sw.js, registered by site/landing/landing.js) answers a
                        navigation outside /app/ and /admin/ with them: 5xx -> 500.html, no network -> offline.html. Self-contained too.
     app/404.html       app/500.html  app/offline.html   kit pages (the kit stylesheet, relative links: the release build rewrites them).
                        app/sw.js sends a navigation inside the app there with a redirect, so their relative links hold: a 404 from the
                        network -> 404.html, a 5xx with no kept copy -> 500.html, no network and no kept copy -> offline.html.
   The in-app "this page doesn't exist" for an unknown #route is a screen of the shell (features/not-found.js), the same words. */
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '../..');
const { NAME } = require('../../functions/config/brand.js');
const MASCOT = (state, dark) => fs.readFileSync(path.join(ROOT, `design/brand/wrenna/mascot/mascot-${state}-${dark ? 'dark' : 'light'}.svg`), 'utf8').trim()
  .replace(/^<svg /, `<svg class="wren wren--${dark ? 'dark' : 'light'}" aria-hidden="true" focusable="false" width="120" height="120" `).replace(/ role="img" aria-label="[^"]*"/, '');
// app pages load the kit, so the light wren is drawn with the design tokens (design/tokens.json color.wren -> --color-wren-*):
// fill="#B4542A" becomes style="fill:var(--color-wren-body)", and the page holds no hand-written colour (U-2). A colour with no token stops the build.
const WREN = Object.entries(JSON.parse(fs.readFileSync(path.join(ROOT, 'design/tokens.json'), 'utf8')).color.wren).filter(([k]) => !k.startsWith('$'));
const hex6 = (h) => { h = h.replace('#', '').toUpperCase(); return '#' + (h.length === 3 ? h.split('').map((c) => c + c).join('') : h); };
const tokenOf = (h) => { const hit = WREN.find(([, v]) => v.toUpperCase() === hex6(h)); if (!hit) throw new Error(`error-pages: mascot colour ${h} has no color.wren token in design/tokens.json`); return `var(--color-wren-${hit[0]})`; };
const TOKENED = (svg) => svg.replace(/<[a-z]+\b[^>]*>/g, (tag) => {
  const css = []; const out = tag.replace(/ (fill|stroke)="(#[0-9A-Fa-f]{3,6})"/g, (m, prop, h) => { css.push(`${prop}:${tokenOf(h)}`); return ''; });
  return css.length ? out.replace(/^<([a-z]+)/, `<$1 style="${css.join(';')}"`) : tag;
});

// the words (states design): what happened, and the way back. Same words in the app's shell screen (features/not-found.js).
const KINDS = {
  404: { title: 'Page not found', h1: 'This page doesn’t exist', wren: 'thinking' },
  500: { title: 'Something went wrong', h1: 'Something went wrong on our side', wren: 'thinking' },
  offline: { title: 'You’re offline', h1: 'You’re offline', wren: 'idle' },
};
// site: Night paper, Sand ink, Ember button (the landing's brand pair, site/landing/kits/sh/kit.css: --color-paper, --color-ink, --color-accent)
const SITE_CSS = `:root{color-scheme:only dark}html,body{margin:0;min-height:100%;background:#1A1614;color:#F6EEE7}
body{font-family:Inter,ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;-webkit-text-size-adjust:100%}
.err{min-height:100vh;min-height:100dvh;box-sizing:border-box;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:20px;padding:max(32px,env(safe-area-inset-top)) 24px max(32px,env(safe-area-inset-bottom));text-align:center}
.brand{display:inline-flex;align-items:center;gap:8px;min-height:44px;color:#F6EEE7;font-weight:650;font-size:1.125rem;text-decoration:none}
.wren{width:120px;height:120px}.wren--light{display:none}
h1{margin:0;max-width:20ch;font-size:clamp(1.75rem,6vw,2.5rem);line-height:1.15;font-weight:640;letter-spacing:-.01em;overflow-wrap:anywhere}
.acts{display:flex;flex-wrap:wrap;gap:12px;justify-content:center}
.acts a{display:inline-flex;align-items:center;justify-content:center;min-height:48px;padding:0 22px;border-radius:999px;font-size:1.0625rem;font-weight:600;text-decoration:none}
.pri{background:#EC8E5E;color:#1A1614}.sec{color:#F6EEE7;box-shadow:inset 0 0 0 2px #A8968A}
a:focus-visible{outline:3px solid #7CB4FF;outline-offset:3px}`;
// app: the kit (light Precision look, Today's colour), plus the layout of the states design
const APP_CSS = `body{margin:0;background:var(--color-bg)}
.err{min-height:100vh;min-height:100dvh;box-sizing:border-box;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:20px;padding:max(32px,env(safe-area-inset-top)) 24px max(32px,env(safe-area-inset-bottom));text-align:center}
.err h1{margin:0;max-width:20ch;overflow-wrap:anywhere;color:var(--color-ink)}.wren{width:120px;height:120px}.wren--dark{display:none}
.err .acts{display:flex;flex-wrap:wrap;gap:12px;justify-content:center}.err .btn{min-height:48px}`;
const SITE_CSP = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data:; connect-src 'none'; object-src 'none'; base-uri 'self'; form-action 'none'";
const APP_CSP = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data:; connect-src 'none'; object-src 'none'; base-uri 'self'; form-action 'none'";

// href "" reloads the address the page was served at (a retry without a script)
function sitePage(kind) {
  const k = KINDS[kind];
  const acts = kind === '404' ? `<a class="pri" href="/">Go to the home page</a><a class="sec" href="/app/">Open ${NAME}</a>`
    : `<a class="pri" href="">Try again</a><a class="sec" href="/">Go to the home page</a>`;
  return `<!doctype html>
<html lang="en" data-error="${kind}">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${SITE_CSP}">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="noindex">
<meta name="color-scheme" content="only dark">
<meta name="theme-color" content="#1A1614">
<title>${k.title} · ${NAME}</title>
<link rel="icon" href="/design/brand/wrenna/favicon/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="/design/kit/fonts.css">
<style>${SITE_CSS}</style>
</head>
<body>
<!-- Written by tools/release/error-pages.js: edit it there, then run it. -->
<main class="err">
<a class="brand" href="/">${NAME}</a>
${MASCOT(k.wren, true)}
<h1>${k.h1}</h1>
<div class="acts">${acts}</div>
</main>
</body>
</html>
`;
}
function appPage(kind) {
  const k = KINDS[kind];
  // relative links: app/sw.js redirects to these pages, so the address is always app/<page>.html and "./" is the app's Today
  const acts = `<a class="btn btn--primary" href="./">${kind === '404' ? 'Go to Today' : 'Try again'}</a>`;
  return `<!doctype html>
<html lang="en" data-look="precision" data-theme="light" data-size="compact" data-error="${kind}">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${APP_CSP}">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="noindex">
<meta name="color-scheme" content="only light">
<title>${k.title} · ${NAME}</title>
<link rel="icon" href="../design/brand/wrenna/favicon/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="../design/kit/index.css">
<style>${APP_CSS}</style>
</head>
<body>
<!-- Written by tools/release/error-pages.js: edit it there, then run it. -->
<main class="err">
${TOKENED(MASCOT(k.wren, false))}
<h1 class="t-title-1">${k.h1}</h1>
<div class="acts">${acts}</div>
</main>
</body>
</html>
`;
}
const PAGES = () => ({
  'site/404.html': sitePage('404'), 'site/500.html': sitePage('500'), 'site/offline.html': sitePage('offline'),
  'app/404.html': appPage('404'), 'app/500.html': appPage('500'), 'app/offline.html': appPage('offline'),
});

function main(argv) {
  const pages = PAGES(), check = argv.includes('--check'), stale = [];
  for (const [f, html] of Object.entries(pages)) {
    const abs = path.join(ROOT, f), now = fs.existsSync(abs) ? fs.readFileSync(abs, 'utf8') : null;
    if (now === html) continue;
    if (check) stale.push(f); else fs.writeFileSync(abs, html);
  }
  if (check && stale.length) { console.error('error pages out of date (run: node tools/release/error-pages.js): ' + stale.join(', ')); return 1; }
  console.log(check ? 'error pages: up to date' : `error pages: ${Object.keys(pages).length} written`); return 0;
}
if (require.main === module) process.exit(main(process.argv.slice(2)));
module.exports = { PAGES, KINDS, SITE_CSP, APP_CSP };
