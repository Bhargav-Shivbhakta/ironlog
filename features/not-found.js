// The "this page doesn't exist" screen of the shell (launch ops 2026-12-23): an unknown #name in any door (core/router/router.js, route
// `notfound`). Same words as the error pages (tools/release/error-pages.js, design/states.html "notfound"): the wren, one heading, a way back.
// No hint line (RULES U-10). Inside Today's door the way back is Today; in an app's own door it is that app's home and Today.
import { BRAND, pair } from '../core/brand.js';
import { ROUTES } from '../core/router/routes.js';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const NOT_FOUND = { title: 'Page not found', h1: 'This page doesn’t exist' };

export function notFoundView({ door = 'today', landing = 'today' } = {}) {
  const home = landing && ROUTES[landing] ? landing : 'today';
  const acts = [`<a class="btn btn--primary" href="#${esc(home)}" data-act="nav|${esc(home)}">Go to ${esc(ROUTES[home].title)}</a>`];
  if (door !== 'today' && home !== 'today') acts.push(`<a class="btn btn--neutral" href="#today" data-act="open|today">Go to Today</a>`);
  return `<section class="empty nf" data-not-found aria-labelledby="nf-h"><span class="nf-wren" aria-hidden="true">${pair({ light: BRAND.mascot('thinking', false), dark: BRAND.mascot('thinking', true) }, 'alt="" width="96" height="96"')}</span>` +
    `<h1 class="t-title-1" id="nf-h">${NOT_FOUND.h1}</h1><div class="acts" style="display:flex;flex-wrap:wrap;gap:var(--space-3);justify-content:center">${acts.join('')}</div></section>`;
}
