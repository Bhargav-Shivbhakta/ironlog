// Dark mode for any check that opens pages with Playwright, without changing that check: preload it with
//   NODE_OPTIONS=--require=./tools/test/launch/dark.js node tools/test/ui-check.js ...
// Every new browser context gets prefers-color-scheme: dark, hub.theme = dark (what doors/look-boot.js reads) and <html data-theme="dark">
// (for dev pages without the boot snippet). Used by launch-check A5 for the "light and dark" part of the line.
const pw = require('playwright');
const DARK = () => { try { localStorage.setItem('hub.theme', 'dark'); } catch (e) {} const set = () => document.documentElement && document.documentElement.setAttribute('data-theme', 'dark'); set(); document.addEventListener('DOMContentLoaded', set); };
const wrapBrowser = (b) => {
  const nc = b.newContext.bind(b);
  b.newContext = async (o = {}) => { const c = await nc({ ...o, colorScheme: 'dark' }); await c.addInitScript(DARK); return c; };
  b.newPage = async (o = {}) => { const c = await b.newContext(o); const p = await c.newPage(); return p; };
  return b;
};
const launch = pw.chromium.launch.bind(pw.chromium);
pw.chromium.launch = async (...a) => wrapBrowser(await launch(...a));
