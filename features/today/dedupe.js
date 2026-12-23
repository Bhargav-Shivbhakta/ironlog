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

// after drawing, on each screen:
//  1. the morning pick steps back for anything a widget on that screen visibly shows (a To-Do task, a chore, a Schedule block; lead 2026-12-23):
//     the widget's row carries its own tick and time, so the pick's copy is hidden (not removed: it returns when the widget no longer shows it,
//     and one tap on the note shows it). With no widget showing it on the screen the pick shows everything.
//  2. the other cards drop what the pick, a widget, the Now card or an earlier card on the same screen names.
// A widget's rows are never touched.
const PICKS = '.day-card[data-card="pick"], .day-card[data-card="picks"]';
const leaves = (scope, sel) => [...scope.querySelectorAll(sel)].filter((e) => !e.children.length && e.textContent.trim());
// inside its widget's box: a row clipped away by a small widget is not "shown"
function onShow(el) {
  const w = el.closest('.widget'), r = el.getBoundingClientRect(); if (!w || !r.width || !r.height) return false;
  const b = w.getBoundingClientRect(); return r.bottom <= b.bottom + 1 && r.top >= b.top - 1 && getComputedStyle(el).visibility !== 'hidden';
}
function stepBack(card, screen) {
  const listed = new Set(leaves(screen, '.widget .widget-body *').filter(onShow).map((e) => titleKey(e.textContent)));
  let n = 0;
  for (const r of card.querySelectorAll('.day-row')) { const hide = card.dataset.all !== '1' && listed.has(titleKey(r.querySelector('b')?.textContent)); if (r.hidden !== hide) r.hidden = hide; if (hide) n++; }
  let note = card.querySelector('.day-listed');
  if (!n) { note?.remove(); return; }
  if (!note) {
    note = card.ownerDocument.createElement('button'); note.type = 'button'; note.className = 'btn btn--s btn--plain day-listed';
    note.onclick = () => { card.dataset.all = '1'; stepBack(card, screen); };
    card.querySelector('.day-list').after(note);
  }
  const text = `${n} more, shown in your widgets · Show`; if (note.textContent !== text) note.textContent = text;
}
export function dedupeScreen(root) {
  const screenOf = (el) => el.closest('.tpage') || root;      // a laptop: the board and its side panel are one screen
  for (const card of root.querySelectorAll(PICKS)) stepBack(card, screenOf(card));
  const perScreen = new Map();
  const namedOn = (screen) => {
    if (!perScreen.has(screen)) {
      const picked = new Set(leaves(screen, PICKS.split(', ').map((s) => s + ' .day-row b').join(', ')).map((e) => titleKey(e.textContent)));
      perScreen.set(screen, new Set([...picked, ...leaves(screen, '.wgrid .widget-body *, .panel .widget-body *, .thr-w .tt2, .thr-w .nm, .now .t').map((e) => titleKey(e.textContent))].filter(Boolean)));
    }
    return perScreen.get(screen);
  };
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
