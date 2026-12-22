// The product's name and marks, in one place (CEO 2026-12-22: Wrenna; the assistant is Wren). The sidebar, the sign-in screen, Search's answer
// card and the page titles read them here; the static door pages (app/*/index.html <title>, <noscript>, favicon links) and app/home-hub.webmanifest
// carry the same name and files: change them together. Files are the brand set in design/brand/wrenna/ (the release build copies them, BRAND_FILES).
const B = 'design/brand/wrenna/';
export const BRAND = {
  name: 'Wrenna', assistant: 'Wren', tagline: 'Meals, chores, money and plans for the whole household.',
  mark: { light: B + 'icon-light-small.svg', dark: B + 'icon-dark-small.svg' },          // the sidebar's 28 px mark
  icon: { light: B + 'icon-light-large.svg', dark: B + 'icon-dark-large.svg' },          // the sign-in screen
  word: { light: B + 'wordmark/wordmark-light.svg', dark: B + 'wordmark/wordmark-dark.svg' },
  mascot: (state, dark) => `${B}mascot/mascot-${state}-${dark ? 'dark' : 'light'}-24.svg`,      // Wren: idle, thinking, listening, done
};
export const MASCOT_STATES = ['idle', 'thinking', 'listening', 'done'];
// every file of the set the pages use (tools/release/build.js copies them and keeps them for offline)
export const BRAND_FILES = [...Object.values(BRAND.mark), ...Object.values(BRAND.icon), ...Object.values(BRAND.word), ...MASCOT_STATES.flatMap((s) => [BRAND.mascot(s, false), BRAND.mascot(s, true)]),
  ...['favicon/favicon.svg', 'favicon/favicon.ico', 'favicon/apple-touch-icon.png', 'icon-dark-favicon.svg', 'pwa/icon-192.png', 'pwa/icon-512.png', 'pwa/maskable-192.png', 'pwa/maskable-512.png'].map((f) => B + f)];
// a site-root path as a full address (this file sits one folder down from the site root, in the source tree and as a built chunk alike)
export const brandUrl = (p) => new URL('../' + p, import.meta.url).href;
// the light and the dark file side by side; design/kit/shell.css shows the one for the page's theme
export const pair = (files, attrs) => `<img class="wr-l" src="${brandUrl(files.light)}" ${attrs}><img class="wr-d" src="${brandUrl(files.dark)}" ${attrs}>`;
export const titled = (page) => (page ? `${page} · ${BRAND.name}` : BRAND.name);
