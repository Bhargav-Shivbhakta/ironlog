// The ONE place for "no double information" (LAUNCH A16): the day's cards never repeat each other, and never repeat a row a widget on
// the same screen already shows. Shared by the cards (day-cards.js) and the board (today.js).
// The same thing can arrive twice under different ids (a chore, and the Schedule block that is linked to it), so the title counts too.
export const titleKey = (t) => String(t || '').trim().toLowerCase().replace(/^pay\s+/, '').replace(/\s+/g, ' ');
export const itemKey = (x) => `${x.kind}:${x.id}`;

// items of `list` that none of `shown` already names
export function without(list, shown) {
  const ids = new Set(shown.map(itemKey)), titles = new Set(shown.map((x) => titleKey(x.title)).filter(Boolean));
  return list.filter((x) => !ids.has(itemKey(x)) && !titles.has(titleKey(x.title)));
}
// one card never lists the same title twice (the first, higher ranked one stays)
export function unique(list) {
  const seen = new Set();
  return list.filter((x) => { const k = titleKey(x.title) || itemKey(x); if (seen.has(k)) return false; seen.add(k); return true; });
}

// after drawing, on each screen: the morning pick keeps every row (with Confirm and Focus); the other places (list widgets, the other
// cards) drop what it names. Then the other cards drop what a widget, the Now card or an earlier card on the same screen names.
// Time-ordered views (the thread, Now, the Schedule widget) are never thinned: a day with a hole in it would read wrong.
const PICKS = '.day-card[data-card="pick"], .day-card[data-card="picks"]';
const ROWS = 'li, .wl, .row';
const leaves = (scope, sel) => [...scope.querySelectorAll(sel)].filter((e) => !e.children.length && e.textContent.trim());
function thin(screen, picked) {
  for (const body of screen.querySelectorAll('.wgrid .widget:not([data-type="schedule"]) .widget-body, .panel .widget:not([data-type="schedule"]) .widget-body')) {
    let hid = false;
    for (const e of leaves(body, '*')) {
      if (!picked.has(titleKey(e.textContent))) continue;
      const row = e.closest(ROWS); if (row && body.contains(row) && !row.hidden) { row.hidden = true; row.dataset.dup = '1'; hid = true; }
    }
    if (hid && ![...body.querySelectorAll(ROWS)].some((r) => !r.hidden) && !body.querySelector('[data-dup-note]')) body.insertAdjacentHTML('beforeend', '<p class="wsub" data-dup-note>In today’s picks</p>');
  }
}
export function dedupeScreen(root) {
  const screenOf = (el) => el.closest('.tpage') || root;      // a laptop: the board and its side panel are one screen
  const perScreen = new Map();
  const namedOn = (screen) => {
    if (!perScreen.has(screen)) {
      const picked = new Set(leaves(screen, PICKS.split(', ').map((s) => s + ' .day-row b').join(', ')).map((e) => titleKey(e.textContent)));
      if (picked.size) thin(screen, picked);
      perScreen.set(screen, new Set([...picked, ...leaves(screen, '.wgrid .widget-body *, .panel .widget-body *, .thr-w .tt2, .thr-w .nm, .now .t').filter((e) => !e.closest('[hidden]')).map((e) => titleKey(e.textContent))].filter(Boolean)));
    }
    return perScreen.get(screen);
  };
  const screens = new Set([...root.querySelectorAll(PICKS)].map(screenOf));
  screens.forEach(namedOn);                                   // the widgets drop the pick's titles even when the pick is the only card
  for (const card of [...root.querySelectorAll('.day-card')]) {
    if (card.matches(PICKS)) continue;
    const named = namedOn(screenOf(card)), rows = [...card.querySelectorAll('.day-row')]; if (!rows.length) continue;
    let gone = 0;
    for (const r of rows) { const k = titleKey(r.querySelector('b')?.textContent); if (!k) continue; if (named.has(k)) { r.remove(); gone++; } else named.add(k); }
    if (!gone) continue;
    const left = rows.length - gone;
    if (!left) { card.remove(); continue; }
    const count = card.querySelector('.day-head small'); if (count) count.textContent = String(left);
  }
}
