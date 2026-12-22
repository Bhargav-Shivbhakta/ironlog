// The Skin app on a laptop (design/skin-laptop.html): takes the phone screen pages.js drew and puts its blocks into a header bar and panes. Nothing is redrawn and no control
// is added or lost: the same nodes move, so anything a tab gains on the phone shows up here too (in the second pane unless a rule below places it). Styles: skin-lap.css.
import { ic } from './html.js';

// which blocks of each tab go in the FIRST pane (null: the tab is a grid, its blocks are the cells)
const FIRST = {
  today: (x) => x.matches('.d-routine, .d-seg') || !!x.querySelector('.d-tickrow'),
  shelf: (x) => !x.matches('.notice'),
  photos: (x) => x.matches('.d-hd, .d-grid3, .prose-2'),
  insights: null,
};
const div = (cls) => { const d = document.createElement('div'); d.className = cls; return d; };

export function arrange(scr, m, A) {
  if (!scr) return;
  if (scr.matches('.d-pl')) {          // the player is a screen of its own (no header, as on the phone): the big step on the left; the list, what is next and Stop on the right
    const wrap = div('scr scr--lap scr--player'), body = div('scr-b'), cols = div('sk-lcols sk-lcols--player'), a = div('sk-lcol'), b = div('sk-lcol'); wrap.dataset.app = 'skin';
    scr.replaceWith(wrap); const list = scr.querySelector(':scope > ul'); if (list) { const nx = list.previousElementSibling; if (nx && nx.matches('p.d-ctr') && !nx.previousElementSibling.matches('h2')) b.append(nx); b.prepend(list); const stop = scr.querySelector('[data-act="k.stop"]'); if (stop) b.append(stop); }
    a.append(scr); cols.append(a, b); body.append(cols); wrap.append(body); return;
  }
  scr.classList.add('scr--lap');
  const body = scr.querySelector('.scr-b'), top = scr.querySelector('.d-top'), tabs = scr.querySelector('.d-ptabs'); if (!body || !top || !tabs) return;
  // header: name, tabs, streak, settings
  const bar = div('sk-lbar'), h = document.createElement('h1'), right = document.createElement('span');
  h.append(top.querySelector('.app-mark'), 'Skin'); right.className = 'sk-lbar-r';
  if (!m.S.empty) { const s = document.createElement('span'); s.className = 'd-src'; s.innerHTML = ic('flame', 'icon--s') + m.S.stats.streakShown + '-day streak'; right.append(s); }
  right.append(...top.querySelector('.d-top-r').children); bar.append(h, tabs, right); top.replaceWith(bar);
  const tab = A.tab;
  if (tab === 'today') { const hd = body.querySelector(':scope > .d-hd'); if (hd) hd.remove(); }      // the tab says Today and the streak is in the bar
  const kids = [...body.children], first = FIRST[tab];
  if (!first) { const g = div('sk-lcols sk-lcols--insights'); for (const k of kids) { if (k.matches('.d-hd')) continue; g.append(k); } body.append(g); return; }
  const a = kids.filter(first), b = kids.filter((x) => !first(x)); if (!a.length || !b.length || (tab === 'photos' && A.vault !== 'open')) return;   // one pane is enough
  const cols = div('sk-lcols sk-lcols--' + tab), ca = div('sk-lcol'), cb = div('sk-lcol'); ca.append(...a); cb.append(...b); cols.append(ca, cb); body.append(cols);
}
