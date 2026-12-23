// Open an app's settings page from inside the app (the "…" first row, a header gear) and put the focus on its title once it is drawn, so a key or
// screen-reader user lands on the new page (A6), not on the body.
export function openSettings(app, page = 'app:' + app) {
  location.hash = '#settings?p=' + encodeURIComponent(page);
  const t0 = Date.now(), f = () => {
    const h = document.querySelector(`.sv[data-sv-page="${page}"] .sv-main h1, .sv[data-sv-page="${page}"] h1`);
    if (h) { if (!h.hasAttribute('tabindex')) h.tabIndex = -1; h.focus({ preventScroll: true }); } else if (Date.now() - t0 < 3000) requestAnimationFrame(f);
  };
  requestAnimationFrame(f);
}
