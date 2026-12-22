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

// after drawing: rows of a day card that a widget, the Now card or an earlier card on the same screen already names are removed
export function dedupeScreen(root) {
  const screenOf = (el) => el.closest('.tpage') || root.querySelector('.board') || root;
  const perScreen = new Map();
  const namedOn = (screen) => {
    if (!perScreen.has(screen)) perScreen.set(screen, new Set([...screen.querySelectorAll('.wgrid .widget-body *, .panel .widget-body *, .thr-w .tt2, .thr-w .nm, .now .t')].filter((e) => !e.children.length).map((e) => titleKey(e.textContent)).filter(Boolean)));
    return perScreen.get(screen);
  };
  for (const card of [...root.querySelectorAll('.day-card')]) {
    const named = namedOn(screenOf(card)), rows = [...card.querySelectorAll('.day-row')]; if (!rows.length) continue;
    let gone = 0;
    for (const r of rows) { const k = titleKey(r.querySelector('b')?.textContent); if (!k) continue; if (named.has(k)) { r.remove(); gone++; } else named.add(k); }
    if (!gone) continue;
    const left = rows.length - gone;
    if (!left) { card.remove(); continue; }
    const h3 = card.querySelector('h3'); if (card.dataset.card === 'pick') h3.textContent = `${left} ${left === 1 ? 'thing matters' : 'things matter'} today`;
    const count = card.querySelector('.day-head small'); if (count) count.textContent = card.dataset.card === 'picks' ? `${card.querySelectorAll('.day-row:not(.is-done)').length} left` : String(left);
  }
}
