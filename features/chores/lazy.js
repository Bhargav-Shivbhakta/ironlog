// Everything the Chores app screens need and the widget on Today does not: the pages (People, History, Backup, Points, Seasons, Weather, Helper links, Link to Schedule,
// Connections), their controls and their styles. host.js imports this file with import() the first time a page or one of its controls is used.
import * as A from './app-a.js';
import * as B from './app-b.js';
import * as C from './app-c.js';
import * as E from './app-d.js';
import { actsA, inputsA } from './app-acts.js';
import { actsC, inputsC } from './app-acts-c.js';

export function createApp({ m, eng }) {
  if (typeof document !== 'undefined' && !document.querySelector('link[data-chores-app-css]')) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = new URL('./app.css', import.meta.url).href; l.dataset.choresAppCss = '1'; document.head.append(l); }
  const preps = { ...A.prepare({ m, eng }), ...B.prepare({ m, eng }), ...C.prepare({ m, eng }), ...E.prepare({ m, eng }) }, views = { ...A.views, ...B.views, ...C.views, ...E.views };
  return { views, prep: async (n, arg, D) => preps[n](arg, D || {}), acts: (ctx) => ({ ...actsA(ctx), ...actsC(ctx), ...E.actsD(ctx) }), inputs: (ctx) => ({ ...inputsA(ctx), ...inputsC(ctx), ...E.inputsD(ctx) }) };
}
export { PAGE_ROUTES } from './pages.js';
