// The product's name, in one place (CEO 2026-12-22: Wrenna). The sidebar's logo slot, the sign-in screen and the page titles read it here; the static
// door pages (app/*/index.html <title>, <noscript>) and app/home-hub.webmanifest carry the same word: change them together.
// The mark is a neutral placeholder until design/brand/wrenna/ has the final icon files.
// mark: the logo's file under design/brand/wrenna/ (site-relative, e.g. 'design/brand/wrenna/mark.svg') once it exists; null draws the neutral placeholder
export const BRAND = { name: 'Wrenna', mark: null };
export const titled = (page) => (page ? `${page} · ${BRAND.name}` : BRAND.name);
